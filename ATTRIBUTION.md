# Anatomy data attribution / 解剖数据署名

本应用（解剖复习室 v1.2）包含两套开放许可的人体参考模型。以下署名与许可说明随发布包保留。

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
- 其余名称参考 [newStar2099/Human-Atlas_zh](https://github.com/newStar2099/Human-Atlas_zh)（MIT；其中文标签部分来自 Wikidata，CC0）及 [jixiangying/anatomy](https://github.com/jixiangying/anatomy)（AI 辅助部件名，原仓库未声明单独许可证，仅作参考并致谢），由本项目统一转简体与校订；女性特有结构按 HRA 英文名称人工翻译。详见 `scripts/sources/README.md`。
- 渲染/模型打包核心参考 ashemag/human-atlas（MIT），原许可全文见 `LICENSE-upstream-human-atlas.txt`。

## 4. 使用边界

以上两套模型均为**教学用简化参考模型**，不代表全部正常解剖或病理变异，不可用于临床诊断、治疗决策、手术导航、放射定位或人体测量。软件界面、题库与中文讲解仅用于系统解剖学复习。

## 5. 网课目录与原创配套解析（v1.3）

“网课”模式使用的课程公开元数据来自 Bilibili 视频 `BV1S1QAY8Eqk`：《霍琨-系统解剖学-人体解剖学全集（高清字幕版）更新完结（B站独家授权）》，up 主“鼎湖影像”，公开目录为 59 讲、总时长 112,315 秒；快照获取于 2026-12-21。视频、音频、字幕、讲义及授课内容的版权归霍琨老师及授权方所有，本应用不包含上述受版权保护的媒体或逐字稿，仅保存公开目录事实信息并提供官方页面链接。`src/data/course*.ts` 中的 59 篇解析、451 条知识点与提示为本项目独立撰写的原创复习导读，不是官方讲义或课程逐字稿；其医学表述为通用系统解剖学知识，不能替代教师授课与教材。
