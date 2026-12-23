# 参与贡献 / Contributing

感谢你愿意改进「解剖复习室」。提交 Issue 或 Pull Request 即表示你同意以项目的 [MIT License](LICENSE) 许可你的原创贡献，并同意遵守下面的第三方素材与医学内容边界。

## 开发环境

- Node.js 22 或更高版本（当前在 Node v26 验证），npm。
- 端到端测试使用本机 Google Chrome；默认路径为 `C:/Program Files/Google/Chrome/Application/chrome.exe`，可用环境变量 `CHROME_PATH` 指定。Linux/macOS 请按本机路径设置。
- Windows、macOS、Linux 均可运行 Vite 开发服务器；`启动解剖复习室.bat` 仅是 Windows 的便利脚本。

```bash
git clone https://github.com/AknyL/anatomy-review-lab.git
cd anatomy-review-lab
npm ci
npm run dev          # http://127.0.0.1:4316/
```

克隆会得到约 70 MB 的两套模型分块（`public/models/`），不需要另行下载数据。若只是使用应用，直接访问 https://aknyl.github.io/anatomy-review-lab/ 即可。

## 提交前检查

```bash
npm run check        # TypeScript 严格检查
npm run validate:data
npm run build
# 先在一个终端运行 npm run start（http://127.0.0.1:4316/），再在另一个终端：
npm run test:e2e     # 423 项真实 Chrome 断言；耗时较长
```

- 端到端测试默认连接 `http://127.0.0.1:4316/`，也可用 `APP_URL` 指向其他已启动的地址或公网地址；`CHROME_PATH` 可指定 Chrome 可执行文件。测试会写入 `shots/e2e/`，该目录不进入 Git。
- 修改数据、中文名、骨学卡、题目或网课解析时请运行 `validate:data`，并在 PR 中说明改动依据。
- 修改布局、交互或三维投影时请说明测试的视口（桌面、平板竖/横屏、手机）并附上截图。
- 不要提交 `node_modules/`、`dist/`、`shots/`、日志、个人路径或任何访问令牌。
- 不需要为了普通代码改动运行 `npm run build:zh`；已生成的中文名称表已包含在 `src/data/`。该脚本是历史名词表维护工具，详见 `scripts/sources/README.md`。

## 骨面指引锚点约定

`src/bone-guide.ts` 使用相对骨包围盒的归一化坐标：对右侧骨 `u=0` 为世界 x 最小（外侧）、`u=1` 为内侧；左侧骨渲染时镜像；`v=0` 为下/足侧、`v=1` 为上/头侧；`w=0` 为后、`w=1` 为前。每个锚点必须指向 `BoneInfo.landmarks` 的有效下标，数值在 0～1；胸骨、楔骨、指趾骨等复合/按序部件用 `part` 限定。运行时会在真实骨网格顶点中吸附最近点，但不保证示意锚点等同医学影像测量。新增或调整锚点后请在桌面和手机端实际旋转、点选检查，避免用过密的编号遮挡模型。

## 数据、版权与医学边界

- 只提交你有权提交的代码、译文、插图或数据，不要复制来源不明或禁止再分发的资料。
- 不提交课程的音频、视频、封面、字幕、逐字稿、讲义原文；网课目录是公开事实元数据，解析文本必须是原创。
- 公益支持弹窗中的微信赞赏码是项目作者的个人收款码，仅用于官方站点与正式发布包；在 Fork 或自建站点中请替换为你自己的收款码并同步修改说明，或关闭该入口，不要挪用原作者赞赏码向他人收款。不要将个人赞赏描述成公益募捐、慈善募捐或可抵税捐赠。
- 新增第三方数据或代码时请同步更新 `ATTRIBUTION.md`、`scripts/sources/README.md` 与相应许可文件。第三方素材的许可不会因为放在本仓库中而自动变成 MIT。
- 本项目是学习工具，不提供诊断、治疗、手术导航或人体测量建议；医学文本改动应核对正规教材，避免把示意位置、变异或临床提示表述为绝对结论。

## 问题报告

请尽量提供：浏览器/系统/视口、复现步骤、期望与实际结果、截图或控制台报错。涉及隐私的本地记录、令牌、完整用户路径请先脱敏。
