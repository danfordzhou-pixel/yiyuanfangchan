import json
import mimetypes
import os
import re
import threading
from base64 import b64decode
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse


ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"
LEADS_FILE = DATA_DIR / "leads.json"
STORE_LOCK = threading.Lock()
ADMIN_USER = os.environ.get("ADMIN_USER", "admin")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD") or "1234"

LEAD_TYPES = {
    "buy": "买房客户",
    "sell": "卖房业主",
    "new_home": "新房咨询",
    "valuation": "房源估价",
    "process": "交易流程",
}

STATUSES = {
    "new": "新线索",
    "contacted": "已联系",
    "following": "跟进中",
    "done": "已完成",
}


def ensure_store():
    DATA_DIR.mkdir(exist_ok=True)
    if not LEADS_FILE.exists():
        LEADS_FILE.write_text("[]", encoding="utf-8")


def read_leads():
    ensure_store()
    try:
        data = json.loads(LEADS_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except json.JSONDecodeError:
        return []


def write_leads(leads):
    ensure_store()
    temp_file = LEADS_FILE.with_suffix(".json.tmp")
    temp_file.write_text(json.dumps(leads, ensure_ascii=False, indent=2), encoding="utf-8")
    temp_file.replace(LEADS_FILE)


def append_lead(lead):
    with STORE_LOCK:
        leads = read_leads()
        leads.append(lead)
        write_leads(leads)


def update_lead_status(lead_id, status):
    with STORE_LOCK:
        leads = read_leads()
        for item in leads:
            if item.get("id") == lead_id:
                item["status"] = status
                item["updatedAt"] = now_text()
                write_leads(leads)
                return item
    return None


def now_text():
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


def clean_text(value, limit=300):
    if value is None:
        return ""
    return re.sub(r"\s+", " ", str(value)).strip()[:limit]


def normalize_lead(payload):
    lead_type = clean_text(payload.get("type"), 32)
    if lead_type not in LEAD_TYPES:
        lead_type = "sell"

    return {
        "id": datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S%f"),
        "createdAt": now_text(),
        "status": "new",
        "type": lead_type,
        "typeLabel": LEAD_TYPES[lead_type],
        "name": clean_text(payload.get("name"), 40),
        "phone": clean_text(payload.get("phone"), 40),
        "wechat": clean_text(payload.get("wechat"), 60),
        "area": clean_text(payload.get("area"), 80),
        "budget": clean_text(payload.get("budget"), 80),
        "layout": clean_text(payload.get("layout"), 80),
        "timeline": clean_text(payload.get("timeline"), 80),
        "message": clean_text(payload.get("message"), 800),
        "source": "官网预约表单",
    }


class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        parsed = urlparse(path)
        parts = [part for part in parsed.path.split("/") if part and part not in {".", ".."}]
        target = ROOT.joinpath(*parts) if parts else ROOT / "index.html"
        return str(target.resolve())

    def end_headers(self):
        self.send_header("Cache-Control", "no-store" if self.path.startswith("/api/") else "no-cache")
        super().end_headers()

    def send_json(self, status, data):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def is_admin_get_path(self, path):
        return path == "/admin.html" or path == "/api/leads" or path == "/api/leads.csv"

    def require_admin(self):
        if not ADMIN_PASSWORD:
            return True

        header = self.headers.get("Authorization", "")
        if not header.startswith("Basic "):
            self.send_auth_required()
            return False

        try:
            raw = b64decode(header.removeprefix("Basic ").strip()).decode("utf-8")
        except Exception:
            self.send_auth_required()
            return False

        username, _, password = raw.partition(":")
        if username == ADMIN_USER and password == ADMIN_PASSWORD:
            return True

        self.send_auth_required()
        return False

    def send_auth_required(self):
        body = "需要后台账号密码".encode("utf-8")
        self.send_response(401)
        self.send_header("WWW-Authenticate", 'Basic realm="Yiyuan Admin"')
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        size = int(self.headers.get("Content-Length", "0") or "0")
        if size <= 0:
            return {}
        raw = self.rfile.read(size)
        return json.loads(raw.decode("utf-8"))

    def do_GET(self):
        parsed = urlparse(self.path)
        if self.is_admin_get_path(parsed.path) and not self.require_admin():
            return

        if parsed.path == "/api/leads":
            query = parse_qs(parsed.query)
            lead_type = query.get("type", ["all"])[0]
            status = query.get("status", ["all"])[0]
            leads = read_leads()
            if lead_type != "all":
                leads = [item for item in leads if item.get("type") == lead_type]
            if status != "all":
                leads = [item for item in leads if item.get("status") == status]
            leads.sort(key=lambda item: item.get("createdAt", ""), reverse=True)
            self.send_json(200, {"leads": leads, "types": LEAD_TYPES, "statuses": STATUSES})
            return

        if parsed.path == "/api/leads.csv":
            leads = read_leads()
            body_rows = []
            headers = ["提交时间", "类型", "状态", "称呼", "电话", "微信", "区域/小区", "预算/期望售价", "户型面积", "计划时间", "需求/房源信息"]
            for item in leads:
                body_rows.append([
                    item.get("createdAt", ""),
                    item.get("typeLabel", ""),
                    STATUSES.get(item.get("status", ""), item.get("status", "")),
                    item.get("name", ""),
                    item.get("phone", ""),
                    item.get("wechat", ""),
                    item.get("area", ""),
                    item.get("budget", ""),
                    item.get("layout", ""),
                    item.get("timeline", ""),
                    item.get("message", ""),
                ])

            output = []
            output.append(",".join(headers))
            for row in body_rows:
                output.append(",".join(csv_escape(value) for value in row))
            body = ("\ufeff" + "\n".join(output)).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/csv; charset=utf-8")
            self.send_header("Content-Disposition", "attachment; filename=yiyuan-leads.csv")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/leads":
            try:
                payload = self.read_json()
            except json.JSONDecodeError:
                self.send_json(400, {"error": "请提交正确的 JSON 数据"})
                return

            lead = normalize_lead(payload)
            if not lead["name"] or not lead["phone"]:
                self.send_json(400, {"error": "请填写称呼和联系电话"})
                return

            append_lead(lead)
            self.send_json(201, {"lead": lead})
            return

        self.send_json(404, {"error": "接口不存在"})

    def do_PATCH(self):
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/leads") and not self.require_admin():
            return

        match = re.fullmatch(r"/api/leads/(\d+)", parsed.path)
        if not match:
            self.send_json(404, {"error": "接口不存在"})
            return

        try:
            payload = self.read_json()
        except json.JSONDecodeError:
            self.send_json(400, {"error": "请提交正确的 JSON 数据"})
            return

        status = clean_text(payload.get("status"), 32)
        if status not in STATUSES:
            self.send_json(400, {"error": "状态不正确"})
            return

        lead_id = match.group(1)
        lead = update_lead_status(lead_id, status)
        if lead:
            self.send_json(200, {"lead": lead})
            return

        self.send_json(404, {"error": "线索不存在"})


def csv_escape(value):
    text = str(value).replace('"', '""')
    return f'"{text}"'


if __name__ == "__main__":
    ensure_store()
    mimetypes.add_type("application/javascript", ".js")
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "4173"))
    server = ThreadingHTTPServer((host, port), Handler)
    print(f"奕圆官网已启动：http://{host}:{port}")
    print(f"线索后台：http://{host}:{port}/admin.html")
    if ADMIN_PASSWORD == "1234":
        print("提示：当前后台初始密码为 1234，公网正式使用前建议修改。")
    server.serve_forever()
