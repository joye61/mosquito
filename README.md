# 蚊子滚开

《蚊子滚开》是一款方块风俯视角生存游戏：8 个关卡、15 把武器、10 种可持续叠层的永久增益，包含完整闯关与蚊王挑战。

| 工程 | 使用场景 | 默认开发端口 | 说明 |
|---|---|---|---|
| [prototype](prototype/README.md) | 电脑浏览器，键盘与鼠标 | 5173 | 桌面 HUD、战斗核心、绘制与音频源码 |
| [prototype-mobile](prototype-mobile/README.md) | 手机浏览器，双手触控 | 5174 | 独立手机页面、触控输入、暂停详情面板 |

两个工程各有自己的 Vite 配置和构建产物，玩法与数值直接共用 `prototype/js/` 中的源码。手机版针对手机重新安排 UI；两端不会在一个页面里切换布局。本地战绩各自保存，不跨端同步。

运行手机版：

```powershell
cd prototype-mobile
npm install
npm run dev
```

电脑打开 `http://127.0.0.1:5174/`；手机与电脑连接同一局域网后，打开 `http://电脑的局域网IP:5174/`。开发服务器会监听 `0.0.0.0`。如手机无法连接，请检查网络连通性和系统对该端口的访问许可。

运行电脑版时进入 `prototype`，同样执行 `npm install` 与 `npm run dev`。要求 Node.js `^20.19.0 || >=22.12.0`。两个工程均提供 `npm test`、`npm run check`、`npm run build` 与 `npm run smoke`；冒烟检查需要先启动相应预览服务器，详见各工程 README。

设计与规则的唯一完整说明见 [游戏设计文档](GDD_蚊子滚开.md)。游戏视觉由代码生成，音频来源与许可位于 `prototype/assets/audio/CREDITS.txt`。开发或构建手机版需要保留同级 `prototype` 源码；手机版构建完成的 `dist/` 可以独立部署。
