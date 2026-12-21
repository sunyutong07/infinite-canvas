无限画布 Windows 桌面版

安装：运行 release/InfiniteCanvas-Setup-1.0.0.exe。
源码：src/index.html（画布界面）、src/main.cjs（桌面入口与网络请求）、src/preload.cjs（安全桥接）。
开发：安装 Node.js，在本目录运行 npm install，再运行 npm start。
打包：npm run dist。
渠道支持 OpenAI 兼容模型列表接口；生成地址可在渠道设置中自定义。
安装包未使用代码签名证书。

GitHub 自动更新
发布仓库：https://github.com/sunyutong07/infinite-canvas
首次安装须使用 1.1.0 或更新版本的自动更新安装包。
桌面版启动时检查 GitHub Releases，用户确认后下载并重启安装。
项目数据保存在原有应用数据目录；保持 appId 和应用名称不变。

发布新版本：
1. 修改网页源码 web/无限画布.html（本地工作区也可修改上级无限画布.html）。
2. 更新 package.json 的 version，运行 npm run sync。
3. 提交源码，推送与版本一致的标签，如 v1.1.1。
4. GitHub Actions 自动打包并发布 Release，包括安装包、latest.yml、blockmap。
本地打包：npm run dist:update。更新文件位于 release/。
未签名安装包可能触发 Windows SmartScreen 提示。
