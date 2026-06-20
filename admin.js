const leadList = document.querySelector("#leadList");
const emptyLeads = document.querySelector("#emptyLeads");
const typeFilter = document.querySelector("#typeFilter");
const statusFilter = document.querySelector("#statusFilter");
const refreshButton = document.querySelector("#refreshLeads");
const summaryCards = document.querySelector("#summaryCards");

const statusLabels = {
  new: "新线索",
  contacted: "已联系",
  following: "跟进中",
  done: "已完成"
};

const typeLabels = {
  buy: "买房客户",
  sell: "卖房业主",
  new_home: "新房咨询",
  valuation: "房源估价",
  process: "交易流程"
};

function apiUrl(path) {
  const url = new URL(path, window.location.href);
  url.username = "";
  url.password = "";
  return url.toString();
}

function escapeText(value) {
  return String(value || "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("zh-CN", { hour12: false });
}

function renderSummary(leads) {
  const counts = leads.reduce((map, item) => {
    map.total += 1;
    map[item.type] = (map[item.type] || 0) + 1;
    map[item.status] = (map[item.status] || 0) + 1;
    return map;
  }, { total: 0, sell: 0, buy: 0, new_home: 0, new: 0 });

  summaryCards.innerHTML = `
    <div><strong>${counts.total}</strong><span>全部线索</span></div>
    <div><strong>${counts.buy}</strong><span>买房客户</span></div>
    <div><strong>${counts.sell}</strong><span>卖房业主</span></div>
    <div><strong>${counts.new}</strong><span>新线索</span></div>
  `;
}

function renderLeads(leads) {
  emptyLeads.hidden = leads.length > 0;
  leadList.innerHTML = leads.map(item => `
    <article class="lead-card" data-id="${escapeText(item.id)}">
      <div class="lead-card-head">
        <div>
          <span class="lead-type">${escapeText(typeLabels[item.type] || item.typeLabel)}</span>
          <h3>${escapeText(item.name)} · ${escapeText(item.phone)}</h3>
          <p>${formatDate(item.createdAt)} · ${escapeText(item.source)}</p>
        </div>
        <label>
          <span>状态</span>
          <select class="lead-status" data-id="${escapeText(item.id)}">
            ${Object.entries(statusLabels).map(([value, label]) => `
              <option value="${value}" ${item.status === value ? "selected" : ""}>${label}</option>
            `).join("")}
          </select>
        </label>
      </div>
      <dl class="lead-details">
        <div><dt>微信</dt><dd>${escapeText(item.wechat) || "-"}</dd></div>
        <div><dt>区域/小区</dt><dd>${escapeText(item.area) || "-"}</dd></div>
        <div><dt>预算/售价</dt><dd>${escapeText(item.budget) || "-"}</dd></div>
        <div><dt>户型面积</dt><dd>${escapeText(item.layout) || "-"}</dd></div>
        <div><dt>计划时间</dt><dd>${escapeText(item.timeline) || "-"}</dd></div>
      </dl>
      <p class="lead-message">${escapeText(item.message) || "客户未填写补充信息。"}</p>
    </article>
  `).join("");
}

async function loadLeads() {
  const params = new URLSearchParams({
    type: typeFilter.value,
    status: statusFilter.value
  });

  refreshButton.disabled = true;
  refreshButton.textContent = "刷新中...";
  try {
    const response = await fetch(apiUrl(`/api/leads?${params.toString()}`));
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "读取失败");
    renderSummary(data.leads);
    renderLeads(data.leads);
  } catch (error) {
    emptyLeads.hidden = false;
    emptyLeads.textContent = `读取失败：${error.message}。请确认已通过 server.py 启动官网。`;
    leadList.innerHTML = "";
    renderSummary([]);
  } finally {
    refreshButton.disabled = false;
    refreshButton.textContent = "刷新";
  }
}

async function updateStatus(id, status, select) {
  select.disabled = true;
  try {
    const response = await fetch(apiUrl(`/api/leads/${id}`), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "更新失败");
  } catch (error) {
    window.alert(`状态更新失败：${error.message}`);
    await loadLeads();
  } finally {
    select.disabled = false;
  }
}

leadList.addEventListener("change", event => {
  const select = event.target.closest(".lead-status");
  if (!select) return;
  updateStatus(select.dataset.id, select.value, select);
});

typeFilter.addEventListener("change", loadLeads);
statusFilter.addEventListener("change", loadLeads);
refreshButton.addEventListener("click", loadLeads);

loadLeads();
