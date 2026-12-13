# 岁月博客（Suiyue-blog）

[![Version](https://img.shields.io/badge/version-v1.2.16-8b3a3a?style=flat-square)](CHANGELOG.md)
[![PHP](https://img.shields.io/badge/PHP-7.4%20--%208.3%2B-4a6b65?style=flat-square)](https://www.php.net/)
[![Database](https://img.shields.io/badge/Database-SQLite%20%7C%20MySQL-bfa57d?style=flat-square)](core/db/)
[![License](https://img.shields.io/badge/License-MIT-2c2a29?style=flat-square)](LICENSE)

一款轻巧典雅的**单用户自托管书斋风个人博客系统**（原生 PHP + SQLite / MySQL / MariaDB），无需框架与 Composer，开箱即用。

全站采用宣纸书斋美学，字体（霞鹜文楷与马善政 `.woff2` 子集，标题使用系统宋体）、Phosphor 图标及静态 CSS/JS 均已全量本地化打包，零第三方 CDN 依赖，兼具公开、加密、私有三档权限与完善的海外 CDN 适配能力。

---

## 主要功能

- **岁月日志**：Markdown 写作与分栏预览、长文浮动目录、纯图灯箱、定时发布，以及集成 Gemini / Cloudflare Workers AI / OpenAI 兼容接口的 AI 写作助手。
- **生活相册**：按年分卷展示、信封口令内联解锁、自动生成 WebP 缩略图、无损剥离 GPS 隐私并提取 EXIF 参数。
- **个人网盘**：本机 / OpenList / S3-R2 多存储后端（私有文件隔离于 `data/vault/`）、合集连播，以及图片/音视频/PDF/Office/Markdown/LRC 在线预览。
- **书斋与常用工具**：首页（农历干支纪年与近期精选）、文章归档编年时间轴、常用导航收藏、访客留言板（支持悄悄话与邮件通知）、四象限待办与番茄钟。
- **安全与数据便携**：PDO 预处理、AES-256-GCM 加密敏感密钥、SSRF 防护、Turnstile 人机验证、远程自动备份与全站 Markdown ZIP 导出。

---

## 环境要求与快速安装

- **运行环境**：PHP `7.4+`（推荐 **PHP 8.1 – 8.3+**），SQLite `3.24+` 或 MySQL `5.7+` / MariaDB `10.3+`。
- **必需扩展**：`pdo`、`pdo_sqlite`（或 `pdo_mysql`）、`mbstring`、`json`、`openssl`。
- **推荐扩展**：`gd` 或 `imagick`、`exif`、`curl`、`zlib`、`zip`、`fileinfo`。

**3 步完成安装：**

1. **上传源码**：将源码部署至网站根目录（若上传压缩包，解压后请删除 `.zip`），确保站点根目录、`data/` 与 `uploads/` 对 PHP 进程可写。
2. **访问向导**：浏览器打开 `https://你的域名/install.php`，按向导完成环境检测、数据库选择（个人博客推荐默认 SQLite）与管理员账号设置（密码至少 8 位）。
3. **锁定入口**：安装完成后会自动生成 `config.php` 与 `data/install.lock`；之后访问 `/admin.php` 或点击侧栏「主」字印章即可登录后台。

---

## 伪静态与 Web 服务器配置

> 系统默认使用参数式网址（`/?s=posts`、`/?p=12`），无需伪静态即可开箱运行；如需在后台「系统设置 → 基础设置」启用「伪静态网址」，请先按对应服务器完成以下配置。

<details>
<summary><b>a) Nginx 配置（VPS / 宝塔 / 1Panel）</b></summary>

根目录附带了精简模板 [`nginx.conf.example`](nginx.conf.example)，以下为完整 `server` 配置示例：

```nginx
server {
    listen 80;
    listen 443 ssl http2;
    server_name blog.example.com;

    ssl_certificate     /etc/nginx/ssl/blog.example.com/fullchain.pem;
    ssl_certificate_key /etc/nginx/ssl/blog.example.com/privkey.pem;

    root /www/wwwroot/suiyue-blog;
    index index.php;

    client_max_body_size 64M;

    # 1. 安全拦截：禁止外部访问敏感目录、点文件、文档与数据库文件
    location ~ /\.(?!well-known).* { deny all; }
    location ~ ^/(data|core|app|tools|docs)/ { deny all; }
    location ~ ^/uploads/(backup|_private)/ { deny all; }
    location ~* ^/(config\.php|config\.sample\.php|nginx\.conf\.example|README\.md|CHANGELOG\.md|LICENSE|[^/]+\.zip)$ { deny all; }
    location ~* \.(sqlite\d?|db-wal|db-shm|db-journal)$ { deny all; }

    # 2. 上传目录禁止执行 PHP 与同源脚本/矢量文件
    location ~* ^/uploads/.*\.(php\d?|phtml|phar|pl|py|cgi|sh|html?|xhtml|mhtml|svgz?|hta|swf)$ { deny all; }

    # 3. 伪静态路由
    location / {
        try_files $uri $uri/ /index.php$is_args$args;
    }

    # 4. PHP-FPM 解析
    location ~ \.php$ {
        try_files $uri =404;
        fastcgi_pass unix:/run/php/php8.3-fpm.sock;
        fastcgi_index index.php;
        include fastcgi_params;
        fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
    }

    # 5. 静态资源缓存
    location ~* \.(woff2|woff|css|js|svg|png|jpg|jpeg|webp|gif|ico)$ {
        expires 30d;
        add_header Cache-Control "public, max-age=2592000";
        access_log off;
    }
}
```

> 若部署在 `/blog/` 二级目录，请将第 3 步改为：`location /blog/ { try_files $uri $uri/ /blog/index.php$is_args$args; }`。

</details>

<details>
<summary><b>b) Caddy v2 配置（Caddyfile · 自动 HTTPS）</b></summary>

将以下配置写入 `/etc/caddy/Caddyfile` 后执行 `caddy validate && systemctl reload caddy`：

```caddyfile
blog.example.com {
    root * /var/www/suiyue-blog
    encode zstd gzip

    request_body {
        max_size 64MB
    }

    # 1. 禁止访问敏感目录、配置文件与文档
    @sensitive_paths path /data/* /core/* /app/* /tools/* /docs/* /uploads/backup/* /uploads/_private/* /config.php /config.sample.php /nginx.conf.example /README.md /CHANGELOG.md /LICENSE
    respond @sensitive_paths 403

    # 2. 禁止访问隐藏点文件（放行 /.well-known/ 用于证书校验）
    @dotfiles {
        path /.* */.*
        not path /.well-known/*
    }
    respond @dotfiles 403

    # 3. 禁止访问数据库文件与根目录压缩包
    @sensitive_files path_regexp (?i)(\.(sqlite[0-9]?|db-wal|db-shm|db-journal)$|^/[^/]+\.zip$)
    respond @sensitive_files 403

    # 4. 上传目录禁止执行脚本与同源网页/矢量脚本
    @uploads_exec path_regexp (?i)^/uploads/.*\.(php[0-9]?|phtml|phar|pl|py|cgi|sh|html?|xhtml|mhtml|svgz?|hta|swf)$
    respond @uploads_exec 403

    # 5. 本地字体与静态资源长期缓存
    @static {
        path *.woff2 *.woff *.css *.js *.svg *.png *.jpg *.jpeg *.webp *.gif *.ico
    }
    header @static Cache-Control "public, max-age=2592000"

    # 6. PHP-FPM 解析与静态文件服务
    php_fastcgi unix//run/php/php8.3-fpm.sock
    file_server
}
```

</details>

<details>
<summary><b>c) Apache / 虚拟主机配置（`.htaccess`）</b></summary>

- 根目录 [`.htaccess`](.htaccess)、[`data/.htaccess`](data/.htaccess) 与 [`uploads/.htaccess`](uploads/.htaccess) 已内置敏感目录拦截、禁止上传目录执行脚本、伪静态重写与缓存规则；上传源码时请确保面板开启「显示隐藏文件」以免漏传 `.htaccess` 与 `.user.ini`。
- 若部署在 `/blog/` 二级目录，在根目录 `.htaccess` 的 `RewriteEngine On` 下方取消注释并改为 `RewriteBase /blog/`。

</details>

---

## Cloudflare 接入与配置

<details>
<summary><b>a) Cache Rules 缓存规则（按 1 → 2 → 3 顺序配置，后面的规则优先级更高）</b></summary>

前往 Cloudflare 面板 **缓存 → Cache Rules**：

1. **静态资源与公开上传缓存（符合缓存条件，边缘 TTL 1 个月，浏览器遵守源站）**：
   ```text
   starts_with(http.request.uri.path, "/assets/") or (starts_with(http.request.uri.path, "/uploads/") and not starts_with(http.request.uri.path, "/uploads/backup") and not starts_with(http.request.uri.path, "/uploads/_private")) or http.request.uri.path.extension in {"woff2" "woff" "css" "js" "svg" "png" "jpg" "jpeg" "webp" "gif" "ico"}
   ```
2. **公共 SEO 与图标缓存（符合缓存条件，使用源站控制标头）**：
   ```text
   http.request.uri.path in {"/favicon.svg" "/robots.txt" "/sitemap.xml"} or http.request.uri.query contains "s=favicon" or http.request.uri.query contains "s=robots" or http.request.uri.query contains "s=sitemap"
   ```
3. **后台、API、定时任务与已登录会话绕过缓存（绕过缓存，务必置底）**：
   ```text
   starts_with(http.request.uri.path, "/admin") or http.request.uri.path eq "/admin.php" or http.request.uri.path eq "/install.php" or starts_with(http.request.uri.path, "/api/") or starts_with(http.request.uri.path, "/cron/") or http.request.uri.query contains "api=" or http.request.uri.query contains "do=" or http.request.uri.query contains "login=" or http.request.uri.query contains "s=cron" or http.request.uri.query contains "m=" or http.cookie contains "SYSESS=" or http.cookie contains "SYREM="
   ```

</details>

<details>
<summary><b>b) 速度开关、SSL 模式与 Turnstile 要点</b></summary>

- **务必关闭 Rocket Loader™**：本系统前端脚本依赖 `defer` 顺序执行，开启 Rocket Loader 会打乱时序导致编辑器或 Turnstile 人机验证异常；**Cloudflare Fonts** 亦建议关闭（系统已内置本地字体）。
- **SSL/TLS 加密模式**：务必使用 **完全（Full）** 或 **完全（严格 / Full strict）**，切勿选择「灵活（Flexible）」，否则会出现重定向循环或后台 Cookie 异常。
- **Turnstile 登录人机验证**：在 Cloudflare 创建 Turnstile 小组件后，前往后台 **系统设置 → 安全设置** 填入 `Site Key` 与 `Secret Key` 并启用即可在登录弹窗生效。

</details>

<details>
<summary><b>c) 访客真实 IP 配置（防限流误伤与拉黑生效）</b></summary>

若域名直接由 Cloudflare 回源（且未在 Nginx 层通过 `set_real_ip_from` 还原 IP），请前往后台 **系统设置 → 安全设置 → 访客真实 IP 与可信反向代理**：

1. 将「访客真实 IP 来源」设为 **「已接入 Cloudflare（仅信任 CF-Connecting-IP）」**。
2. 将下方 Cloudflare 官方回源网段直接复制粘贴到 **「可信反向代理 IP / CIDR 网段（选填）」**：

```text
173.245.48.0/20, 103.21.244.0/22, 103.22.200.0/22, 103.31.4.0/22, 141.101.64.0/18, 108.162.192.0/18, 190.93.240.0/20, 188.114.96.0/20, 197.234.240.0/22, 198.41.128.0/17, 162.158.0.0/15, 104.16.0.0/13, 104.24.0.0/14, 172.64.0.0/13, 131.0.72.0/22, 2400:cb00::/32, 2606:4700::/32, 2803:f800::/32, 2405:b500::/32, 2405:8100::/32, 2a06:98c0::/29, 2c0f:f248::/32
```

> 若已在 Nginx 层使用 `set_real_ip_from` + `real_ip_header CF-Connecting-IP;` 还原真实 IP，请保持默认的 **「直连服务器 / Nginx 已还原真实 IP」**。

</details>

---

## 升级、备份与常见问题

- **平滑升级**：保留 `config.php`、`data/` 与 `uploads/`，覆盖其余源码文件后访问任意页面即可完成自动检查与迁移；如有更新静态资源请清理浏览器与 CDN 缓存。
- **自动备份**：在 **系统设置 → 备份还原** 绑定远程存储并配置计划任务网址即可定时导出 `.json.gz` 数据库与 `-uploads.zip` 附件包（跨站还原时自动重加密密钥）。

<details>
<summary><b>常见问题解答（FAQ）</b></summary>

1. **AI 写作助手提示地区受限、连接超时，或需要使用本地/内网反代地址？**
   - Google Gemini 官方接口在部分服务器地区不可直连或存在 IP 抖动，可在后台填写真实可用的中转 Base URL（如 Cloudflare AI Gateway 或自建反代）。
   - 若填写的是内网地址或本机反代（默认安全策略拦截 SSRF 私网地址），需在站点根目录 `config.php` 中手动追加 `'allow_private_outbound' => true,` 后方可放行。
2. **上传较大文件返回 HTTP 413 或提示超限？**
   - 根目录 `.user.ini` 已预设 `upload_max_filesize = 50M` 与 `post_max_size = 64M`；同时确认 Nginx `client_max_body_size 64M;` 或 Caddy `request_body { max_size 64MB }`。超大文件建议使用网盘 R2/S3 分片直传（CORS 需在 `ExposeHeaders` 暴露 `ETag`）。
3. **开启「伪静态网址」时环回检测失败？**
   - 先按上文配好服务器伪静态并重载，再访问 `https://你的域名/sy-rewrite-test`：若输出纯文本 `sy-rewrite-ok` 即说明已生效，可在二次确认弹窗点击「仍然开启」。
4. **忘记管理员密码或需要重装？**
   - 重置密码：在服务器站点根目录执行 `php tools/reset-password.php 你的新密码`。
   - 重新安装：删除站点根目录 `config.php` 与 `data/install.lock`（全新建库请同时备份/移走 `data/blog.db`），再访问 `/install.php`。

</details>

---

## 开源协议与更新记录

- **更新记录**：完整版本演进请见 [CHANGELOG.md](CHANGELOG.md)。
- **开源协议**：本项目基于 [MIT License](LICENSE) 开源；内置字体遵循 SIL OFL 1.1（霞鹜文楷、马善政），图标与样式基础使用 Phosphor Icons（MIT）与 Tailwind CSS（MIT）。
- **静态样式打包**：如修改 `assets/css/` 源码，请在根目录运行 `python3 tools/build-assets.py` 重建打包文件并保持 UTF-8 无 BOM 编码。
