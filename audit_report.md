# 岁月博客（PHP v1.2.9）全面体检与重构决策评估报告

> **检查说明**：本次检查为**100% 只读审计**，未修改项目中的任何原有代码或配置。报告结合了项目实际代码（而非仅看旧版规格书 `docs/SPEC.md`），既包含给非技术人员的通俗结论，也附带供技术顾问核对的精确文件路径、符号名与行号。

---

## 核心摘要（先看结论）

1. **它不只是一个博客，而是一套“个人数字空间”**：当前项目已实现 **日志文章、生活相册（含 EXIF/灯箱）、个人网盘（含 S3/OpenList 挂载与音频歌词/文档在线预览）、常用导航、四象限待办 + 番茄钟、留言板与评论系统、AI 写作助手、跨数据库备份还原** 共 8 大模块。整体核心逻辑其实比较规范（数据库全部用了防注入预处理、后台接口有权限与 CSRF 校验）。
2. **为什么在虚拟主机上经常触发“连接频率限制”？**
   不是前端死循环，也不是后台偷跑定时任务，而是以下 **三大“瞬间并发请求风暴”** 叠加导致的：
   - **头号元凶（字体切片过多）**：本地字库目录 `assets/fonts/` 共有 **594 个文件（20.47 MB）**，其中 `fonts.css` 把 3 套中文字体切成了 **593 个 `.woff2` 小切片**。访客打开一个包含汉字的页面，浏览器会在 1 秒内同时发起 **几十到上百个并发 HTTP 请求** 下载字体碎片，直接撞穿虚拟主机的“单 IP 并发连接数 / 每秒请求数限制”。
   - **二号元凶（静态资源走 PHP 动态代理 + 会话文件锁排队）**：文章正文中插入的图片/附件全部生成 `/media/attachment/{id}`（PHP 路由），动态网站图标 `/favicon.svg` 也走 PHP。更隐蔽的是：访客打开任意页面时，网站就会下发 `SYSESS` 会话 Cookie；随后加载文章内图片时，浏览器带上 Cookie 请求 `/media/attachment/{id}`，导致本可跳过会话的媒体请求重新触发 `Session::start()`，**把同一用户的并发图片请求卡在磁盘会话文件锁上排队**，同时白白消耗 PHP 进程与数据库连接。
   - **三号元凶（静态样式脚本零散）**：每个页面固定加载 7–8 个独立 CSS 文件 + 1–2 个 JS 文件 + 图标字体，页面刚打开就有十几个基础请求。
3. **数据库与部署结论**：
   - 项目**已经原生支持 SQLite 作为默认首选引擎**（带 WAL 并发读优化与 5 秒锁等待），且自带 MySQL ↔ SQLite 通用备份互转功能。个人博客极度“读多写少”，迁到 1GB 低配 VPS 时 **直接使用 SQLite 即可省掉 MySQL 常驻内存**；但若继续留在挂载了网络磁盘（NFS）的便宜虚拟主机，SQLite 的 WAL 模式容易锁库，需谨慎。
   - **高危安全问题发现 3 项**（文件扩展名结尾加点/空格绕过黑名单、反代环境下伪造 `CF-Connecting-IP` 绕过密码爆破限制、远程请求客户端 `Http.php` 的 SSRF/DNS 重绑定缺口），建议优先修复。

---

## 一、项目功能与样式细节盘点

### 1.1 真实访问入口（4 个）

| 入口文件 | 用途 | 权限与机制 |
|---|---|---|
| [index.php](file:///c:/Users/ATing/Desktop/项目/blog/php/index.php) | 前台总入口 | 分发前台所有页面、媒体代理、SEO 文件、登录/退出、前台评论与自动备份触发地址（`/cron/backup`） |
| [admin.php](file:///c:/Users/ATing/Desktop/项目/blog/php/admin.php) | 后台总入口 | 仅处理 `/admin/*` 页面和 `/api/admin/*` 接口，强制登录与 CSRF 校验 |
| [install.php](file:///c:/Users/ATing/Desktop/项目/blog/php/install.php) | 4 步安装向导 | 检查环境 -> 选 SQLite/MySQL -> 设站点与管理员 -> 生成 `config.php` 和 `data/install.lock` 后自动锁定 |
| [tools/reset-password.php](file:///c:/Users/ATing/Desktop/项目/blog/php/tools/reset-password.php) | 命令行重置密码工具 | 仅允许终端 CLI 运行（网页访问直接返回 403），重置密码并清空所有登录会话 |

> **网址模式（`core/Url.php`）**：默认使用参数式网址（如 `/?p=12`、`/?s=posts`、`/admin.php?m=posts`），后台开启“伪静态”后前台可切换为 `/post/12.html`、`/posts` 等路径；后台与 API 始终走参数式路径。

### 1.2 真正正在使用的前后台功能清单

#### 前台功能（12 个视图页面 + 媒体/SEO 接口）
1. **首页（`/` -> `PostController::home`）**：农历日期标题、站点题记、最近 2 篇公开文章（置顶优先）、最近 2 个公开相册、建站运行天数统计。
2. **日志列表（`/posts`、`/posts/{slug}` -> `PostController::index`）**：分类筛选（含未分类）、关键字搜索（`?q=`）、标签筛选（`?tag=`）、按年份折叠分组（中文卷名与干支纪年）、分页、加密文章点击触发口令弹窗解锁。
3. **日志详情（`/post/{slug}` -> `PostController::show`）**：阅读进度条、回到顶部、字数与预计阅读时间、天气/心情印章、自动生成的右侧文章目录（`>=2` 个标题且屏幕 `>=1080px` 显示）、Markdown/旧版 HTML 渲染、代码框一键复制、图片点击灯箱、上一篇/下一篇导航、文末评论区、加密文章口令解锁（`POST /post/{id}/unlock`）。
4. **时光归档（`/archive` -> `PostController::archive`）**：合并展示文章与相册的时间轴（含十二时辰标记），支持年份下拉跳转，前端通过 `<template class="archive-batch">` 按每批 8 条懒加载渲染。
5. **生活相册列表（`/albums`、`/albums/{slug}` -> `AlbumController::index`）**：分类筛选、搜索、按年分组、3 列拍立得卡片；加密相册显示牛皮纸信封 + 火漆印，支持口令解锁（`POST /album/{id}/unlock`）；未登录时隐藏加密/私密内容（管理员可见私密胶片反色预览）。
6. **相册详情（`/album/{slug}` -> `AlbumController::show`）**：照片瀑布流网格、懒加载缩略图、点击打开全屏暗色灯箱（支持 EXIF 相机/镜头/光圈/快门/ISO/焦距展示、缩略图条、滚轮/双击放大 170%、触摸滑动与键盘左右翻页）、观影评论区。
7. **个人网盘列表（`/drive`、`/drive/{slug}` -> `DriveController::index`）**：按分类分组展示文件与多文件“选集/合集”卡片、类型图标、关键字搜索；单页无搜索时支持前端切换分类手风琴折叠状态。
8. **网盘文件详情与展卷台（`/drive/{id}` -> `DriveController::show`）**：书册封面视觉展示、元信息（大小/类型/下载次数/农历上传日期）、同卷选集列表、Markdown 内容提要、评论区；点击“展卷预览”打开宽幅阅读器，支持 **图片缩放、视频播放、音频黑胶转盘 + 同步 `.lrc` 歌词（本地同库/同目录/在线 `lrclib.net` 三级查找）、PDF 内嵌预览、Markdown 渲染/源码切换、CSV/TSV/XLSX 表格预览、纯文本/代码预览、Office 文档预览**，音视频支持播完 3 秒自动连播下一首。
9. **访客留言板（`/guestbook` -> `GuestbookController::index`）**：博主顶部置顶寄语、信笺纸样式留言表单（支持“悄悄话”仅博主与本人可见、算术验证码、蜜罐防机器）、楼层号（`#N`）与二级回复。
10. **常用导航（`/nav` -> `NavController::index`）**：按分类卡片展示书签站点，支持页内实时关键词过滤（纯前端 DOM 筛选，不发网络请求），私密分类仅管理员可见；网站图标已作为 Base64 内嵌在数据库中。
11. **我的待办（`/todo` -> `TodoController::index`）**：艾森豪威尔四象限任务板（重要紧急 / 重要不紧急 / 紧急不重要 / 不重要不紧急）+ 专注番茄钟全屏模式；默认仅博主可编辑（可配置是否允许访客只读查看），支持拖拽排序、详情弹窗（悬停 0.5 秒或点击查看）、完成进度统计与待办报告导出。
12. **SEO 与系统支撑端点**：动态 SVG 印章网站图标（`/favicon.svg`）、`robots.txt`、`sitemap.xml`、伪静态探测（`/sy-rewrite-test`）、文章附件鉴权输出（`/media/attachment/{id}`）、相册照片鉴权输出（`/media/photo/{id}`）、定时备份入口（`/cron/backup`）、评论提交（`POST /api/comment`）。

#### 后台功能（8 个管理页面，统一通过 `admin.php` 访问）
1. **仪表盘（`admin/dashboard`）**：文章/相册/网盘/未读评论/待办/存储用量 6 项核心统计卡片、4 个快捷入口、近期文章与留言、存储状态与 PHP 运行环境/最近备份信息。
2. **文章管理（`admin/posts`）**：文章多条件筛选与分页、置顶切换、批量移动分类与批量删除、文章分类增删改、文章附件弹窗管理（查看/上传/移除）。
3. **文章编辑（`admin/post-edit`）**：Markdown 编辑器（支持快捷工具栏、实时分栏预览、全屏专注、剪贴板粘贴图片、拖拽上传文件、本地 `localStorage` 草稿恢复、5 秒防抖 + 30 秒定时自动保存）、定时发布、天气/心情印章、媒体库插图选择器（本篇附件 / 相册 / 网盘）、**AI 写作助手抽屉**（续写/扩写/润色/排版/生成摘要与标签，支持一键替换/插在下方与单步撤回）。
4. **相册管理（`admin/albums`）**：相册 CRUD、生成随机口令、目录浏览器选目录/新建目录、封面选择器、批量删相册（可选同步删物理文件）；照片网格管理（拖拽排序、设封面、隐藏/显示切换、EXIF 查看与编辑、批量移动/删除）；支持浏览器端 Canvas 预先生成 800px WebP 缩略图并批量导入已有存储中的照片。
5. **网盘管理（`admin/drive`）**：网盘分类 CRUD（支持公开/私密）、文件与合集折叠管理、单文件/批量移动与删除（可选删源文件）、Markdown 简介编辑；支持常规上传、**S3 浏览器直传分片上传**、以及从已有存储目录批量认领文件/整个文件夹。
6. **留言管理（`admin/comments`）**：分“访客留言”和“内容评论”两个 Tab，按未读/待审/已通过/垃圾筛选与搜索，支持一键已读、通过、标垃圾、删除、拉黑 IP、行内回复；可配置博主寄语、先审后发、算术验证码、关键词/IP/邮箱黑名单与 **SMTP 邮件通知测试**。
7. **导航管理（`admin/nav`）**：站点分类与站点 CRUD、内置 Phosphor 图标选择器、重新抓取网站 Favicon、同分类内拖拽排序、批量移动与删除。
8. **系统设置（`admin/settings`）**：分 6 个子页签——基础设置（站点信息、SVG 印章字实时预览、导航模块文案自定义、题记、伪静态检测与开关、SEO）、存储设置（本机/OpenList/S3 实例管理、R2/OSS/COS 预设、连通性测试、4 大业务存储绑定与目录浏览）、AI 设置（Gemini / Cloudflare / OpenAI 兼容接口配置、拉取模型列表、密钥加密存储）、安全设置（修改密码、Turnstile 人机验证、记住登录、待办公开、会话有效期、可信反代 IP）、时区设置、备份还原（自动备份计划、远程备份列表下载/删除/输入“还原”二次确认还原、上传备份包还原、导出全站文章 Markdown ZIP 包）。

---

### 1.3 疑似死代码、废弃页面、重复函数与未使用文件清单

> 以下每一项均已在全仓库（`.php` / `.js` / `.css`）交叉检索确认。

#### A. 明确未使用的 PHP 类方法与函数
- **`app/controllers/AdminController.php`**：`AdminController::page()`（L17–27）没有任何调用方，目前仅 `AdminController::layoutData()` 被 `core/View.php:22` 使用。
- **`app/controllers/FrontController.php`**：`FrontController::todo()`（L41–48）和 `FrontController::page()`（L28–38）已废弃无外部调用（`/todo` 路由已直接指向 `TodoController::index()`），目前仅 `FrontController::meta()` 在用。
- **`app/models/Category.php`**：`Category::names()`（L29–36）全库 0 调用。
- **`core/Request.php`**：`Request::post()`（L205–208）全库 0 调用。
- **`core/Router.php`**：`Router::name()`（L49–54）全库 0 调用；`Router::add()` 中写的 `{year}` / `{month}` / `{day}` 占位符解析（L33–37）没有任何路由使用。
- **`core/helpers.php`**：`asset()` 函数（L22–25）全库 0 调用（模板全部直接拼接 `SY_A`）。

#### B. 遗留/半废弃逻辑与未接入字段
- **网盘密码锁死分支**：自 v1.1.1 起网盘已取消单文件密码功能（`DriveFile::find()` 固定返回 `NULL AS password_hash`），但 `app/models/Comment.php:83`、`DriveFile.php:142,181` 仍在调用 `Access::unlocked('drive', ...)`，`core/Seo.php:213-216` 仍在输出根本不会触发的 `'此文件受密码保护'` 描述。
- **文章首字下沉死变量 `$dropcap`**：`Post::prepareArticle()`（`app/models/Post.php:305,320,381`）把 `$dropcap` 硬编码为 `false` 传给 `PostController::show` 和 `app/views/front/post.php:11,18`，但模板中从未使用。
- **未接入设置界面的配置项（`core/Settings.php:18,27-28`）**：
  - `'per_page' => '10'`：全库没有任何分页逻辑读取它（各页面均硬编码每页条数）。
  - `'font_mode'` 与 `'font_cdn'`：`partials/head.php:11,50,54` 读取了这两个配置，但 `SettingsController::rules()` 和后台 `settings.php` 里**没有提供设置入口**，用户无法在界面修改字体方案（而旧规格书 `SPEC.md` 原本计划有此开关）。
- **数据库冗余字段（`core/Schema.php`）**：`posts.cover`（后台从未写入，仅 `Seo.php:159` 读）、`drive_files.share_token`（插入时始终为 `null`，从未生成或查询）、`categories.parent_id`（始终为 `0`）、`comments.url`（从不写入展示）、`nav_sites.visibility`（始终为 `'public'`，权限实际挂在分类上）。
- **模板与前端全局冗余**：
  - `app/pages.php` 中所有页面的 `'js_pre' => false`，全库不存在任何 `*.pre.js` 文件，`partials/scripts.php:106` 的预加载分支处于闲置状态。
  - `partials/scripts.php:19` 向所有页面输出的 `window.SY.urls.album`（硬编码 `slug => 'demo'`）在全部 JS 文件中 0 引用。
  - `app/views/layouts/admin.php:15` 的 `<div class="sidebar-overlay"></div>` 属于旧版抽屉遗留空节点；`app/views/admin/comments.php:26` 计算的 `$hostLines` 从未使用；`app/views/admin/albums.php:300` 在 PHP 里计算的 `$albumPer`/`$albumPages` 从未使用（实际由 `albums.js` 纯前端分页）。
  - `app/views/admin/post-edit.php:53,75,84` 的 `.img-modal-pane` 无对应 CSS 和 JS 引用。

#### C. 废弃的 JS/CSS 与构建残留
- **死 JS 代码（`assets/js/core.js:530-552`）**：`initMobileDrawer()` 查找 `.hamburger-btn`、`.close-drawer`、`.sidebar-overlay`，但前后台模板早已改用 `.mobile-menu-btn`、`.spine-close-btn`、`#mobile-backdrop` 与 `toggleMobileMenu()`。
- **从不被调用的 JS 公共函数**：`core.js:84` 的 `toggleSelectAll()` 从未被调用（5 个后台 JS 各自重写了一遍）；`core.js:1576-1608` 的全局表格复选框计数器与 `drive.js` 的合集折叠复选框冲突，迫使 `drive.js` 写了一个 `12ms` 延迟去覆盖 `core.js` 的结果。
- **未使用的 CSS 规则**：
  - `shared.css:1378-1409, 2559-2645` 的 `.hamburger-btn`、`.close-drawer`、`.sidebar-overlay` 均已废弃；`.todo-delete`（`shared.css:2475`）和 `.todo-text[contenteditable="true"]`（`front.css:88`）已由弹窗编辑取代。
  - `assets/css/admin.css:186,244` 的 `.sy-select-wide`、`.fb-item.selected`（L694,764）未被任何页面使用。
- **隐藏 Bug（顺带发现）**：`albums.js:336,360` 和 `drive.js:305,349` 调用了 `showToast(..., 'err')`，但 `core.js:26` 的 `showToast(msg, duration)` 第二个参数是“显示毫秒数”，传入 `'err'` 会被转成 `0ms`，导致错误提示刚弹出就瞬间消失！此外 `posts.php:158` 等处用了 `.underline`、`settings.php:801` 用了 `.max-w-[460px]`，但这两个类名漏在了 `tailwind-utilities.css` 外未生效。
- **辅助工具文件**：`tools/tw-classes.txt` 只是构建期记录 Tailwind 类名的清单，运行时不加载；`assets/css/pages/admin/posts.css` 仅 163 字节（3 行），却作为独立 CSS 文件发一次 HTTP 请求。

---

### 1.4 前端页面结构与视觉样式细节

#### 视觉设计规范（`assets/css/tokens.css`）
全站采用统一的 **“古典书卷 / 宣纸书脊”** 视觉风格，**没有全局暗黑模式切换**（仅灯箱、番茄钟全屏、网盘图片/视频预览弹窗局部采用深色背景）：
- **色彩体系**：
  - 桌面底色：`--bg-body: #cfc6b5`（暖灰麻布桌面）
  - 宣纸主背景：`--paper-color: #f7f1e3`；卡片浅宣纸底色：`#fdfbf6`
  - 书脊与后台侧栏：`--spine-color: #2c2a29`（深墨炭黑）
  - 文字颜色：正文 `--text-main: #2c2c2c`、次要 `--text-muted: #5d5d5d`、提示 `--text-hint: #787268`、禁用 `--text-disabled: #ccc`
  - 点缀与印章红（朱砂）：`--accent-color: #8b3a3a`、悬停 `#a54444`、按下 `#6a1b15`、印章 `--seal: #a93226`
  - 线条与状态色：分割线 `--line-color: #dcd3b2`、在线绿 `--state-ok: #4a6b65`、进行黄 `--state-busy: #d4ac0d`、警告红 `--state-danger: #c4493c`、金边 `--gold: #bfa57d`
- **字体系统（本地切片）**：
  - 正文宋体 `--font-serif`：`'Noto Serif SC', 'Songti SC', serif`（含 300/400/600/700 四个字重，其中 `300` 字重仅英文水印与未使用类名用到，基本闲置）
  - 手写楷体 `--font-hand`：`'LXGW WenKai Screen', 'Kaiti SC', 'STKaiti', serif`（用于副标题、评论信笺、时间日期、标签、归档标题）
  - 书法标题 `--font-calli`：`'Ma Shan Zheng', cursive`（用于书脊站名、印章标题、四大象限标题、年份大字、水印背景）
  - 代码块：`ui-monospace, SFMono-Regular, ... monospace`
- **图标系统**：全部本地化引入 **Phosphor Icons**（`assets/icons/phosphor.css` + `Phosphor.woff2` 144KB + `Phosphor-Fill.woff2` 129KB）。

#### 页面布局、弹窗交互与手机端适配规则
- **公共骨架（`layouts/front.php` + `partials/front-chrome.php`）**：
  - 桌面端：最大宽度 `1200px` 的居中书本容器，左侧固定 `240px` 深色书脊导航栏（`.tex-spine`），右侧为带内阴影的宣纸主内容区（`.tex-paper`），顶部有 `3px` 朱砂渐变阅读进度条，滚动超过 `360px` 右下角浮现圆形回到顶部按钮。
  - 导航与登录入口：点击书脊或手机顶栏上的红色方印 `主` 按钮触发 `showPasswordModal()`——未登录弹出 `#password-modal`（支持按需懒加载 Cloudflare Turnstile 验证），已登录弹出快捷管理菜单 `#sy-host-menu`。
  - 公共弹窗：文章/相册加密解锁弹窗（`#encrypt-password-modal`）、全局确认/输入弹窗（`#sy-dialog-overlay`）、全屏相册灯箱（`#lightbox`）、文章图片简易灯箱（`#post-lightbox`）、网盘宽屏展卷台（`#preview-modal`），均支持点击遮罩或 `Esc` 键逐层关闭。
- **手机端自适应断点**：
  - `min-width: 1080px`：长文章页面从单栏切换为 `minmax(0, 1fr) 210px` 双栏，右侧吸附目录；小于该宽度自动折叠目录。
  - `max-width: 1024px` / `1023px`：相册列表与相册详情从 3 列降为 2 列；后台仪表盘双栏堆叠为单栏。
  - `max-width: 900px`：灯箱改为上下结构（信息区限制 `36vh`）；网盘预览侧栏改为浮层；后台工具栏自动换行。
  - `max-width: 768px`：隐藏桌面侧栏，改为顶部固定吸顶栏（`.mobile-header-fix`）+ 左侧滑出抽屉菜单；去除桌面外边距；首页最近卡片/导航卡片/待办四象限均转为单列（待办顶部显示四象限切换 Tab）；后台表格外层允许横向滚动。
  - `max-width: 640px`：相册列表与详情降至 1 列；文章列表隐藏标题与日期之间的虚线导引符（`.toc-leader`）；评论表单底部与上下篇导航堆叠为纵向卡片。
  - **已发现的手机端小瑕疵**：后台网盘编辑弹窗（`admin/drive.php:134,138,154`）、导航弹窗（`admin/nav.php:19`）用了无响应式前缀的 `grid-cols-2`，以及相册编辑照片弹窗（`admin/albums.php:203`）缩略图与输入框并排未折行，在超窄屏手机上会偏挤。

#### 静态 CSS / JS 依赖清单
每个前后台页面加载的资源链（见 `partials/head.php`、`partials/scripts.php`、`app/pages.php`）：
- **固定加载 CSS（6–7 个）**：`phosphor.css` -> `tokens.css` -> `tailwind.css` -> `shared.css` -> `front.css`（或后台 `admin.css`） -> `pages/{$page}.css`（仅部分页面有） -> `tailwind-utilities.css` -> `fonts/fonts.css`（同时带了一条 `<link rel="preload">` 和 `<link rel="stylesheet" media="print" onload="...">`）。
- **固定加载 JS（1–2 个）**：内联 `window.SY` 配置 -> `core.js`（71KB，**注意：把后台批量操作等代码也发给了普通前台访客**） -> 按需加载 `pages/{$page}.js`（前台仅 `archive.js` 5.7KB、`drive-file.js` 33KB、`todo.js` 32KB；后台有 7 个专属页面 JS）。
- **视图内联 `<script>`**：`drive.php`（分类折叠切换）和 `nav.php`（本地关键词过滤与分类锚点跳转）在视图尾部直接内嵌了 JS。

---

## 二、排查“为什么会触发连接频率限制”与文件结构问题（重点）

### 2.1 连接频率限制的真实根因排查

虚拟主机（特别是 Apache/Nginx 共享主机或带宝塔防火墙/Cloudflare 规则的环境）通常会对**单 IP 每秒 HTTP 请求数（`limit_req`）或同时并发连接数（`limit_conn`）**设限。我们对前端请求链和 PHP 执行链逐一核查，结果如下：

#### 【确认命中】导致连接数暴增的 4 个核心原因

1. **本地字体被切分成 593 个 `.woff2` 小文件（最致命，占请求总量的 70%–90%）**
   - 现状：`assets/fonts/` 文件夹总计 **594 个文件（20.47 MB）**，其中 `fonts.css`（593 KB，5,830 行）按 `unicode-range` 把“思源宋体（4个字重各101片）”、“霞鹜文楷（97片）”、“马善政（92片）”切成了 **593 个独立的 `.woff2` 文件**。
   - 后果：这种“按字符区间切片”本意是按需下载，但中文页面常用汉字分散在大量 Unicode 区间。**访客第一次打开首页或文章页，浏览器会在瞬间同时并发 60～150+ 个 `.woff2` HTTP 请求**！加上基础 CSS/JS/图片，单页冷启动连接数轻松突破 80–180 个。虚拟主机看到同一 IP 在 0.5 秒内打来上百个并发请求，立刻触发频率限制（返回 503/429/断开连接），表现为字体加载不全、图片裂开甚至整站打不开。
   - 雪上加霜：`Noto Serif SC` 的 `300` 字重（101 个切片）在全站几乎只有英文字母用到，却在 `fonts.css` 里占了近五分之一体积；且一旦字库未命中本地缓存或无长缓存头，每次换设备/清缓存都会重演。

2. **所有文章插图与附件强行经过 PHP 中转，且踩中“Session 文件锁排队”**
   - 现状：`AttachmentController::publicUrl()` 插入文章正文的每张图片地址都是 `/media/attachment/{id}`（`/?att=ID`）。访客每看一篇带 10 张图的文章，除了页面本身，还要再发起 10 次 PHP 动态请求（每次都要启动 PHP、加载 `config.php`、连接数据库、查附件表和文章表，再返回一个 `302` 跳转到 `/uploads/...` 或由 PHP 读取字节流输出——**10 张图变成 20 次 HTTP 请求 + 10 次 PHP 执行**）。
   - 更严重的隐藏锁机制（`core/App.php:40-44`）：代码原本写了 `$isAnonMedia` 想让匿名访客访问媒体时跳过会话，但判断条件是 `!empty($_COOKIE['SYSESS'])`。偏偏访客打开任意 HTML 页面时，`partials/head.php:40` 会调用 `csrf_token()`，向 `$_SESSION` 写入令牌并给浏览器种下 `SYSESS` Cookie！于是浏览器紧接着请求文章里的 `/media/attachment/{id}` 时必定携带 `SYSESS`，导致 `$isAnonMedia` 失效！**PHP 会对所有并发加载的图片逐一加锁读取 `data/sessions/sess_xxx` 文件**，把并行图片下载变成串行排队，迅速占满虚拟主机的 PHP-FPM/Apache 并发连接池。

3. **动态 Favicon 与过多的零散 CSS/JS 文件**
   - `Seo::faviconUrl()`（`head.php:19`）指向 `/favicon.svg?v=...`，它是 PHP 动态拼接 XML 输出的（`SeoController::favicon()`），浏览器首次访问会额外消耗 1 次 PHP 进程。
   - 每个页面 `<head>` 都要加载 **8 个 CSS 文件**（含 `fonts.css`）+ 底部 **1–2 个 JS 文件** + **1–2 个图标字体文件**，即便是纯文字页面，还没算正文字体切片就已经先发了 11–13 个请求。

4. **全站无 HTML 缓存 & 爬虫触发写库**
   - 每个页面访问都会完整走一遍 `App::run()` -> 数据库查询（虽然查询条数不多）。
   - `Post::addView()`（`app/models/Post.php:258-265`）通过 `$_SESSION['viewed_'.$id]` 防止重复计数，但搜索引擎爬虫或无 Cookie 客户端每次抓取文章详情都会执行一次 `UPDATE sy_posts SET views = views + 1`，在 SQLite 模式下还会引起写锁竞争。

#### 【已排除】以下常见问题经核实**不存在**
- **无前端死循环 Ajax / 轮询**：全站前台和后台都没有 `setInterval` 网络轮询（仅番茄钟倒计时和音视频播完 3 秒切歌用本地定时器）。
- **无“每打一个字发一次搜索请求”**：文章/相册/网盘搜索框均需按回车提交；常用导航搜索是纯前端本地 DOM 过滤；唯一异步搜索（待办报告）已做 `260ms` 防抖；后台编辑器分栏预览已做 `320ms` 防抖。
- **无“访问页面顺带触发自动备份”**：虽然旧规格书 `SPEC.md` 写过“访客访问时顺带检查备份”，但实际代码已改为独立入口 `/cron/backup`（`BackupController::cron()`），普通页面访问不会检查或执行备份。
- **无前台 SQL 疯狂循环查询（N+1）**：前台每个页面仅执行 **2～8 条 SQL 查询**，数据库本身压力并不大（仅有后台评论管理列表存在 `<=20` 次的目标信息 N+1 查询，以及仪表盘一次执行约 23 条统计查询）。

---

### 2.2 当前目录与文件结构诊断

#### 当前结构的 4 个主要问题
1. **没有做“Web 公开目录（`public/`）隔离”，敏感数据全裸露在网站根目录下**
   - 当前 `index.php`（入口）、`core/`（源码）、`app/`（控制器/模型/视图）、`data/`（SQLite 数据库 `blog.db`、登录会话 `sessions/`、私有隔离文件 `vault/`、日志 `logs/`）、`config.php`（数据库账号与加密主密钥 `app_key`）、`tools/`、`docs/` 全都在同一个对外根目录下。
   - **隐患极大**：这套结构完全指望 `.htaccess`（Apache）或管理员手动抄写 `nginx.conf.example`（Nginx）来拦截访问。一旦虚拟主机换了 Nginx、Apache 没开 `mod_rewrite`、或者面板配置漏了一行，`data/blog.db` 和 `config.php` 就能被外网直接下载。
2. **后台与前台资源混杂、动静未彻底分离**
   - `assets/`、`uploads/` 与 PHP 业务代码混在一起，无法直接把静态资源整体剥离给 CDN 或独立域名；`uploads/` 内依然在每次版本自愈时维护 `uploads/backup/` 和 `uploads/_private/` 两个历史遗留目录（尽管实际新文件已迁入 `data/vault/`）。
3. **公共前端包里夹带后台 JS/CSS**
   - 71KB 的 `assets/js/core.js` 和 84KB 的 `assets/css/shared.css` 同时服务前台访客和后台管理员，导致访客下载了大量后台表格批量操作、废弃抽屉等无用代码。
4. **`install.php` 与文档/工具常驻根目录**
   - `install.php`、33KB 的 `README.md`、21KB 的 `CHANGELOG.md`、`docs/`、`tools/` 常驻线上根目录，增加暴露面与维护混乱度。

#### 建议重构后的标准目录结构（动静分离方案）

```text
suiyue-blog/
├── public/                      # 【唯一对外 Web 根目录（网站绑定到此目录）】
│   ├── index.php                # 前台唯一入口
│   ├── admin.php                # 后台入口（后续也可改名隐藏或加路径限制）
│   ├── favicon.svg              # 静态化或缓存后的站点图标
│   ├── robots.txt               # 静态或按需缓存
│   ├── uploads/                 # 仅存放完全公开的图片/附件（可直接上 CDN / 对象存储）
│   └── assets/                  # 合并精简后的纯静态资源（可整体托管到 CDN）
│       ├── css/                 # 合并为 front.min.css + admin.min.css（含精简后的 Tailwind 与页面样式）
│       ├── js/                  # 拆分为 front.min.js + admin.min.js + 按需大模块（如 drive-player.js）
│       ├── fonts/               # 整包字体或按高频字重合并（从 593 个切片降为 2～6 个文件，或改系统字体）
│       └── icons/               # Phosphor 图标精简包
├── app/                         # 【Web 不可直接访问】控制器、模型、视图模板
├── core/                        # 【Web 不可直接访问】核心引擎、存储驱动、工具类
├── config/                      # 【Web 不可直接访问】config.php（密钥与数据库配置）
├── storage/                     # 【Web 不可直接访问】替代原 data/
│   ├── blog.db                  # SQLite 数据库及 WAL 文件
│   ├── vault/                   # 加密文章/私密相册/网盘私有文件/本地备份包
│   ├── cache/                   # 页面静态缓存 / RSS / Sitemap 缓存
│   ├── sessions/                # 会话文件
│   └── logs/                    # 错误与运行日志
├── tools/                       # 【仅服务器本地 CLI 使用】安装初始化、密码重置、前端构建脚本
└── docs/                        # 文档与示例（不随线上包部署）
```

> **注意**：如果在**传统虚拟主机**上无法自定义绑定 `public/` 子目录为站点根目录，可以通过“保留根目录精简入口 + 强力禁止敏感目录访问 + 静态资源迁移至独立 CDN/对象存储”来达成等价的动静分离效果；一旦迁移到 **VPS**，强烈建议直接将 Nginx `root` 指向 `public/`，从物理层面杜绝源码与数据库泄露。

---

## 三、现有数据库与 SQL 模式分析

### 3.1 完整数据表盘点（共 15 张表，默认表前缀 `sy_`，定义于 `core/Schema.php` v8）

当前数据库并未在 SQL 层面声明 `FOREIGN KEY` 外键约束（尽管 SQLite 连接时打开了 `PRAGMA foreign_keys = ON`），表间关联完全由 PHP 业务代码和事务（`DB::tx()`）维护，未分类内容以 `0` 表示。

| 表名 | 核心字段 | 关键索引 / 唯一键 | 关联关系与用途 |
|---|---|---|---|
| `users` | `id`, `username`, `password_hash`, `remember_token`, `last_login_at` | 唯一：`username` | 单用户管理员账号与记住登录令牌（SHA256 存库） |
| `settings` | `id`, `name`, `value` | 唯一：`name` | 全站设置键值表（每次请求加载一次到内存静态缓存） |
| `categories` | `id`, `type`(post/album/drive/nav), `name`, `slug`, `path`, `sort`, `visibility`, `parent_id` | 索引：`(type, sort)`；唯一：`(type, slug)` | 四大模块共用分类表（`parent_id` 实际未使用） |
| `posts` | `id`, `category_id`, `title`, `slug`, `content`, `content_html`, `editor`, `excerpt`, `tags`, `cover`, `status`, `visibility`, `password_hash`, `is_pinned`, `weather`, `mood`, `views`, `comment_count`, `published_at` | 索引：`(status, visibility, published_at)`、`(category_id)`、`(is_pinned)` | 博客文章主表（同时存 Markdown 原文和渲染后的 HTML，前台直出 HTML） |
| `attachments` | `id`, `owner_type`, `owner_id`, `storage_id`, `path`, `name`, `size`, `mime` | 索引：`(owner_type, owner_id)` | 文章内嵌图片与附件记录（`owner_id -> posts.id`） |
| `albums` | `id`, `category_id`, `title`, `slug`, `subdir`, `album_date`, `location`, `description`, `cover_photo_id`, `cover_url`, `visibility`, `password_hash`, `sort`, `photo_count`, `comment_count` | 索引：`(category_id)`、`(visibility, album_date)`；唯一：`slug` | 相册主表，关联 `categories` 和封面 `photos.id` |
| `photos` | `id`, `album_id`, `storage_id`, `path`, `path_hash`, `thumb_path`, `title`, `description`, `exif`, `width`, `height`, `size`, `sort`, `is_hidden`, `taken_at` | 索引：`(album_id, sort)`、`(album_id, is_hidden)`、`(storage_id, path_hash)` | 相册照片表（`album_id -> albums.id`），存宽高与 JSON 格式 EXIF |
| `drive_files` | `id`, `category_id`, `storage_id`, `path`, `path_hash`, `name`, `size`, `mime`, `file_type`, `collection`, `description`, `visibility`, `password_hash`, `downloads`, `share_token`, `sort`, `is_hidden`, `comment_count` | 索引：`(category_id, sort)`、`(visibility)`、`(category_id, collection)`、`(category_id, is_hidden)`、`(storage_id, path_hash)` | 网盘文件表（按 `collection` 聚合成选集） |
| `comments` | `id`, `target_type`(post/album/drive/guestbook), `target_id`, `parent_id`, `author`, `email`, `url`, `content`, `ip`, `ua`, `status`, `is_read`, `is_admin`, `is_private` | 索引：`(target_type, target_id, status)`、`(parent_id)`、`(is_read)`、`(ip, created_at)` | 多态评论与留言板共表（`parent_id` 实现二级回复；`is_private` 悄悄话） |
| `nav_sites` | `id`, `category_id`, `title`, `url`, `icon`, `favicon`, `description`, `sort`, `visibility` | 索引：`(category_id, sort)` | 常用导航站点表（`favicon` 存 Base64 图标） |
| `todos` | `id`, `quadrant`(1–4), `text`, `note`, `is_long_term`, `due_date`, `done`, `done_at`, `deleted_at`, `sort` | 索引：`(quadrant, sort)`、`(deleted_at)` | 四象限待办与软删除回收站 |
| `storages` | `id`, `name`, `type`(local/openlist/s3), `config`, `root`, `status`, `remark` | 主键 | 多存储实例配置（`config` 用 `app_key` AES-256-GCM 加密） |
| `storage_bindings` | `id`, `business`(post/album/drive/backup), `storage_id`, `root` | 唯一：`business` | 4 大业务默认存储绑定关系 |
| `backups` | `id`, `file`, `size`, `storage_id`, `path`, `type`, `status`, `message`, `created_at` | 索引：`(created_at)` | 备份执行记录表 |
| `login_attempts` | `id`, `ip`, `created_at` | 索引：`(ip, created_at)` | 后台登录与加密内容解锁的限流计数表 |

---

### 3.2 网站平时读写模式与数据库性能特征

- **典型的“极度读多写少”模式**：
  - 99% 的访客流量集中在读操作（首页、文章、归档、相册、网盘、导航、留言浏览），且会话存文件（`data/sessions/`）而不写库。
  - **正常浏览几乎不写库，仅两处例外**：① 访客打开文章详情时若当前会话未读过，会执行一次 `UPDATE sy_posts SET views = views + 1`（爬虫无 Cookie 每次必写）；② 下载网盘非预览文件时累计 `downloads`。
  - 其余写入仅发生在访客提交评论（极低频）以及博主登录后台发文、传图、管待办时。
- **需要留意的 SQL 扩展性隐患**：
  - 前台文章列表（`Post::paginateFront`）、相册列表（`Album::paginateFront`）、网盘列表（`DriveFile::paginateFront`）、归档和留言板目前采取的是 **“从数据库一次性查出所有符合条件的记录，再到 PHP 内存里切片分页”** 的做法。当文章达到几百篇、文件几千个时，内存和传输开销会逐渐变大，后期需改为数据库原生 `LIMIT/OFFSET` 或年份索引查询。
  - 后台评论管理（`CommentController::admin`）存在 N+1 循环查询（每页 20 条评论会额外发 20 次查询去取文章/相册标题）。

---

### 3.3 核心评估：改用 SQLite vs 保留轻量 MySQL + 页面静态缓存

经过对 `core/DB.php`、`core/Schema.php`、`core/db/SqliteDialect.php`、`core/db/MysqlDialect.php` 和 `core/Backup.php` 的深度核对，结论非常明确：

#### 方案 A：直接使用 / 迁移到单文件数据库（SQLite）
- **可行性：极高；改造难度：几乎为 0（开箱即用）**
  - 代码底层**早就把 SQLite 当作默认第一选择**（`config.sample.php` 默认就是 `sqlite -> data/blog.db`），全站所有 SQL 均兼容双方言。
  - 已经自带并发读优化：`SqliteDialect` 连接时自动开启 `PRAGMA journal_mode = WAL`（允许读写并行）和 `PRAGMA busy_timeout = 5000`（遇到写锁自动等待 5 秒不报错）。
  - 已有现成无损搬家工具：如果当前线上的博客跑在 MySQL 上，只需在后台“系统设置 -> 备份还原”勾选配置一起导出 `.json.gz`，在新环境或修改 `config.php` 为 `sqlite` 后直接还原即可完成 **MySQL -> SQLite 无损迁移**。
- **适用条件与注意事项**：
  1. **强烈适合 1GB 内存 VPS**：省掉 MySQL 进程常驻内存（通常省出 250MB–400MB 宝贵内存），几百上千篇文章的个人博客用 SQLite 读写速度往往比 TCP 连接 MySQL 更快，且备份只需打包一个文件。
  2. **虚拟主机需避坑网络盘（NFS）**：如果当前虚拟主机底层用的是共享网络存储（NFS），SQLite 的 WAL 模式会因为文件锁不兼容报错，必须改回 `DELETE` 模式或继续用 MySQL。
  3. **建议顺手优化阅读量写库**：防止爬虫高频并发抓文章导致 SQLite 写锁排队（改为仅前端 JS 异步上报有效阅读，或按固定周期/异步队列落库）。

#### 方案 B：保留轻量 MySQL + 全站 HTML 页面静态缓存
- **可行性：中等；改造难度：中高（需要改动模板与防伪造机制）**
  - 为什么不能直接套一层简单的“把渲染好的 HTML 存成静态文件”？因为目前代码在**每一个生成的 HTML 页面里都直接写死了因人而异的动态内容**：
    1. `head.php` 和 `scripts.php` 在每个页面内嵌了当前访客专属的 CSRF 防伪造令牌（`$_SESSION['_csrf']`）；
    2. 评论区内嵌了当前访客的昵称/邮箱记忆、防垃圾时间戳签名与算术验证码；
    3. 页面会根据是否已登录管理员（`body.is-admin`、快捷编辑按钮）、是否解锁过加密文章/相册、是否是悄悄话本人来输出不同 HTML；
    4. 首页农历日期和建站天数每天变化，归档高亮“今天”。
  - **如果要做全站静态 HTML 缓存，必须做三步重构**：① 把 CSRF 令牌、验证码、登录态判断和阅读量计数全部抽离成**前端页面加载后按需异步请求的轻量接口**，让 HTML 主体完全“千人一面”；② 建立缓存失效机制（发布/改文/评论审核/改设置时自动清除对应缓存）；③ 仅对未登录访客、公开内容、非搜索页开启静态缓存。
  - **务实建议**：由于这个博客本身每个页面只执行 2–8 条轻量 SQL，**真正的瓶颈根本不在数据库，而在“593 个字体请求 + PHP 代理图片 + 零散静态文件”**。因此 **“SQLite（或保留 MySQL）+ 解决字体/图片直链/静态资源缓存”** 的性价比远远高于硬上整页 HTML 静态化；如果迁移到 VPS 后还想扛超高并发，再借助 Nginx 的 `fastcgi_cache`（仅对无 Cookie 匿名访客缓存几分钟）即可，无需重写 PHP 缓存系统。

---

## 四、安全隐患与代码冗余清单

### 4.1 安全隐患清单（按严重程度分级）

#### 【高危】必须优先修复（3 项）
1. **上传文件后缀结尾加点或空格可绕过禁止名单（`Upload` + `Backup`）**
   - **位置**：`core/Upload.php:49-77`、`core/storage/StoragePath.php:55`、`core/Backup.php:420-435`。
   - **问题原理**：上传检测函数 `Upload::check()` 和 `Upload::checkWebSafe()` 在检查扩展名时，直接读取了原始文件名；而随后存储路径净化函数 `StoragePath::filename()` 会把文件名末尾的点和空格去掉（`trim($name, " .\t")`）。如果恶意用户上传 `evil.php.` 或 `evil.svg `，检测时后缀不是 `php`/`svg` 顺利放行，保存时点/空格被去掉，又还原成了 `.php` 或 `.svg`！虽然本机存储的 `LocalDriver` 会把高危文件丢进隔离目录，但如果后端绑定了 **S3 / R2 / OpenList 等远程存储**，这个恶意文件会被直接用原名传上去，可能造成同源 XSS 甚至脚本风险。另外备份压缩包还原检查（`Backup::parseUploadZipEntry`）同样未去除末尾点空格，且遗漏了对 `.user.ini`、`.htpasswd`、`web.config` 的拦截。
2. **反代/CDN 环境下可通过伪造请求头无限暴力破解密码（`Request::ip`）**
   - **位置**：`core/Request.php:19-60, 106-173`、`core/Auth.php:90-111`、`core/Access.php:22-46`。
   - **问题原理**：当网站运行在本地 Nginx 反向代理（`127.0.0.1`）后时，`Request::ip()` 会自动判定处于可信内网代理后，并按顺序信任 `CF-Connecting-IP`、`True-Client-IP`、`X-Real-IP` 等请求头。由于普通 Nginx 配置默认不会清除访客自己伪造的 `CF-Connecting-IP`，攻击者每次请求只需换一个假的 `CF-Connecting-IP`，就能**完全绕过后台登录 5 次锁定 15 分钟、加密文章/相册 10 次锁定、以及留言板 IP 频控**！此外后台配置允许把 `trusted_proxies` 设为 `*` 也是不安全的。
3. **远程请求客户端存在 SSRF 与 DNS 重绑定缺口（`core/storage/Http.php`）**
   - **位置**：`core/storage/Http.php:108-132, 156-186, 251-579`。
   - **问题原理**：① 同域名跳转时（`resolveRedirectTarget`）跳过了公网 IP 校验和 IP 绑定（`CURLOPT_RESOLVE`），存在 DNS 重绑定绕过风险；② `fetchLimited`、`fetchHead`、`downloadToFile`、`passthru` 第 0 跳未统一强制走 `assertPublicUrl()`；③ 未拦截含 `user:pass@` 或反斜杠 `\` 的畸形 URL。

#### 【中危】建议在重构期修复（4 项）
4. **后台修改密码后，其他已登录设备不会强制下线（`SettingsController::password:332-334`）**：改密码仅清除了“记住登录”令牌和当前会话，其他浏览器里还有效的 `SYSESS` 会话仍可继续操作后台直到过期（对比 `tools/reset-password.php` 则正确删除了全部会话文件）。
5. **缺少 PHP `DOM` 扩展时富文本退回正则过滤存在 XSS 风险（`Sanitizer::fallback:124-129`）**：若服务器未装 `ext-dom`/`ext-xml`，`Sanitizer` 会退回到正则去属性（`preg_replace('#<(\w+)\s[^>]*>#', ...)`），类似 `<p/onclick=...>` 用斜杠代替空格即可绕过；且安装向导 `Installer::checks()` 未强制检测 `dom` 扩展。
6. **评论通知邮件存在 Host 头注入风险（`core/Mailer.php:385-388`）**：`Mailer::siteBase()` 直接拼接未过滤的 `$_SERVER['HTTP_HOST']` 生成邮件里的文章/后台链接，攻击者伪造 `Host` 头可让管理员或访客收到指向钓鱼域名的链接（而 `Seo::origin()` 已做过过滤，Mailer 忘了复用）。
7. **本机存储禁止系统目录规则未忽略大小写（`core/storage/LocalDriver.php:17-20`）**：正则 `#^/(core|app|data|assets|tools)(/|$)#` 漏了 `i` 修饰符，在 Windows/macOS 等大小写不敏感系统上输入 `/Data/` 或 `/Core/` 可绕过拦截。

#### 【低危 / 加固项】（5 项）
8. **`Url::probe()`（`core/Url.php:357-358`）关闭了 HTTPS 证书校验**（`CURLOPT_SSL_VERIFYPEER => false`）。
9. **加密文章/相册的错误计数桶按“类型”而非“具体文章ID”隔离**（`Access::attemptKey`），且后台允许设置最低 4 位弱口令。
10. **`AntiSpam::key()`（`core/AntiSpam.php:103`）在缺失 `app_key` 时会回退到硬编码默认值 `'suiyue'`**。
11. **定时备份密钥通过 URL 参数传入（`/cron/backup?key=...`）**：易残留在服务器访问日志与浏览器历史中，且 `&force=1` 无冷却限流，异常时直接向调用方打印内部报错文本。
12. **后台存储浏览导入功能未隐藏 `_private/` 与 `/backup/`**（`StorageController::browse`）：管理员操作失误可能把备份包导入成公开网盘文件。

#### 【值得肯定的安全亮点（已核验无问题）】
- **无 SQL 注入风险**：全库检查所有 SQL 语句，均使用 `?` 参数绑定或严格的整型转换/`Api::in()` 过滤。
- **后台权限与 CSRF 完备**：所有后台页面均校验 `Auth::requireAdmin()`，所有后台写接口均校验 `Api::admin()`（登录态 + CSRF Token），前台评论/解锁/登录接口均校验 CSRF。
- **输出转义与附件沙箱到位**：模板普遍使用 `e()` 转义；高危附件（SVG/HTML 等）输出时强制加上了 `attachment` 下载头、`nosniff` 和 `Content-Security-Policy: default-src 'none'; sandbox` 沙箱隔离。
- **密钥加密可靠**：`Secret.php` 使用标准 AES-256-GCM 加密存储 AI 与 S3/SMTP 密钥。

---

### 4.2 代码冗余与可合并精简清单

#### PHP 重复代码（10 处）
1. **PHP 配置字节解析**：`Upload::maxBytes()` 与 `Image::parseIniBytes()` 重复实现 `G/M/K` 单位换算，可合为一个工具函数。
2. **递归扫目录逻辑**：`LocalDriver::listRecursive()` 与 `OpenListDriver::listRecursive()` 代码几乎逐行一致，可上提至 `Storage` 基类或公共方法。
3. **HTTP 重定向处理模板**：`core/storage/Http.php` 中的 4 个方法（`fetchLimited`、`fetchHead`、`downloadToFile`、`passthru`）重复写了 4 遍完全相同的 3xx 重定向循环与 Header 解析逻辑。
4. **4 个控制器的分类删除事务**：`AdminAlbumController`、`AdminDriveController`、`AdminPostController`、`NavController` 的 `catDelete()` 逻辑完全雷同，可合并为 `Category::deleteBatch()`。
5. **图片转 WebP 与去 GPS 隐私管道**：`AdminAlbumController::upload()` 与 `AttachmentController::upload()` 重复编写临时文件管理、转 WebP 与清理逻辑。
6. **隐藏状态切换与物理文件回收循环**：`AdminAlbumController` 与 `AdminDriveController` 重复编写 `toggleHidden` 和 `Storage::deleteIfUnused` 清理循环。
7. **邮件工具与 SEO 工具重复**：`Mailer.php` 重复了 `Seo.php` 的 `origin()`（且漏了安全过滤）和 `sealChar()`，并重复了全局 `e()` 转义函数。
8. **直链拼接方法重叠**：`Storage::publicRemoteUrl()` 与 `Storage::publicDirectUrl()` 功能重叠。
9. **加密解锁逻辑分裂**：`PostController::unlock()` / `Post::unlocked()` 与 `core/Access.php` 各自写了一套几乎一样的会话存储与 10 次锁定逻辑。
10. **歌词匹配逻辑重复**：`DriveFile.php` 内部把文件名词干提取和 `.lrc` 判断写了两次。

#### JavaScript 重复代码（5 类）
1. **HTML 转义函数重复**：`drive-file.js` 自己定义了 `escapeHtml()`，而 `core.js` 已有全局 `escHtml()`。
2. **存储文件浏览器代码大段复制**：`admin/albums.js`（约 270 行）和 `admin/drive.js`（约 280 行）几乎原样复制了面包屑导航、自然排序、时间/大小排序、目录切换和全选逻辑，完全可以抽成一个公共组件；`settings.js` 与 `albums.js` 还各自实现了一套弹窗目录浏览器。
3. **Markdown 工具栏操作重复**：`admin/post-edit.js` 和 `admin/drive.js` 各写了一套加粗/斜体/标题循环/行前缀插入代码。
4. **文件导出下载逻辑重复**：`front/todo.js` 和 `admin/settings.js` 各写了一套 `fetch` 下载二进制流 + 解析 `Content-Disposition` 文件名逻辑。
5. **后台表单收集与弹窗基础方法**：`closeModal` 在 6 个后台 JS 里重复定义了 6 次；全选复选框、`human()` 文件大小格式化、XHR 上传封装也分散在 4–5 个文件里。

---

## 五、给非技术人员的总结与分步优化建议

用一句话概括现状：**这个博客的“底子”（功能完整度、视觉风格、防注入安全性）其实不差，但之前 AI 写的时候为了省事，把 593 个字体切片、后台脚本、源码和数据库全堆在一起，又让文章图片全走 PHP 转一手，才把虚拟主机挤爆。**

建议按以下 **4 个阶段** 稳妥推进改造（每一步都能独立上线验证，不必推倒重来）：

---

### 阶段一：安全与防限流紧急修复（止血阶段，不动整体架构）
> **目标**：立刻解决虚拟主机“连接频率限制”报错，并堵住高危安全漏洞。  
> **预计工作量**：1～2 天 | **改动风险**：极低（易回滚）

1. **解决字体请求风暴（最见效！）**：
   - **方案 A（零成本极速版）**：在 `partials/head.php` 里暂时关闭 `fonts.css` 的本地 593 个切片加载（或改回只用系统自带字体 `Songti SC / Kaiti SC`，或把“霞鹜文楷 / 思源宋体”换成 CDN 加载 / 只保留 1–2 个精简单文件 woff2 仅用于标题印章）。**仅这一项就能把单页并发请求数从上百个直接降到 15 个以内！**
2. **停止文章公开图片走 PHP 代理 + 解开 Session 文件锁**：
   - 让公开文章的本地图片/附件和 S3 图片直接输出静态地址（`/uploads/...` 或对象存储公开域名），不再经过 `/media/attachment/{id}`；仅对“私密/加密文章”走 PHP 鉴权。
   - 把 `/favicon.svg` 改成生成后存成静态文件（或直接由 Web 服务器返回），不再每次靠 PHP 现拼。
   - 若仍需 PHP 输出某些公开媒体，确保 `App::run()` 在检测到 `/media/` 请求时先不启动带写锁的 PHP Session（或先读后立即 `session_write_close()`）。
3. **打上 3 个高危安全补丁**：
   - 修复 `Upload.php` / `Backup.php` 文件名先 `trim` 尾部点/空格再校验黑名单。
   - 修复 `Request::ip()` 不盲信客户端伪造的 `CF-Connecting-IP`（仅在明确开启 Cloudflare/某 CDN 开关时才读取对应头）。
   - 修复 `Http.php` 的同域跳转校验与 URL 畸形字符拦截，并顺手修好改密码强制踢出全部会话、邮件 Host 头过滤、后台 `showToast(..., 'err')` 报错闪退的小 Bug。

---

### 阶段二：清理死代码与整理文件结构（瘦身阶段，实现动静分离）
> **目标**：把代码体积与冗余砍掉 30%～40%，划清“对外静态文件”和“核心隐私源码”的界限。  
> **预计工作量**：2～3 天 | **改动风险**：低（需在测试环境走一遍前后台所有页面）

1. **大扫除（删减死代码）**：
   - 清理 `AdminController::page`、`FrontController::todo/page`、`Category::names`、`Request::post`、`asset()`、`initMobileDrawer()` 等废弃函数，以及未使用的 CSS 类与 `core.js` 里无用的全局工具。
   - 移除 `uploads/backup` 与 `uploads/_private` 残留创建逻辑，确认隐私文件全部收口在隔离目录。
2. **前后台资源拆分与合并**：
   - 把 `core.js` 拆成“前台精简版”与“后台管理版”，把后台的文件浏览器、Markdown 编辑器工具栏、导入导出下载、分类删除事务、HTTP 请求逻辑抽成公共模块，消除复制粘贴代码。
   - 把零散的 7–8 个 CSS 文件按前后台合并打包为 `front.css` 和 `admin.css`（+ 少数超大页面的按需独立样式如网盘预览器 `drive-file`）。
3. **重组目录结构**：
   - 建立 `public/` 目录作为对外网站根目录，把 `core/`、`app/`、`config/`、`storage/`（原 `data/`）、`tools/` 全部移到 Web 根目录之外（若虚拟主机暂时不支持改根目录，则保留严格的隔离规则，待阶段四迁移 VPS 时一步到位切换）。

---

### 阶段三：加缓存与静态化，彻底压低服务器压力
> **目标**：让 95% 以上的访客浏览不再惊动 PHP 和数据库，彻底告别服务器过载与 SQLite 写锁冲突。  
> **预计工作量**：2～4 天 | **改动风险**：中（涉及登录态与阅读计数交互改动）

1. **静态资源强制浏览器长缓存**：为 `assets/` 和公开 `uploads/` 配置长缓存与文件指纹（如 `?v=hash`），访客第二次访问静态文件请求数为 0。
2. **解耦文章阅读量写库与爬虫降噪**：
   - 把文章浏览量 `+1` 从 `GET` 页面渲染中剥离出来，改为浏览器打开文章后异步发一个轻量上报请求（自动过滤常见爬虫且同会话防刷），让文章详情页变为**100% 纯读请求**。
3. **务实选择静态化方案（二选一）**：
   - **推荐（轻量稳妥）**：不在 PHP 里手写复杂的整页静态 HTML 生成器，而是利用阶段四的 **Nginx `fastcgi_cache` + Cloudflare 页面规则**，对**未携带登录态 Cookie 的匿名访客**自动缓存文章/列表页 5～10 分钟；同时把登录态 CSRF 令牌改为点击评论框或提交前轻量接口拉取，保证缓存命中率极高、改造成本最低。
   - **备选（极致静态）**：若未来流量很大且坚持零 PHP 开销，再改造 `head.php`/`comments.php`，剥离内嵌的 CSRF 和验证码，在文章发布/评论更新时生成纯静态 HTML 缓存文件。
4. **优化大数据量分页**：把列表页目前“全表拉进 PHP 切片”改成数据库分页查询（`LIMIT/OFFSET`），防止以后文章和文件多了内存暴涨。

---

### 阶段四：迁移到 1GB 内存低配 VPS + CDN（终极稳态架构）
> **目标**：摆脱虚拟主机的各种莫名限制，以极低月成本实现毫秒级打开、高抗压、易备份。  
> **预计工作量**：1～2 天 | **改动风险**：低（前提是先用内置备份包做演练）

1. **数据库选择：直接启用内置 SQLite（最适合 1GB 内存 VPS）**
   - 如果目前线上跑的是 MySQL，利用后台“系统设置 -> 备份还原”导出完整 `.json.gz`（勾选含存储配置），迁到新 VPS 后在 `config.php` 切为 SQLite 模式再导入恢复。
   - 1GB 内存的 VPS 装上 Nginx + PHP 8.2/8.3（开启 OPcache）+ SQLite（自带 WAL），平时整机内存占用可能只有 **200MB～300MB**，彻底告别 MySQL 内存吃紧或崩溃。
2. **静态资源 + 图片上 CDN / 对象存储（利用项目现有 S3 驱动）**
   - 项目本身已经写好了极完善的 `S3Driver`（支持 Cloudflare R2 / 阿里云 OSS / 腾讯云 COS），建议把相册照片、网盘大文件和 `uploads/` 公开附件直接绑定到 R2/OSS 并配好自定义公开域名（`public_url`），让浏览器直接从 CDN 拉图，VPS 几乎不花任何下行带宽。
   - 前台全站套一层 **Cloudflare（免费版即可）**，配合清晰的静态缓存规则（缓存 `/assets/` 和 `/uploads/`），把虚拟主机时期的“并发连接限制”彻底变为历史。
3. **备份自动化与安全加固**：
   - 在 VPS 上用系统 `crontab` 定时调用 `Backup::run()` 或直接上传备份到 R2，不要再把密钥明文暴露在外部公开网址里；Nginx 配置里将网站根目录直接指向 `public/`，彻底物理隔离核心代码与 `blog.db`。
