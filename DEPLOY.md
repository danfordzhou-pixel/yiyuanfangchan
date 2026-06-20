# 奕圆探房官网部署说明

本项目不是纯静态站，因为包含客户线索提交、后台查看和 CSV 导出，所以需要部署到能运行 Python 服务的平台。

## 推荐网址方案

### 临时免费网址

部署到 Render 后，服务名可设为：

```text
yiyuan-tanfang
```

平台会生成类似：

```text
https://yiyuan-tanfang.onrender.com
```

### 正式品牌域名

已在阿里云注册：

```text
yiyuanfangchan.com
```

正式访问建议使用：

```text
https://yiyuanfangchan.com
https://www.yiyuanfangchan.com
```

国内正式经营网站通常还需要备案。域名购买后，需要先部署网站，再在部署平台绑定自定义域名，最后到阿里云 DNS 管理中添加解析记录。

## Render 部署步骤

1. 把当前项目上传到 GitHub 仓库。
2. 打开 Render，选择 New Web Service。
3. 连接 GitHub 仓库。
4. 服务名称填写 `yiyuan-tanfang`。
5. Runtime 选择 Python。
6. Start Command 填写：

```bash
HOST=0.0.0.0 python3 server.py
```

7. 后台默认账号：

```text
用户名：admin
初始密码：1234
```

正式上线前建议在环境变量里改成强密码：

```text
ADMIN_USER=admin
ADMIN_PASSWORD=请设置一个强密码
```

8. 部署完成后访问：

```text
https://yiyuan-tanfang.onrender.com
https://yiyuan-tanfang.onrender.com/admin.html
```

后台会弹出账号密码框，初始输入 `admin / 1234` 即可查看线索。

## 阿里云域名解析

Render 部署完成后，在 Render 的 Custom Domains 中添加：

```text
yiyuanfangchan.com
www.yiyuanfangchan.com
```

然后回到阿里云控制台，进入 `yiyuanfangchan.com` 的 DNS 管理，按 Render 给出的记录添加解析。常见配置如下：

```text
主机记录：www
记录类型：CNAME
记录值：yiyuan-tanfang.onrender.com
```

根域名 `yiyuanfangchan.com` 需要按 Render 当前页面给出的 `A`、`ALIAS` 或 `CNAME flattening` 方案配置；阿里云页面显示的可选项以实际为准。

绑定完成后访问：

```text
https://yiyuanfangchan.com
https://yiyuanfangchan.com/admin.html
```

## 本地运行

```bash
cd "/Users/danford/Documents/codex file"
python3 server.py
```

本地访问：

```text
http://127.0.0.1:4173
http://127.0.0.1:4173/admin.html
```

本地后台默认账号也是：

```text
admin / 1234
```

如果希望本地改成自己的密码：

```bash
ADMIN_USER=admin ADMIN_PASSWORD=你的密码 python3 server.py
```

## 数据提醒

客户线索保存在：

```text
data/leads.json
```

如果使用 Render 免费服务，本地文件存储可能会在服务重启或重新部署后丢失。正式上线建议后续接入数据库，例如 Supabase、PostgreSQL、Airtable、飞书多维表格或企业微信表单。
