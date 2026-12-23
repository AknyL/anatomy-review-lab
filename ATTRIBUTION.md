# Anatomy data attribution / 解剖数据署名

本应用（解剖复习室 v1.6）包含两套开放许可的人体参考模型。以下署名与许可说明随源码、发布包与公开网站保留。

## 0. 开源许可证的适用范围（v1.6 开源发布补充）

- **项目原创部分**：本仓库中的原创源代码、测试、构建脚本、中文界面、原创题库与讲解、骨学卡、骨面锚点、README 与原创截图，以仓库根目录 [LICENSE](LICENSE) 的 **MIT License** 发布，版权归 AknyL（2026）。上游渲染核心另保留其原始 MIT 许可全文于 [LICENSE-upstream-human-atlas.txt](LICENSE-upstream-human-atlas.txt)。
- **第三方模型素材不因项目采用 MIT 而变更许可**：`public/models/atlas.json`、`atlas-female.json` 及男女分块中的 BodyParts3D、HuBMAP HRA 等原始数据仍按各自的 **CC Attribution 4.0 International** 或原发布条款提供，需保留下方署名。依赖包（React、Three.js、Vite、lucide-react、opencc-js、Playwright 等）遵循各自 npm 包中的许可。
- **参考词表边界**：`scripts/sources/part-labels-jxy-anatomy.json` 来源于未声明单独许可证的仓库，未包含在本项目公开源码仓库中；公开源码已带可直接运行的生成后名称表 `src/data/zh-all.json`、`src/data/zh-female-all.json`。若需复制、修改、再分发或商业使用相关词表，以及使用任何解剖数据，请自行核对原始发布方的最新条款；本说明不构成法律意见，也不代表上游对本项目的背书。
- **不包含的第三方媒体**：霍琨老师《系统解剖学》网课的音频、视频、字幕、讲义原文不在本仓库中；`src/data/course-meta.json` 仅为公开目录事实，`src/data/course*.ts` 的解析为项目独立撰写。jixiangying、Human-Atlas_zh、ashemag 等项目名称仅用于事实署名与来源说明。
- **赞赏码与收款标识**：`public/donation/wechat-appreciation.png` 及界面截图中的二维码是作者提供的个人微信收款标识，仅用于本项目官方站点与正式发布包接受自愿赞赏，不是可转让的通用支付凭据；Fork、二次分发或自建站点应替换为自己的收款码或关闭该功能，具体见 README 的公益支持边界与 CONTRIBUTING。

## 1. 成年男性参考模型 — BodyParts3D 4.0

BodyParts3D, © The Database Center for Life Science (DBCLS), licensed under **CC Attribution 4.0 International**.

- License: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html
- Dataset: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
- License terms: https://creativecommons.org/licenses/by/4.0/
- Publication: Mitsuhashi et al. (2009), *BodyParts3D: 3D structure database for anatomical concepts*, Nucleic Acids Research, https://doi.org/10.1093/nar/gkn613
- Source geometry: `isa_BP3D_4.0_obj_99.zip`, BodyParts3D 4.0; 2,234 OBJ meshes, 3,432 FMA concepts.

The packaged male files (`public/models/atlas.json`, `body-0…14.bin.gz`) were obtained from the MIT-licensed [ashemag/human-atlas](https://github.com/ashemag/human-atlas) project. Upstream adaptations: axes/units converted to meters/Y-up; geometry simplified (meshoptimizer, 0.2% relative error limit); normals quantized; packed into 15 binary chunks. The present app additionally reclassifies a few display systems for teaching (5 brain-ventricle parts from cardiac→nervous; 14 leg/back muscle parts from skeletal + 2 tensor fasciae latae parts from connective→muscular; iliotibial tract→connective; 9 laryngeal cartilage parts→respiratory) and adds Chinese names/explanations. Original geometry is unchanged.

本应用对男性模型的改动：深色界面；中文名称与中文讲解；为便于按系统复习做的少量显示归类修正（见 README）；未修改原始几何数据。

## 2. 成年女性参考模型 — HuBMAP Human Reference Atlas, *3D Reference Organ Set for Female v1.10*

**3D Reference Organ Set for Female v1.10** by **Kristen Browne and Heidi Schlehlein**, HuBMAP Human Reference Atlas, built on the **Visible Human Dataset of the U.S. National Library of Medicine**. Licensed under **CC Attribution 4.0 International**.

- Reference library: https://humanatlas.io/3d-reference-library
- License: https://creativecommons.org/licenses/by/4.0/
- Pre-packaged files used here: `public/models/atlas-female.json`, `female-0…14.bin.gz`, obtained from [newStar2099/Human-Atlas_zh](https://github.com/newStar2099/Human-Atlas_zh) (MIT) `public/models/`. That project distributes the HuBMAP female v1.10 reference assembly in the same chunked format used by human-atlas.
- Scope: whole-body surface with selected organs, brain and brain regions, sensory organs, cardiovascular, respiratory, digestive, urinary, lymphatic, and female reproductive anatomy. 964 individual meshes and 1,173 named concepts come from the female v1.10 reference assembly; the packaged atlas contains 1,220 meshes, 15 chunks, 1,439 concept entries (1,434 unique names).
- **Male-derived bones (借用骨骼)**: 180 meshes are borrowed from the adult male BodyParts3D 4.0 reference to stand in for skull/face, ribs/costal cartilage, shoulder/arm/hand, and feet/ankles that the female source does not model. Upstream labels them separately as `borrowed` and fits each region by least-squares uniform scale and translation onto the shared landmarks. In this app they are shown under the separate cool blue-gray layer “男性来源骨骼” and are not represented as female-specific measurements.
- **Donor leg muscles (供体下肢肌)**: 76 meshes of hip, thigh, and lower-leg muscles come from a second woman — the **Visible Human Female lower-extremity dataset, Andreassen et al. 2023** — fitted by region (rotation/scale/translation) to the pelvis/femur/patella/tibia/fibula modeled by the female source. No male muscle is used. In this app they are shown under “供体下肢肌”.
- **Pregnancy reference (妊娠参考)**: 8 meshes of placenta, chorionic plate, basal plate, amnion, umbilical cord and umbilical vessels belong to a pregnancy reference, not to the non-pregnant female body. They are hidden by default and only shown when the user enables the “妊娠参考” layer.
- The female reference is an assembly of selected organ models, not a complete single-person scan. Its own skeleton is limited to parts of the spine, sternum, pelvis and knee; its own muscle coverage is minimal. It does not model every anatomical structure or variation and is for education only, not diagnosis, surgery, or body measurement.

本应用对女性模型的改动：深色界面；全量中文名称与中文系统说明；新增女性生殖系统、妊娠、乳腺等专项中文讲解；默认以“体表”单层显示女性外形；明确区分并标色女性自身数据、男性来源参照骨骼与女性供体下肢肌；其余部分沿用上游打包几何，未修改原始几何测量值。

## 3. 中文名称与软件参考

- 人工精选 308 条高频中文解剖名词（`src/data/translations.ts`）为本项目整理，以人卫版《系统解剖学》常用术语为准。
- 其余名称参考 [newStar2099/Human-Atlas_zh](https://github.com/newStar2099/Human-Atlas_zh)（MIT；其中文标签部分来自 Wikidata，CC0）及 [jixiangying/anatomy](https://github.com/jixiangying/anatomy)（AI 辅助部件名，原仓库未声明单独许可证，仅作参考并致谢；原始提取参考表未随公开源码分发），由本项目统一转简体与校订；女性特有结构按 HRA 英文名称人工翻译。详见 `scripts/sources/README.md`。
- 渲染/模型打包核心参考 ashemag/human-atlas（MIT），原许可全文见 `LICENSE-upstream-human-atlas.txt`。

## 4. 使用边界

以上两套模型均为**教学用简化参考模型**，不代表全部正常解剖或病理变异，不可用于临床诊断、治疗决策、手术导航、放射定位或人体测量。软件界面、题库与中文讲解仅用于系统解剖学复习。

## 5. 网课目录与原创配套解析（v1.3）

“网课”模式使用的课程公开元数据来自 Bilibili 视频 `BV1S1QAY8Eqk`：《霍琨-系统解剖学-人体解剖学全集（高清字幕版）更新完结（B站独家授权）》，up 主“鼎湖影像”，公开目录为 59 讲、总时长 112,315 秒；快照获取于 2026-12-21。视频、音频、字幕、讲义及授课内容的版权归霍琨老师及授权方所有，本应用不包含上述受版权保护的媒体或逐字稿，仅保存公开目录事实信息并提供官方页面链接。`src/data/course*.ts` 中的 59 篇解析、451 条知识点与提示为本项目独立撰写的原创复习导读，不是官方讲义或课程逐字稿；其医学表述为通用系统解剖学知识，不能替代教师授课与教材。
