# 星光小镇官网

星光小镇 Minecraft 服务器的官方网站，纯前端静态站。

## 页面

- `index.html` — 首页（服务器介绍 / 公告 / 加入方式）
- `forum.html` — 服务器论坛
- `mc-forum.html` — MC 综合论坛
- `profile.html` — 个人中心（账号 / 货币 / 签到）
- `gradient.html` — 渐变文字生成器

## 部署

推送到 `main` 分支后，VPS 上的定时任务自动拉取最新代码并发布到 IIS 网站根目录（约 1 分钟生效）。
