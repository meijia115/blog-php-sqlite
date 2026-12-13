# 岁月博客（Suiyue-blog）

[![Version](https://img.shields.io/badge/version-v1.2.15-8b3a3a?style=flat-square)](CHANGELOG.md)
[![PHP](https://img.shields.io/badge/PHP-7.4%20--%208.3%2B-4a6b65?style=flat-square)](https://www.php.net/)
[![Database](https://img.shields.io/badge/Database-SQLite%20%7C%20MySQL-bfa57d?style=flat-square)](core/db/)
[![License](https://img.shields.io/badge/License-MIT-2c2a29?style=flat-square)](LICENSE)

一款轻巧典雅、无需框架与 Composer 的**单用户自托管个人博客系统**（原生 PHP + SQLite / MySQL / MariaDB）。

全站采用古籍线装书斋风格（宣纸底色、墨色书脊、朱砂印章），本地字体已精简为 `assets/fonts/` 下 2 个 `.woff2` 子集（霞鹜文楷 + 马善政），标题走系统宋体、正文走霞鹜文楷、装饰字走马善政；Phosphor 图标与静态样式脚本均已**全量本地化打包**，零第三方 CDN 强依赖，开箱即用，兼顾写作沉淀、相册归档、私有网盘与海外自建访问性能。

---

## 目录

- [界面预览](#界面预览)
- [核心特色与功能概览](#核心特色与功能概览)
- [运行环境要求与快速开始](#运行环境要求与快速开始)
- [多环境部署教程](#多环境部署教程)
- [Cloudflare CDN 加速与安全配置](#cloudflare-cdn-加速与安全配置)
- [目录结构说明](#目录结构说明)
- [升级、备份迁移与静态打包](#升级备份迁移与静态打包)
- [安全注意事项](#安全注意事项)
- [常见问题（FAQ）](#常见问题faq)
- [更新日志与开源协议](#更新日志与开源协议)

---

## 界面预览

> 预留截图位置：可补充前台书斋首页、长文「章节目次」阅读页、生活相册与后台管理截图。

| 前台书斋首页 | 文章阅读与章节目次 | 生活相册 / 后台管理 |
|---|---|---|
| *(待补充截图)* | *(待补充截图)* | *(待补充截图)* |

---

## 核心特色与功能概览

### 前后台八大书卷模块与管理能力

| 前台书卷模块 | 后台管理能力（入口 `/admin.php`，或点击侧栏「主」字印章） |
|---|---|
| **博客首页**（`惑 / 印`）：题记、传统农历干支纪年、近期日志精选、近期光影画册与运行天数 | **管理仪表盘**：日志 / 相册 / 网盘 / 留言实时统计、存储连通状态与 PHP 运行环境概览 |
| **岁月日志**（`笔 / 墨`）：分类索引、关键词与标签筛选、置顶标识、长短文统一版式、长文浮动目录「章节目次」、纯图灯箱、代码一键复制与极简打印样式 | **文章管理**：Markdown 实时/分栏预览、**四合一 AI 写作助手**（拟纲续写 / 润色改写 / 整理排版 / 提要摘签）、定时自动保存与 `Ctrl+S`、定时发布、附件管理 |
| **生活相册**（`光 / 画`）：分类筛选、信封口令内联解锁、宣纸水墨加载占位、EXIF 参数摘要、双栏信息灯箱 | **相册管理**：分类 / 相册 / 照片三层管理、并发队列上传、「从存储选择」排序导入、自动生成 WebP 缩略图并剥离 GPS 隐私 |
| **个人网盘**（`阁 / 存`）：按分类编排卷号、真实农历（含闰月与阳历对照）、合集折叠连播、图片 / 音视频 / PDF / Office / Markdown / LRC 歌词在线预览 | **网盘管理**：分类管理、同分类同合集折叠收纳、普通上传 + S3/R2 浏览器分片直传、「从存储选择」排序导入 |
| **常用导航**（`径 / 窗`）：分类索引定位、站内关键词即时检索、私有站点虚线书签样式 | **导航管理**：分类管理（支持自动生成英文标识）、站点收藏与拖拽排序、SSRF 安全抓取站徽 Favicon |
| **文章归档**（`岁 / 历`）：日志与相册合编编年时间轴、干支年份直达菜单、滚动惰性加载 | **留言管理**：访客留言与内容评论双页签、审核 / 通过 / 垃圾标定、博主回信与宣纸风 HTML 邮件通知、关键词/IP/邮箱拉黑、SMTP 即时测信 |
| **访客留言**（`客 / 语`）：楼层展示、算术人机验证、勾选「悄悄话」强制留邮箱保护隐私 | **我的待办管理**：后台与前台共用入口，支持拖拽排序、期限与备注气泡、已办隐藏与 Excel (`.xlsx`) 复盘报表导出 |
| **我的待办**（`策 / 心`）：四象限清单 + 书斋番茄钟（后台可设为「仅自己」或「公开只读」） | **系统设置（5 个主页签）**：基础设置、存储设置（本机 / OpenList / S3-R2）、AI 助手、安全设置（Turnstile 与真实 IP 来源）、备份还原 |

### 架构与安全亮点

- **三档权限与 `data/vault/` 隔离库**：日志、相册、网盘分类与导航分类均支持 **公开 / 加密（口令解锁）/ 私有（仅博主可见）**。本机私有、加密及备份文件自动隔离存入不可 Web 直访的 `data/vault/`；S3/R2 非公开对象自动签发 600 秒短时预签名直链。
- **零框架安全基线**：数据库全面使用 PDO 预处理（关闭模拟预处理）；S3 密钥、Turnstile Secret Key、SMTP 密码与 AI API Key 均基于 `app_key` 使用 **AES-256-GCM** 加密落库；上传校验真实 MIME、拦截高危脚本及同源 SVG/HTML。
- **WebP 缩略图与三级 EXIF 兜底**：照片上传自动按 EXIF 方向转正、生成 WebP 缩略图并无损剥离 GPS 地理坐标；相机参数提取支持 `exif` → `imagick` → 纯 PHP JPEG 二进制解析三级自动降级。
- **静态资源拆包合并与首屏提速**：
  - 前后台样式分别打包为 `assets/css/front.bundle.css` 与 `assets/css/admin.bundle.css`；
  - 全局脚本拆分为前后台共享的 `assets/js/core.js` 与后台专用的 `assets/js/admin-core.js`（均使用 `defer`）；
  - 本地字体精简为 `assets/fonts/` 下 `fonts.css` + 2 个 `.woff2` 子集（霞鹜文楷 + 马善政）并采用 `preload` 与 `font-display: fallback` 异步加载，标题走系统宋体、正文走霞鹜文楷、装饰字走马善政；
  - 公开相册封面、照片墙与灯箱大图直接输出 `/uploads/...` 或 S3/R2 `public_url` 静态直链，且 `/favicon.svg`、`/robots.txt`、`/sitemap.xml`、`/cron/backup` 与无会话匿名公开媒体自动跳过 `Session::start()`，便于 CDN 边缘缓存。

---

## 运行环境要求与快速开始

### 环境要求

- **PHP**：`7.4` 及以上，推荐 **PHP 8.1 – 8.3+**
- **数据库**：**SQLite 3.24+**（个人博客推荐，零配置单文件）或 **MySQL 5.7+ / MariaDB 10.3+**
- **必需扩展**：`pdo`、`pdo_sqlite`（或 `pdo_mysql`）、`mbstring`、`json`、`openssl`
- **推荐扩展**：`gd` 或 `imagick`（WebP 缩略图与转正）、`exif`（相机信息读取）、`curl`（R2/S3、OpenList、Turnstile、AI 助手与伪静态自检）、`zlib`（`.json.gz` 备份压缩）、`zip`（附件备份包与 Markdown ZIP 导出）、`fileinfo`（上传 MIME 校验）

### 3 步快速开始

1. **部署源码到网站根目录**：上传发布包解压（解压后删除 `.zip`），或克隆仓库到站点根目录（确保不暴露 `.git/`），并保证站点根目录（首次写入 `config.php`）及 `data/`、`uploads/` 对 PHP 进程可写。
2. **访问安装向导**：浏览器打开 `https://你的域名/install.php`，按向导完成环境检测、数据库选择（默认 SQLite `data/blog.db`）与管理员账号设置（密码不少于 8 位）。
3. **完成双重锁定**：安装成功后会自动生成 `config.php` 与 `data/install.lock` 锁定安装入口；随后访问 `/admin.php` 或点击侧栏「主」字印章即可登录管理。

---

## 多环境部署教程

> 系统默认采用参数式网址（`/?s=posts`、`/?p=12`），无需任何伪静态即可在所有环境中开箱即用；如需在后台「系统设置 → 基础设置」启用「伪静态网址」，请先按对应 Web 服务器完成下方规则配置。

<details>
<summary><b>a) Nginx 部署配置（VPS / 宝塔面板 / 1Panel 通用）</b></summary>

根目录附带了精简模板 [`nginx.conf.example`](nginx.conf.example)。以下为完整可用的 `server` 配置示例（宝塔 / 1Panel 可将 1–3 段规则粘贴到站点「伪静态」配置中，并在 `server` 块确保 `client_max_body_size 64M;`）：

```nginx
server {
    listen 80;
    listen 443 ssl http2;
    server_name blog.example.com;

    ssl_certificate     /etc/nginx/ssl/blog.example.com/fullchain.pem;
    ssl_certificate_key /etc/nginx/ssl/blog.example.com/privkey.pem;

    root /www/wwwroot/suiyue-blog;
    index index.php;

    # 允许上传较大原图与附件（需 >= .user.ini 中的 post_max_size 64M）
    client_max_body_size 64M;

    # 1. 安全拦截：禁止外部访问敏感目录、点文件、文档与数据库文件
    location ~ /\.(?!well-known).* { deny all; }
    location ~ ^/(data|core|app|tools|docs)/ { deny all; }
    location ~ ^/uploads/(backup|_private)/ { deny all; }
    location ~* ^/(config\.php|config\.sample\.php|nginx\.conf\.example|README\.md|CHANGELOG\.md|LICENSE|[^/]+\.zip)$ { deny all; }
    location ~* \.(sqlite\d?|db-wal|db-shm|db-journal)$ { deny all; }

    # 2. 上传目录禁止执行 PHP 与同源脚本/矢量文件
    location ~* ^/uploads/.*\.(php\d?|phtml|phar|pl|py|cgi|sh|html?|xhtml|mhtml|svgz?|hta|swf)$ { deny all; }

    # 3. 伪静态路由：静态文件直接返回，其余交由 index.php
    location / {
        try_files $uri $uri/ /index.php$is_args$args;
    }

    # 4. PHP-FPM 解析（按实际 sock 或端口修改）
    location ~ \.php$ {
        try_files $uri =404;
        fastcgi_pass unix:/run/php/php8.3-fpm.sock;
        fastcgi_index index.php;
        include fastcgi_params;
        fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
    }

    # 5. 字体与静态资源长期缓存
    location ~* \.(woff2|woff|css|js|svg|png|jpg|jpeg|webp|gif|ico)$ {
        expires 30d;
        add_header Cache-Control "public, max-age=2592000";
        access_log off;
    }

    # 6. 若前方接入 Cloudflare CDN，建议还原真实访客 IP（配合后台「直连默认」模式防伪造头）
    # set_real_ip_from 173.245.48.0/20;
    # set_real_ip_from 103.21.244.0/22;
    # ...（完整网段见 https://www.cloudflare.com/ips-v4 及 ips-v6）
    # real_ip_header CF-Connecting-IP;
}
```

> 若部署在 `/blog/` 二级目录，请将第 3 步改为：`location /blog/ { try_files $uri $uri/ /blog/index.php$is_args$args; }`。

</details>

<details>
<summary><b>b) Caddy v2 部署配置（Caddyfile · 自动 HTTPS）</b></summary>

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

    # 6. PHP-FPM 解析（自带伪静态 try_files 语义）与静态文件服务
    php_fastcgi unix//run/php/php8.3-fpm.sock
    file_server
}
```

</details>

<details>
<summary><b>c) Apache / 虚拟主机部署（cPanel / ISPmanager / 共享主机）</b></summary>

1. **PHP 版本与扩展**：在主机面板切换为 **PHP 8.1 – 8.3**，启用 `pdo_sqlite`（或 `pdo_mysql`）、`mbstring`、`openssl`、`gd`（或 `imagick`）、`curl`、`fileinfo`、`zip`、`exif`。
2. **上传上限（`.user.ini`）**：根目录自带 [`.user.ini`](.user.ini)（`upload_max_filesize = 50M`、`post_max_size = 64M`），PHP-FPM / FastCGI 虚拟主机在 1–5 分钟内自动生效；若主机使用旧式 `mod_php`，请在面板「PHP INI Editor」手动调大。
3. **伪静态与目录防护（`.htaccess`）**：
   - 根目录 [`.htaccess`](.htaccess)、[`data/.htaccess`](data/.htaccess) 与 [`uploads/.htaccess`](uploads/.htaccess) 已内置敏感目录拦截、禁止上传目录执行脚本、静态资源缓存与伪静态重写规则。
   - 若部署在 `/blog/` 二级目录，在根目录 `.htaccess` 的 `RewriteEngine On` 下方取消注释并改为 `RewriteBase /blog/`。
   - 请在主机面板确认文件管理器勾选了「显示隐藏文件」，确保上述 `.htaccess` 与 `.user.ini` 未在上传时漏传。

</details>

---

## Cloudflare CDN 加速与安全配置

> 如果主机位于海外或希望全站字体、静态资产与图床获得更低的跨国访问延迟，推荐按以下 4 项配置 Cloudflare（可搭配免费 10GB 存储、零出口流量费的 Cloudflare R2 存放相册与网盘大文件）。

<details>
<summary><b>a) Cache Rules 缓存规则（缓存静态资源，严格绕过动态管理与会话）</b></summary>

前往 Cloudflare 域名面板 **缓存 → Cache Rules → 创建规则**，注意 **排在后面的规则会覆盖前面的规则**，请严格按从上到下 `1 → 2 → 3` 顺序部署：

1. **规则 1：静态资源与公开上传缓存（`Static Assets & Fonts Cache`）**
   - 表达式：
     ```text
     starts_with(http.request.uri.path, "/assets/") or (starts_with(http.request.uri.path, "/uploads/") and not starts_with(http.request.uri.path, "/uploads/backup") and not starts_with(http.request.uri.path, "/uploads/_private")) or http.request.uri.path.extension in {"woff2" "woff" "css" "js" "svg" "png" "jpg" "jpeg" "webp" "gif" "ico"}
     ```
   - 缓存资格：**符合缓存条件**；边缘 TTL：**忽略缓存控制标头，使用此 TTL → 1 个月**（全站静态资源带 `?v=` 版本参数，升级自动刷新）；浏览器 TTL：**遵守源服务器 TTL**。

2. **规则 2：公共 SEO 与图标缓存（`SEO & Favicon Cache`）**
   - 表达式：
     ```text
     http.request.uri.path in {"/favicon.svg" "/robots.txt" "/sitemap.xml"} or http.request.uri.query contains "s=favicon" or http.request.uri.query contains "s=robots" or http.request.uri.query contains "s=sitemap"
     ```
   - 缓存资格：**符合缓存条件**；边缘 TTL：**使用源服务器提供的缓存控制标头（如果存在）**。

3. **规则 3：后台、安装、API、定时任务与已登录会话绕过缓存（`Bypass Admin API & Session` · 务必置于最后）**
   - 表达式：
     ```text
     starts_with(http.request.uri.path, "/admin") or http.request.uri.path eq "/admin.php" or http.request.uri.path eq "/install.php" or starts_with(http.request.uri.path, "/api/") or starts_with(http.request.uri.path, "/cron/") or http.request.uri.query contains "api=" or http.request.uri.query contains "do=" or http.request.uri.query contains "login=" or http.request.uri.query contains "s=cron" or http.request.uri.query contains "m=" or http.cookie contains "SYSESS=" or http.cookie contains "SYREM="
     ```
   - 缓存资格：**绕过缓存**。

> 同时在 **缓存 → 配置** 中保持缓存级别为 **标准（Standard）**，确保 `?v=` 与参数网址正常区分缓存；每次覆盖升级后建议执行一次 **清除所有内容**。

</details>

<details>
<summary><b>b) 速度优化开关建议（HTTP/3 · Brotli · Early Hints · 0-RTT · 关闭 Rocket Loader）</b></summary>

前往 **速度 → 设置** 与 **SSL/TLS → 边缘证书**：

- **建议开启**：
  - **HTTP/3（使用 QUIC）**：改善跨境丢包环境下的多文件与图片并发加载。
  - **Brotli**：自动压缩本地 `front.bundle.css`、`admin.bundle.css`、`core.js` 等文本资产。
  - **Early Hints** 与 **0-RTT 连接恢复**：减少首屏与回访 TLS/资源预加载等待时间。
  - **TLS 1.3**：减少握手 RTT。
- **务必关闭**：
  - **Rocket Loader™**：**关闭**。本系统的 `window.SY` 全局配置、Turnstile 显式渲染与灯箱/编辑器均依赖 `defer` 脚本确定执行顺序，开启 Rocket Loader 会改写脚本加载时序导致报错或人机验证无法渲染。
  - **Cloudflare Fonts**：**关闭**（本程序已内置本地 `.woff2` 字体，无需额外改写字体请求）。

</details>

<details>
<summary><b>c) SSL/TLS 加密模式（务必使用 Full / Full strict）</b></summary>

- 前往 **SSL/TLS → 概述**，将加密模式设为 **完全（Full）** 或 **完全（严格 / Full strict）**（可在源站安装 Let's Encrypt 或 Cloudflare Origin CA 15 年证书）。
- **切勿选择「灵活（Flexible）」**：否则源站接收 HTTP 请求而浏览器访问 HTTPS，会导致重定向死循环或后台 Cookie/CSRF 异常。

</details>

<details>
<summary><b>d) 真实 IP 来源、Turnstile 人机验证与防盗链联动</b></summary>

1. **后台「真实 IP 来源」模式配置（`ip_header_mode`）**：
   - 登录后台 → **系统设置 → 安全设置 → 访客真实 IP 与可信反向代理**：
     - 若已在 Nginx 层用 `set_real_ip_from` + `real_ip_header CF-Connecting-IP;` 还原真实 IP：保持默认的 **「直连服务器 / Nginx 已还原真实 IP」**（防客户端伪造请求头）。
     - 若域名直接由 Cloudflare 回源且未在 Nginx 还原 IP：选 **「已接入 Cloudflare（仅信任 CF-Connecting-IP）」**，并在「可信反向代理 IP / CIDR 网段」中填入 Cloudflare 官方回源网段（见 [`cloudflare.com/ips`](https://www.cloudflare.com/ips)）。
     - 其他反向代理场景可按需选择 **「Nginx 反向代理」** 或 **「通用多级反代」**。
   - **重要**：防爆破限流、评论限流与拉黑功能均依赖真实 IP；未配置正确时同一 CF 节点访客会共享 IP 计数。
2. **Cloudflare Turnstile 登录人机验证**：
   - 在 Cloudflare 控制台创建 Turnstile 小组件并添加博客域名后，到 **系统设置 → 安全设置** 填入 `Site Key` 与 `Secret Key` 并启用即可在「加盖私印」登录弹窗生效。
3. **边缘图片防盗链与 R2 图床分离**：
   - 如需将大流量图片/网盘彻底剥离出主机，可在 **系统设置 → 存储设置** 新增 S3/R2 实例并绑定 R2 自定义域名（CORS 需在 `ExposeHeaders` 暴露 `ETag` 以支持分片直传）。
   - 推荐在 Cloudflare **安全性 → 安全规则** 按 `http.referer` 拦截对 `/uploads/` 与 R2 图床的跨站盗链（节省源站流量）；同时可为 `/cron/` 或 `s=cron` 放行定时备份触发请求。

</details>

---

## 目录结构说明

```text
suiyue-blog/
├── index.php                     # 前台统一入口（参数式网址与伪静态路由分发）
├── admin.php                     # 后台管理入口（/admin.php?m=posts 等）
├── install.php                   # 图形化安装向导（由 config.php + data/install.lock 双重锁定）
├── config.sample.php             # 配置文件模板（安装向导自动生成 config.php）
├── .htaccess / .user.ini         # Apache 伪静态与安全规则 / PHP 上传大小限制
├── nginx.conf.example            # Nginx 部署参考配置
├── app/
│   ├── routes.php                # 前后台与 API 路由表
│   ├── pages.php                 # 页面元信息与按需资源清单
│   ├── controllers/              # 前后台与接口控制器
│   ├── models/                   # 数据模型（Post / Album / DriveFile / Category / Comment / Todo）
│   └── views/                    # 视图模板（front / admin / install / layouts / partials）
├── core/                         # 无框架核心引擎（Router / DB / Access / Image / Backup / AiClient / Mailer 等）
│   ├── db/                       # SQLite / MySQL 数据库方言适配
│   └── storage/                  # 存储抽象层（LocalDriver / OpenListDriver / S3Driver / Secret）
├── assets/
│   ├── css/                      # tokens.css、shared.css、front.css、admin.css、pages/* 及打包产物 front.bundle.css / admin.bundle.css
│   ├── js/                       # core.js、admin-core.js 及各页交互脚本 pages/*
│   ├── fonts/                    # 本地字体（fonts.css + 2 个 .woff2 子集：霞鹜文楷 + 马善政）
│   ├── icons/                    # 本地 Phosphor 图标（phosphor.css + Phosphor*.woff2）
│   └── images/                   # 默认占位图（placeholder.svg）
├── data/                         # SQLite 库、日志 logs/、会话 sessions/、隔离库 vault/（禁止 Web 直访）
├── uploads/                      # 本机存储公开上传目录（禁止脚本执行）
├── tools/
│   ├── build-assets.py           # 零依赖 Python 3 静态 CSS 合并打包脚本
│   ├── reset-password.php        # CLI 管理员密码重置脚本
│   └── tw-classes.txt            # Tailwind 工具类白名单清单
└── docs/SPEC.md                  # 系统开发规格说明
```

---

## 升级、备份迁移与静态打包

- **平滑升级**：保留生产站点的 `config.php`、`data/` 与 `uploads/`，将其余程序文件覆盖更新后访问任意页面，系统会自动执行增量配置检查与迁移；如有更新静态资源，记得清理浏览器及 Cloudflare 边缘缓存。
- **定时自动备份与跨站迁移**：
  - 在后台 **系统设置 → 备份还原** 配置好远程存储备份路径后，复制带 `cron_key` 的计划任务网址（`/?s=cron&...` 或 `/cron/backup?key=...`），通过主机定时任务或外部监控每小时触发一次，即可按设定周期自动导出 `.json.gz` 数据库与 `-uploads.zip` 附件备份包。
  - 备份元数据会安全记录可迁移源 `app_key`，在新站点还原时自动将存储密钥、SMTP 密码、Turnstile 与 AI 密钥重加密为新站点密钥（亦兼容手动填写旧 `app_key` 还原早期备份）。
- **静态 CSS 重新打包**：若修改了 `assets/css/` 下的源码样式表，可在项目根目录运行以下零外部依赖脚本重新生成 `front.bundle.css` 与 `admin.bundle.css`：
  ```bash
  python3 tools/build-assets.py
  ```

---

## 安全注意事项

1. **严禁暴露配置文件与数据目录**：[`config.php`](config.sample.php) 内含数据库凭据与核心加密密钥 `app_key`，[`data/`](data/.htaccess) 存放 SQLite 数据库、会话、日志及 `data/vault/` 私有隔离文件。Apache 已通过 `.htaccess` 拦截，**Nginx / Caddy 部署时务必确认已配置对应拒绝规则**，且仓库内的 `.gitignore` 已默认忽略这些敏感路径，切勿提交到公开 Git 仓库。
2. **保持调试模式关闭**：生产环境务必保持 `config.php` 中 `'debug' => false`，日常错误日志请查看 `data/logs/error-YYYYMM.log`。
3. **管理员密码重置**：如遗忘密码，仅限登录服务器终端在站点根目录执行：
   ```bash
   php tools/reset-password.php 你的新密码（至少8位）
   ```
   重置后会自动作废所有旧会话与记住登录令牌。

---

## 常见问题（FAQ）

<details>
<summary><b>1. 上传较大照片时提示超限或返回 HTTP 413？</b></summary>

- 根目录 `.user.ini` 已预设 `upload_max_filesize = 50M` 与 `post_max_size = 64M`，PHP-FPM 模式通常 1–5 分钟内生效；旧式 `mod_php` 需在面板手工修改 PHP 参数。
- 若遇到 HTTP 413，请在 Nginx 中添加 `client_max_body_size 64M;`，或在 Caddy 中配置 `request_body { max_size 64MB }`；若使用 Cloudflare 免费版，单次请求上限为 100MB，超大文件建议使用网盘的 R2/S3 分片直传。

</details>

<details>
<summary><b>2. 接入 Cloudflare 后触发登录防爆破误伤，或获取不到真实访客 IP？</b></summary>

请前往 **后台 → 系统设置 → 安全设置 → 访客真实 IP 与可信反向代理**：若未在 Nginx 层使用 `set_real_ip_from` 还原 IP，请将「访客真实 IP 来源」切换为 **「已接入 Cloudflare（仅信任 CF-Connecting-IP）」** 并填入 Cloudflare 官方回源网段列表；若已在 Nginx 层还原，则保持 **「直连默认」**。

</details>

<details>
<summary><b>3. 网盘对接 R2 / S3 分片上传提示失败或读取不到 ETag？</b></summary>

检查存储桶 CORS 规则：`AllowedOrigins` 需填写精确的 `https://你的域名`（不带末尾 `/`），`AllowedMethods` 包含 `PUT, POST, GET, HEAD`，且 **`ExposeHeaders` 必须包含 `ETag`**。

</details>

<details>
<summary><b>4. 开启「伪静态网址」时后台环回检测未通过？</b></summary>

先按对应部署文档配好伪静态规则并重载服务，再用浏览器访问 `https://你的域名/sy-rewrite-test`：若能直接输出纯文本 `sy-rewrite-ok`，说明规则已生效；若仅因主机防火墙或 Cloudflare WAF 拦截了服务器自身回环请求，在后台二次确认弹窗点击「仍然开启」即可。

</details>

<details>
<summary><b>5. 如何重新运行安装向导？</b></summary>

手动删除站点根目录的 `config.php` 与 `data/install.lock`（如需全新建库请同时备份或移走原 `data/blog.db`），然后访问 `/install.php` 即可。

</details>

---

## 更新日志与开源协议

- **更新记录**：完整版本演进请见 [CHANGELOG.md](CHANGELOG.md)。
- **开源协议**：本项目基于 [MIT License](LICENSE) 开源；内置字体遵循 SIL Open Font License 1.1（霞鹜文楷、马善政），图标与样式基础使用 Phosphor Icons（MIT）与 Tailwind CSS（MIT）。
- **反馈与贡献**：欢迎通过 GitHub Issues 提交使用反馈或改进建议；提交 PR 前若涉及样式调整，请同步运行 `python3 tools/build-assets.py` 并保证所有文件为 UTF-8 无 BOM 编码。
