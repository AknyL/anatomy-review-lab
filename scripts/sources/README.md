# 中文解剖名词构建所用的参考数据

`npm run build:zh`（`scripts/build-zh-all.mjs`）会综合下列参考数据与本项目人工词表，生成 `src/data/zh-all.json`。运行应用本身**不需要**联网，也不需要重新构建此表。

| 文件 | 来源 | 说明 / 许可 |
|---|---|---|
| `terms-zh-human-atlas-zh.json` | [newStar2099/Human-Atlas_zh](https://github.com/newStar2099/Human-Atlas_zh) `app/terms-zh.json` | 该项目的概念名中文表，由人工复核表、Wikidata P1402 中文标签及构词法合并；仓库代码/整理成果为 MIT，Wikidata 标签为 CC0。本项目用 OpenCC 统一转为简体，并修正了少量不规范直译、英文注释残留和语序。 |
| `anatomy-stems-zh.json` | 同上，`scripts/anatomy-stems-zh.json` | 解剖名词构词词干/短语，MIT。 |
| `compose-chinese-terms.upstream.mjs` | 同上，`scripts/compose-chinese-terms.mjs` | 仅用于读取其词干表（`WORDS` / `BUILTIN`）与合成规则思路，MIT。 |
| `part-labels-jxy-anatomy.json`（**公开源码仓库不分发**） | [jixiangying/anatomy](https://github.com/jixiangying/anatomy) `data/anatomy_data_simple_refined.json` | 基于 BodyParts3D 的 2,234 个部件的 AI 辅助中文标签，历史构表时按 FMA 英文名精确匹配提取为 1,557 个唯一英文名 → 中文参考表；冲突条目取多数/规范写法，繁体、括号样式与“一组”等统一为简体中文“群”。原仓库未见单独许可证声明，在此致谢并仅作为中文名称参考；如再分发请自行评估。本文件已写入 `.gitignore`，`build-zh-all.mjs` 会把它视为可选输入；公开克隆已包含生成好的名称表和其余 MIT/CC0 来源，直接使用现有词表构建应用不需要它。 |

## 最终名称表的特点

- `src/data/translations.ts` 的 **308 条人工词表**优先级最高，采用人卫版《系统解剖学》常用规范术语（如 right atrium → 右心房，left coronary artery → 左冠状动脉）。
- 实际可点选的 **1,674 个唯一网格名**优先采用逐件参考标签，并由本项目人工校订 17 处术语差异。
- 参考标签未覆盖的 **178 个可点选部件**与其余概念：由本项目扩充的词干词典与短语规则补全，并经过多轮人工校对与全局语序修正（如 right semispinalis cervicis → 右颈半棘肌，common iliac vein → 髂总静脉，cephalic vein → 头静脉）。
- 最终 `src/data/zh-all.json` 覆盖 **3,432 / 3,432** 个概念、包含全部 **2,234** 个网格名；自动校验要求每条都含汉字、无 ASCII 英文字母、无空白与乱码。
- v1.2 新增女性模型：`src/data/zh-female-all.json` 覆盖 HuBMAP HRA Female v1.10 的全部 **1,434 个唯一结构名**（1,439 个概念条目）。其中 874 条可直接来自上述中文词表，其余女性生殖/妊娠/乳腺/脑分区等按 HRA 英文原名词典与 `FEMALE_OVERRIDES` 校订翻译；带 `(left)/(right)` 的名称统一转换为“左/右 + 通称”，带字母编号的肾乳头、肾锥体、肾小盏等自动转为“（第 N）”中文序号，确保无 ASCII 字母残留。校验见 `scripts/validate-data.mjs`。
- v1.3 网课配套解析：`src/data/course-meta.json` 只保存 Bilibili 公开视频接口返回的目录事实信息（BV1S1QAY8Eqk，59 讲标题、时长、cid，2026-12-21 获取）；`src/data/course.ts`、`course-2.ts`、`course-3.ts` 的 59 篇原创导读与 451 条知识点为本项目独立撰写，不来源于课程字幕、逐字稿或第三方笔记。`scripts/validate-data.mjs` 检查 59 讲元数据、每讲 6～9 条知识点、系统/代表结构存在性及模型来源。

## 校验与重建

```powershell
npm run build:zh        # 可选历史词表重建；本地如有合法副本才会达到未解决数为 0，否则不覆盖已提交词表
npm run validate:data   # 校验全量名称均为中文，并检查模型分块与题库
```

说明：这些是解剖学复习用的中文名称整理，并非官方标准译本。若某条命名与您所用教材/教师讲义不一致，以教材和课堂为准；可在 `src/data/translations.ts`（人工精选优先表）或 `scripts/build-zh-all.mjs` 的 `OVERRIDES` 中直接改正后重新构建。
