# 拾光放映室

基于 Astro、Tailwind CSS 和 Three.js 的静态影片目录。点击影片后加载 [B 站官方站外播放器](https://player.bilibili.com/)，关闭时销毁播放器。本站不下载、不托管视频。

## 开始使用

推荐使用 Node.js 24.11.0 和 npm。已安装 nvm 时，可在项目根目录执行 `nvm install`，自动读取 `.nvmrc`。

```sh
npm ci
npm run dev
```

打开终端输出的本地地址。在首页用左右方向键或触屏横扫切换推荐。按 / 搜索，按 Esc 关闭弹窗。点击影片进入放映厅，播放器内可切换全屏。先试试「短片」里的《春》。

## 添加自己的影片

**只在当前设备使用**　点击右上角「添加影片」，填写链接、片名和类型。海报可留空。进入这部影片的放映厅，点垃圾桶图标即可移除。自建片单、收藏和最近打开的 100 部影片保存在当前浏览器的 localStorage 中，按站点来源隔离。历史仅记录打开过的影片，不记录播放进度。

**为所有访客更新电影库**　将影片对象加入 [src/data/movies.json](src/data/movies.json) 数组。以下是最小示例。

```json
{
  "id": "big-buck-bunny",
  "title": "大雄兔",
  "genres": ["短片", "动画"],
  "url": "https://www.bilibili.com/video/BV15z4y1U7HS"
}
```

- `id` 使用唯一、稳定的英文短名，不以 `local-` 开头。新增类型会自动出现在筛选栏。
- 支持 BV 号、av 号、普通视频完整链接（保留 p 和 cid）、ep 分集号、番剧或电影的 /bangumi/play/ep… 地址，以及官方 player.html 地址。b23.tv 分享短链请先在浏览器展开。ss 合集或 md 介绍页请先选定一集，复制 ep 播放链接。
- 可选 `poster` 海报按 3:4 展示，建议 480 × 640。把文件放入 public/images/ 后，填写如 `/images/bunny.webp` 的地址。也可以填写允许外链的 HTTPS 图片地址。
- 填写 `backdrop` 宽屏剧照后会加入首页精选。数字 `priority` 越大越靠前，默认为 0。可选 `description` 简介和 `english` 英文片名。
- 其他可选字段有 `year`、`minutes`、`rating`（数字），以及 `director`、`access`、`trailer`（字符串）。预告地址与正片使用相同规则。
- 页面没有后台写入服务。修改共享片库后，重新构建并替换线上静态文件。

## 腾讯云 EdgeOne 部署

在 EdgeOne 中关联本仓库的 `main` 分支，项目根目录选仓库根目录。根目录的 [edgeone.json](edgeone.json) 将构建环境固定到 Node.js 24.11.0，执行 `npm ci` 和 `npm run build`，发布 `dist` 中的静态文件。当前 Astro 版本要求 Node.js 至少为 22.23.4，使用 22.21.1 会在构建前退出。

如需调整构建版本，请同步更新 `.nvmrc` 与 `edgeone.json`。参见 [EdgeOne 构建指南](https://pages.edgeone.ai/document/build-guide) 和 [配置文件说明](https://pages.edgeone.ai/document/edgeone-json)。

## 构建和验证

```sh
npm test
npm run check
npm run build
npm run test:browser
```

最后一项需要安装 Google Chrome，临时启动本地服务测试构建产物，用空白响应替代第三方播放器。浏览器回归用例针对示例片单编写，更换示例时请同步调整预期值。

将 **dist 目录内的文件** 发布到 HTTPS 静态站点根目录。若托管平台配置了内容安全策略，需允许 iframe 来源 https://player.bilibili.com 。播放器通过网络加载，请勿直接双击 index.html 测试。浏览器不支持 WebGL 时仍能选片和播放。开启系统「减少动态效果」后会关闭光尘动效。

## 片源与素材

示例片单的正片、预告和短片均指向哔哩哔哩，评分及会员标识是录入时的快照。能否播放完整内容、清晰度及会员、付费、地区限制均以 B 站为准。外链受限时可点击「在 B 站观看」。图片出处记录在 [src/data/credits.json](src/data/credits.json)。公开发布前请核实图片和视频的使用授权，按需更换为自有素材。

## 电影解说

导航中的「电影解说」对应 `/#commentary`，独立于电影库。共享片单在 [src/data/commentaries.json](src/data/commentaries.json)。向数组追加条目时，保留唯一的 `id`、`title`、`genres` 和 B 站 `url`。可选字段包括影片年份 `year`、解说时长 `seconds`、一句话简介 `description` 和 16:9 截帧封面 `poster`。本批封面提取自本地解说成片，存放在 `public/images/commentary/`。播放器按 9:16 展示，部署包不含原始 MP4。

也可以在「添加影片」里选择「电影解说」直接粘贴 BV 号试播。网页内新增的解说只保存在本机，公开更新仍需修改共享片单并重新构建。
