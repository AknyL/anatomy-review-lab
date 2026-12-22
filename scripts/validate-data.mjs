// 数据与题库校验：确保中文名词、识图题池、理论题与三维模型资源一致。
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { ZH_BY_EN } from '../src/data/translations.ts';
import { THEORY_BANK, CHAPTERS } from '../src/data/theory.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const atlas = JSON.parse(fs.readFileSync(path.join(root, 'public/models/atlas.json'), 'utf8'));
let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };

// 1. 模型完整性与分块文件
ok(atlas.parts.length === 2234, '网格数量应为 2234');
ok(atlas.concepts.length === 3432, 'FMA 概念数量应为 3432');
ok(atlas.chunks.length === 15, '分块数量应为 15');
ok(atlas.triangles === 2288268, '三角面数应与许可清单一致');
for (const [i, c] of atlas.chunks.entries()) {
  const gz = path.join(root, 'public', c.gzip.replace(/^\//, ''));
  ok(fs.existsSync(gz), `缺少分块文件 ${c.gzip}`);
  const size = fs.statSync(gz).size;
  ok(size === c.gzipBytes, `分块 ${i} 的 gzip 大小与清单不一致`);
  ok(c.gzip.endsWith('.bin.gz'), `分块 ${i} 应为预压缩文件`);
}
console.log(`✓ 模型：${atlas.parts.length} 网格 / ${atlas.chunks.length} 分块 / ${atlas.triangles.toLocaleString()} 三角面`);

// 2. 中文名词表
const conceptNames = new Set(atlas.concepts.map(c => c.name.toLowerCase()));
const partNames = new Set(atlas.parts.map(p => p.name.toLowerCase()));
let zhCount = 0, sampleCount = 0;
for (const [en, zh] of Object.entries(ZH_BY_EN)) {
  ok(en === en.toLowerCase(), `名词键应小写：${en}`);
  ok(zh.trim().length > 0 && !zh.includes('\uFFFD'), `中文释义为空或乱码：${en}`);
  ok(conceptNames.has(en) || partNames.has(en), `名词表词条不在图谱中：${en}`);
  if (conceptNames.has(en)) sampleCount++;
  zhCount++;
}
ok(zhCount >= 300, '高频中文名词应不少于 300 条');
console.log(`✓ 中文名词：${zhCount} 条（其中 ${sampleCount} 条可直接按 FMA 概念检索）`);

// 2b. 全量中文名称表：所有结构（含每个可点选网格）必须为纯中文，不含英文原名或乱码
const zhAll = JSON.parse(fs.readFileSync(path.join(root, 'src/data/zh-all.json'), 'utf8'));
ok(Object.keys(zhAll).length === atlas.concepts.length, `全量中文表应覆盖全部 ${atlas.concepts.length} 个概念`);
const han = /[\u3400-\u9fff]/;
for (const c of atlas.concepts) {
  const key = c.name.toLowerCase().trim();
  const val = zhAll[key];
  ok(typeof val === 'string' && val.trim().length > 0, `缺少中文名称：${c.name}`);
  ok(han.test(val), `中文名称不含汉字：${c.name} → ${val}`);
  ok(!/[A-Za-z]/.test(val), `中文名称仍残留英文字母：${c.name} → ${val}`);
  ok(!/\s/.test(val) && !val.includes('\uFFFD'), `中文名称含空白或乱码：${c.name} → ${val}`);
  if (ZH_BY_EN[key]) ok(val === ZH_BY_EN[key], `人工精选名称被覆盖：${c.name}`);
}
for (const p of atlas.parts) ok(zhAll[p.name.toLowerCase().trim()], `可点选网格缺少中文名称：${p.name}`);
console.log(`✓ 全量中文名称：${atlas.concepts.length} 个概念 / ${atlas.parts.length} 个网格全部为纯中文，无英文残留`);

// 2c. 成年女性参考模型（HuBMAP HRA v1.10）及其中文名称
const female = JSON.parse(fs.readFileSync(path.join(root, 'public/models/atlas-female.json'), 'utf8'));
const zhFemale = JSON.parse(fs.readFileSync(path.join(root, 'src/data/zh-female-all.json'), 'utf8'));
ok(female.sex === 'female' && female.parts.length === 1220 && female.chunks.length === 15, '女性模型清单应为 1,220 个网格 / 15 个分块');
for (const [i, c] of female.chunks.entries()) {
  const gz = path.join(root, 'public', c.gzip.replace(/^\//, ''));
  ok(fs.existsSync(gz), `缺少女性模型分块文件 ${c.gzip}`);
  ok(fs.statSync(gz).size === c.gzipBytes, `女性模型分块 ${i} 的 gzip 大小与清单不一致`);
}
const femaleUniqueNames = new Set(female.concepts.map(c => c.name.toLowerCase().trim()));
const femaleSystems = new Set(female.parts.map(p => p.system));
for (const required of ['reproductive', 'pregnancy', 'integumentary', 'brain', 'borrowed', 'donor-muscle', 'skeletal', 'cardiac', 'respiratory', 'digestive', 'urinary', 'lymphatic']) ok(femaleSystems.has(required), `女性模型缺少系统：${required}`);
ok(Object.keys(zhFemale).length === femaleUniqueNames.size, `女性中文表应覆盖全部 ${femaleUniqueNames.size} 个唯一结构名`);
for (const name of femaleUniqueNames) {
  const val = zhFemale[name];
  ok(typeof val === 'string' && val.trim().length > 0 && han.test(val), `女性结构缺少中文名称：${name}`);
  ok(!/[A-Za-z]/.test(val) && !/\s/.test(val) && !val.includes('\uFFFD'), `女性中文名称残留英文/空白/乱码：${name} → ${val}`);
}
for (const p of female.parts) ok(zhFemale[p.name.toLowerCase().trim()], `女性可点选网格缺少中文名称：${p.name}`);
console.log(`✓ 女性模型：${female.parts.length} 个网格 / ${female.chunks.length} 个分块（gzip 校验通过）/ ${femaleUniqueNames.size} 个唯一结构名全部为纯中文`);

// 3. 识图题库种子
const idTxt = fs.readFileSync(path.join(root, 'src/data/identify.ts'), 'utf8');
const seeds = [...idTxt.matchAll(/\{ en: '([^']+)', group: '([^']+)' \}/g)].map(m => ({ en: m[1], group: m[2] }));
const conceptByName = new Map(atlas.concepts.map(c => [c.name.toLowerCase(), c]));
const seenEn = new Set(), groupMembers = new Map();
for (const s of seeds) {
  const key = s.en.toLowerCase();
  const c = conceptByName.get(key);
  ok(c, `识图题结构不在模型中：${s.en}`);
  ok(c.elements.length > 0, `识图题结构没有网格：${s.en}`);
  ok(ZH_BY_EN[key], `识图题结构缺少中文名：${s.en}`);
  ok(!seenEn.has(key), `识图题结构重复：${s.en}`);
  seenEn.add(key);
  const list = groupMembers.get(s.group) ?? [];
  ok(!list.some(x => x.zh === ZH_BY_EN[key]), `同一分组内中文名重复：${s.group} / ${ZH_BY_EN[key]}`);
  list.push({ key, zh: ZH_BY_EN[key] });
  groupMembers.set(s.group, list);
}
for (const [group, list] of groupMembers) ok(list.length >= 4, `识图分组不足 4 个选项：${group}`);
ok(seeds.length === 108, `识图题池应为 108 个结构，实际 ${seeds.length}`);
console.log(`✓ 识图题池：${seeds.length} 个结构 / ${groupMembers.size} 个分组（每组≥4，中文名唯一）`);

// 4. 理论题库
const expectedChapters = { 运动系统: 17, 内脏学: 19, 脉管系统: 8, 感觉器: 6, 神经系统: 8, 内分泌系统: 3 };
const ids = new Set();
const actualChapters = Object.fromEntries(CHAPTERS.map(c => [c, 0]));
let conceptsUsed = 0;
for (const q of THEORY_BANK) {
  ok(!ids.has(q.id), `理论题号重复：${q.id}`);
  ids.add(q.id);
  ok(q.options.length === 4, `${q.id} 应有 4 个选项`);
  ok(new Set(q.options).size === 4, `${q.id} 选项存在重复`);
  ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 3, `${q.id} 答案下标越界`);
  ok(q.explanation.trim().length >= 10 && !q.explanation.includes('\uFFFD'), `${q.id} 缺少解析或包含乱码`);
  ok(q.stem.endsWith('？') || q.stem.endsWith('?'), `${q.id} 题干应以问号结尾`);
  ok(actualChapters[q.chapter] !== undefined, `${q.id} 章节未定义：${q.chapter}`);
  actualChapters[q.chapter]++;
  if (q.concept) {
    const c = conceptByName.get(q.concept.toLowerCase());
    ok(c && c.elements.length > 0, `${q.id} 的配图概念不存在：${q.concept}`);
    conceptsUsed++;
  }
}
ok(THEORY_BANK.length === 61, `理论题应为 61 道，实际 ${THEORY_BANK.length}`);
for (const ch of CHAPTERS) ok(actualChapters[ch] === expectedChapters[ch], `${ch} 题数应为 ${expectedChapters[ch]}，实际 ${actualChapters[ch]}`);
console.log(`✓ 理论题库：${THEORY_BANK.length} 题 / ${CHAPTERS.length} 章；${conceptsUsed} 题带三维结构配图`);

// 4b. 霍琨系统解剖学网课配套解析（公开目录元数据 + 原创知识点）
const courseMeta = JSON.parse(fs.readFileSync(path.join(root, 'src/data/course-meta.json'), 'utf8'));
ok(courseMeta.bvid === 'BV1S1QAY8Eqk' && courseMeta.owner === '鼎湖影像', '网课元数据来源应为公开课程 BV1S1QAY8Eqk（鼎湖影像）');
ok(courseMeta.videos === 59 && courseMeta.episodes.length === 59 && courseMeta.totalDuration === 112315, '网课目录应为 59 讲、总时长 112315 秒');
ok(courseMeta.episodes.every((ep, i) => ep.p === i + 1 && ep.cid > 0 && ep.duration > 0 && ep.title.trim()), '网课分P目录序号、cid、标题或时长无效');
const courseSources = ['course.ts', 'course-2.ts', 'course-3.ts'].map(f => fs.readFileSync(path.join(root, 'src/data', f), 'utf8')).join('\n');
const courseGuides = new Map();
for (const m of courseSources.matchAll(/^  (\d+): \{([\s\S]*?)^  \},/gm)) courseGuides.set(Number(m[1]), m[2]);
ok(courseGuides.size === 59, `网课原创解析应有 59 讲，实际 ${courseGuides.size}`);
let coursePoints = 0;
for (let p = 1; p <= 59; p++) {
  const body = courseGuides.get(p);
  ok(body, `缺少第 ${p} 讲原创解析`);
  if (!body) continue;
  const focus = body.match(/focus: '([^']+)'/)?.[1] ?? '';
  ok(focus.length >= 35 && !/[A-Za-z]{4,}/.test(focus), `第 ${p} 讲缺少足够详细的中文本节定位`);
  const points = (body.match(/points: \[([\s\S]*?)\],\s*pitfalls:/)?.[1].match(/^\s*'/gm) ?? []).length;
  ok(points >= 6, `第 ${p} 讲核心知识点应≥6条，实际 ${points}`);
  coursePoints += points;
  const pitfalls = (body.match(/pitfalls: \[([\s\S]*?)\],\s*systems:/)?.[1].match(/'[^']*'/g) ?? []).length;
  ok(pitfalls >= 1, `第 ${p} 讲缺少易混辨析/复习提示`);
  const allowedSystems = new Set(['skeletal','muscular','cardiac','sensory','arterial','venous','nervous','respiratory','digestive','urinary','lymphatic','endocrine','reproductive','integumentary','connective','brain','pregnancy','borrowed','donor-muscle']);
  const systems = [...(body.match(/systems: \[([^\]]+)\]/)?.[1] ?? '').matchAll(/'([a-z-]+)'/g)].map(x => x[1]);
  ok(systems.length >= 1 && systems.every(s => allowedSystems.has(s)), `第 ${p} 讲三维联动系统无效：${systems.join(',')}`);
  const sex = body.match(/modelSex: '(\w+)'/)?.[1] ?? 'male';
  ok(sex === 'male' || sex === 'female', `第 ${p} 讲推荐参考人体无效`);
  const concept = body.match(/concept: '([^']+)'/)?.[1];
  if (concept) {
    const targetAtlas = sex === 'female' ? female : atlas;
    ok(targetAtlas.concepts.some(c => c.name.toLowerCase() === concept.toLowerCase()), `第 ${p} 讲联动概念不存在于${sex === 'female' ? '女性' : '男性'}模型：${concept}`);
    ok(systems.every(s => targetAtlas.parts.some(part => part.system === s)), `第 ${p} 讲联动系统不存在于所选参考人体：${systems.join(',')}`);
  }
  ok(!/participates in|TODO|undefined/.test(body), `第 ${p} 讲包含未清理内容`);
}
console.log(`✓ 网课配套解析：59 讲原创知识点 ${coursePoints} 条，目录/时长/概念联动全部校验通过`);

// 4c. 骨学知识卡（v1.4）：每个实际骨型都有骨性标志及相关附着、穿行、关节、临床信息
const boneSources = ['bones-data-axial.ts', 'bones-data-upper.ts', 'bones-data-lower.ts'].map(f => fs.readFileSync(path.join(root, 'src/data', f), 'utf8')).join('\n');
const boneChunks = boneSources.split(/\n  \{\n    id: '/).slice(1);
ok(boneChunks.length === 54, `骨学知识卡应为 54 类骨型，实际 ${boneChunks.length}`);
const boneIds = new Set();
const boneLandmarkCount = new Map();
let boneLandmarks = 0, boneAttachments = 0, boneRelations = 0, boneClinical = 0;
for (const chunk of boneChunks) {
  const id = chunk.match(/^([^']+)'/)?.[1];
  ok(id && !boneIds.has(id), `骨学知识卡编号缺失或重复：${id}`);
  boneIds.add(id);
  const concept = chunk.match(/concept: '([^']+)'/)?.[1];
  ok(concept && (atlas.concepts.some(c => c.name.toLowerCase() === concept.toLowerCase()) || female.concepts.some(c => c.name.toLowerCase() === concept.toLowerCase())), `骨学知识卡概念不存在于两套模型：${id} / ${concept}`);
  const landmarks = (chunk.match(/\{ name: '[^']+', related: '[^']+' \}/g) ?? []).length;
  const attachments = ((chunk.match(/attachments: \[([\s\S]*?)\],\s*relations:/)?.[1].match(/'[^']+'/g)) ?? []).length;
  const relations = ((chunk.match(/relations: \[([\s\S]*?)\],\s*clinical:/)?.[1].match(/'[^']+'/g)) ?? []).length;
  const clinicalBlock = chunk.match(/clinical: \[([\s\S]*?)\],/)?.[1] ?? '';
  const clinical = (clinicalBlock.match(/'[^']+'/g) ?? []).length;
  ok(landmarks >= 2, `骨学知识卡 ${id} 的骨性标志不足 2 项`);
  boneLandmarkCount.set(id, landmarks);
  ok(attachments >= 1 && relations >= 1 && clinical >= 1, `骨学知识卡 ${id} 缺少附着/毗邻/临床内容`);
  ok(!/TODO|undefined|\uFFFD/.test(chunk), `骨学知识卡 ${id} 包含未清理内容`);
  boneLandmarks += landmarks; boneAttachments += attachments; boneRelations += relations; boneClinical += clinical;
}
ok(boneLandmarks === 232 && boneAttachments === 127 && boneRelations === 128 && boneClinical === 190, `骨学知识卡内容统计异常：${boneLandmarks}/${boneAttachments}/${boneRelations}/${boneClinical}`);
console.log(`✓ 骨学知识卡：54 类骨型（中轴 26 / 上肢 15 / 下肢 13），${boneLandmarks} 项骨性标志、${boneAttachments} 项附着、${boneRelations} 项穿行毗邻、${boneClinical} 条临床提示`);

// 4d. 骨面指引锚点：每类骨型都有编号映射，下标有效、坐标在包围盒归一化范围内
const guideSource = fs.readFileSync(path.join(root, 'src/bone-guide.ts'), 'utf8');
const guideMap = new Map();
for (const line of guideSource.split(/\r?\n/)) {
  const m = line.match(/^  (?:'([^']+)'|([a-z][a-z-]*)): \[(.*)\],$/);
  if (!m) continue;
  const id = m[1] ?? m[2];
  guideMap.set(id, [...m[3].matchAll(/\{([^}]+)\}/g)].map(x => x[1]));
}
ok(guideMap.size === boneIds.size && [...boneIds].every(id => guideMap.has(id)), `骨面指引应覆盖全部 ${boneIds.size} 类骨型，实际 ${guideMap.size}`);
let guideAnchors = 0;
for (const [id, list] of guideMap) {
  ok(boneIds.has(id), `骨面指引存在未知骨型：${id}`);
  ok(list.length >= 1 && list.length <= 8, `骨面指引 ${id} 的锚点数量异常：${list.length}`);
  const seen = new Set();
  for (const item of list) {
    const lm = Number(item.match(/landmark: (\d+)/)?.[1]);
    ok(Number.isInteger(lm) && lm >= 0 && lm < (boneLandmarkCount.get(id) ?? 0), `骨面指引 ${id} 的标志下标越界：${lm}`);
    ok(!seen.has(lm), `骨面指引 ${id} 重复映射标志：${lm}`);
    seen.add(lm);
    for (const axis of ['u', 'v', 'w']) {
      const value = Number(item.match(new RegExp(`${axis}: ([0-9.]+)`))?.[1]);
      ok(Number.isFinite(value) && value >= 0 && value <= 1, `骨面指引 ${id} 的坐标 ${axis} 越界：${value}`);
    }
    if (item.includes('part:')) ok(/part: \/[^/]+\/[a-z]*/.test(item), `骨面指引 ${id} 的部件限定格式无效`);
    guideAnchors++;
  }
}
console.log(`✓ 骨面指引：${guideMap.size} 类骨型共 ${guideAnchors} 个骨面标志锚点，全部标志下标与归一化坐标校验通过`);

// 5. 源文件编码检查（避免中文乱码进入成品）
let badChars = 0;
function scan(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) scan(p);
    else if (/\.(ts|tsx|css|html)$/.test(e.name) && fs.readFileSync(p, 'utf8').includes('\uFFFD')) { badChars++; console.error('乱码字符：', p); }
  }
}
scan(path.join(root, 'src'));
ok(badChars === 0, '源文件不得包含 Unicode 替换字符');
console.log(`✓ 文本编码检查通过；共 ${checks} 项断言`);
