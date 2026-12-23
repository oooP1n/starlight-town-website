# 星光小镇官网

星光小镇 Minecraft 服务器的官方网站，纯前端静态站。

## 页面

- `index.html` — 首页（服务器介绍 / 公告 / 加入方式）
- `forum.html` — 服务器论坛
- `mc-forum.html` — MC 综合论坛
- `profile.html` — 个人中心（账号 / 货币 / 签到）
- `gradient.html` — 渐变文字生成器

## 部署

推送到 `main` 分支后由 GitHub Actions 自动部署到 VPS，见 `.github/workflows/deploy.yml`。

所需配置：

- Secrets：`VPS_HOST`、`VPS_PORT`、`VPS_USER`、`VPS_SSH_KEY`
- Variables：`WEB_ROOT`（VPS 上的网站根目录绝对路径）
