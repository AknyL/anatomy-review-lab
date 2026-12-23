// 端到端验收：真实 Chrome（headless）+ 本地生产构建，拦截所有非本机请求以验证离线自包含。
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { THEORY_BANK } from '../src/data/theory.ts';

const BASE = process.env.APP_URL || 'http://127.0.0.1:4316/';
const BASE_ORIGIN = new URL(BASE).origin;
const OUT = path.resolve('shots/e2e'); fs.mkdirSync(OUT, { recursive: true });
const bankByStem = new Map(THEORY_BANK.map(q => [q.stem, q]));
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--ignore-gpu-blocklist','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
let passed = 0;
function ok(condition, message) { assert.ok(condition, message); passed++; console.log('  ✓ ' + message); }
function eq(a, b, message) { assert.equal(a, b, `${message} (got ${JSON.stringify(a)}, expected ${JSON.stringify(b)})`); passed++; console.log('  ✓ ' + message); }

async function makePage(viewport, mobile = false) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  await context.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.origin === BASE_ORIGIN) return route.continue();
    return route.abort();
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('[pageerror] ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('[console.error] ' + m.text()); });
  page.on('requestfailed', r => { const u = new URL(r.url()); if (u.origin === BASE_ORIGIN) errors.push('[requestfailed] ' + r.url()); });
  return { context, page, errors };
}
async function boot(page) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('.left-panel .system-list', { timeout: 30000 });
  await page.waitForFunction(() => !document.querySelector('.loading-screen'), { timeout: 60000 });
  await page.waitForTimeout(900);
}
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name) });
const modeBtn = (page, text) => page.locator('.mode-switch button', { hasText: text });

// ───────────────────────── 桌面端：探索图谱 ─────────────────────────
console.log('\n[1] 桌面端 · 加载与探索图谱');
{
  const { context, page, errors } = await makePage({ width: 1440, height: 900 });
  const t0 = Date.now();
  await boot(page);
  console.log('  load ms:', Date.now() - t0);
  eq(await page.title(), '解剖复习室 · 3D 系统解剖学', '页面标题正确');
  eq(await page.locator('canvas').count(), 1, 'WebGL 画布已创建');
  eq(await page.locator('.system-row').count(), 15, '左侧显示 15 个系统图层');
  eq(await page.locator('.system-row.enabled').count(), 1, '默认只显示骨骼系统');
  ok((await page.locator('.panel-foot').innerText()).includes('271'), '修正归类后默认骨骼图层为 271 个网格');
  ok((await page.locator('.scene-caption').innerText()).includes('BodyParts3D'), '场景标注数据来源');
  await shot(page, '01-desktop-explore.png');

  // 预设与系统开关
  await page.locator('.preset-grid button', { hasText: '内脏' }).click();
  eq(await page.locator('.system-row.enabled').count(), 7, '“内脏”预设显示 7 个器官系统');
  await page.waitForTimeout(500);
  await shot(page, '02-desktop-organs.png');
  await page.locator('.preset-grid button', { hasText: '全部' }).click();
  eq(await page.locator('.system-row.enabled').count(), 14, '“全部”预设显示 14 个可选系统（体表默认不叠加）');
  await page.locator('.preset-grid button', { hasText: '骨骼' }).click();
  eq(await page.locator('.system-row.enabled').count(), 1, '“骨骼”预设恢复单层');
  const muscleToggle = page.locator('.toggle[aria-label="显示或隐藏肌肉系统"]');
  await muscleToggle.click();
  eq(await muscleToggle.getAttribute('aria-checked'), 'true', '独立开关可以打开肌肉系统');
  await muscleToggle.click();
  eq(await muscleToggle.getAttribute('aria-checked'), 'false', '独立开关可以再次关闭肌肉系统');

  // 拆解滑杆与复位
  await page.locator('#explode-range').evaluate(el => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '65'); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(1500);
  ok((await page.locator('.explode-label output').innerText()).startsWith('65'), '拆解滑杆更新到 65%');
  await shot(page, '03-desktop-exploded.png');
  await page.locator('.dock-reset').click();
  await page.waitForTimeout(600);
  ok((await page.locator('.explode-label output').innerText()).startsWith('0'), '复位按钮把拆解程度归零');
  eq(await page.locator('.system-row.enabled').count(), 1, '复位按钮恢复默认骨骼图层');

  // 搜索 → 单独观察 → 还原
  await page.locator('.search-trigger').click();
  await page.locator('.search-box input').fill('右肾');
  await page.waitForTimeout(250);
  const firstResult = (await page.locator('.search-result').first().innerText()).replace(/\n/g, ' | ');
  ok(firstResult.includes('右肾') && !firstResult.includes('right kidney'), '中文搜索“右肾”命中且结果只显示中文名');
  await shot(page, '04-desktop-search.png');
  await page.locator('.search-result').first().click();
  await page.waitForTimeout(1400);
  eq(await page.locator('.detail-title-wrap h2').innerText(), '右肾', '选中后详情卡显示中文名');
  ok((await page.locator('.detail-title-wrap .eyebrow').innerText()).includes('泌尿系统'), '复合结构按主系统标注为泌尿系统');
  ok((await page.locator('.detail-desc').innerText()).includes('肾门'), '显示右肾中文考点讲解');
  ok((await page.locator('.detail-actions .primary-button').innerText()).includes('显示周围结构'), '搜索选中后自动单独观察');
  await shot(page, '05-desktop-kidney-isolated.png');
  await page.locator('.detail-actions .primary-button').click();
  await page.waitForTimeout(900);
  ok((await page.locator('.detail-title-wrap .eyebrow').innerText()).includes('已隔离') === false, '可以切回周围结构');
  ok((await page.locator('.detail-actions .primary-button').innerText()).includes('单独观察'), '按钮状态同步切换');
  await page.locator('.detail-actions .ghost-button').click();
  await page.waitForTimeout(400);
  eq(await page.locator('.detail-sheet').count(), 0, '清除选择后详情卡关闭');
  await page.locator('.search-trigger').click();
  await page.locator('.search-box input').fill('mitral');
  await page.waitForTimeout(250);
  ok((await page.locator('.search-result').first().innerText()).includes('二尖瓣'), '英文关键词 mitral 命中二尖瓣');
  await page.locator('.search-box .icon-btn').click();
  eq(await page.locator('.search-panel').count(), 0, '搜索面板可关闭');

  // 回归：用户截图中的 Right semispinalis cervicis 必须显示为中文，不能回退英文标题或英文系统名
  await page.locator('.search-trigger').click();
  await page.locator('.search-box input').fill('右颈半棘肌');
  await page.waitForTimeout(280);
  ok((await page.locator('.search-result').first().innerText()).includes('右颈半棘肌'), '全量中文词表：搜索“右颈半棘肌”命中');
  await page.locator('.search-result').first().click();
  await page.waitForTimeout(1400);
  eq(await page.locator('.detail-title-wrap h2').innerText(), '右颈半棘肌', '原英文结构 Right semispinalis cervicis 现在标题为中文“右颈半棘肌”');
  const semispinalisPanel = await page.locator('.detail-sheet').innerText();
  ok(!/Right|semispinalis|Muscular system|英文原名|暂未收录中文讲解/.test(semispinalisPanel), '详情面板不再出现英文结构名、英文系统名或“显示英文原名”提示');
  ok(semispinalisPanel.includes('肌肉系统') && semispinalisPanel.includes('所属系统概述') && semispinalisPanel.includes('编号 FMA 22874'), '细分结构显示中文系统概述与编号');
  ok(!/[A-Za-z]{2,}/.test(semispinalisPanel.replace(/FMA/g, '')), '该结构详情中除 FMA 编号外无其他英文');
  await shot(page, '05b-desktop-semispinalis-cervicis-zh.png');
  await page.locator('.detail-actions .ghost-button').click();
  await page.waitForTimeout(450);

  // 点击模型拾取结构（真实鼠标点击画面中的股骨区域）
  const box = await page.locator('canvas').boundingBox();
  let pickedTitle = '';
  for (const [fx, fy] of [[0.625, 0.65], [0.58, 0.65], [0.625, 0.78], [0.58, 0.78], [0.61, 0.35], [0.6, 0.48], [0.65, 0.86], [0.605, 0.25]]) {
    await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
    await page.waitForTimeout(420);
    if (await page.locator('.detail-title-wrap h2').count()) { pickedTitle = await page.locator('.detail-title-wrap h2').innerText(); break; }
  }
  ok(pickedTitle.length > 0, `鼠标点击模型可拾取结构（拾取到：${pickedTitle || '无'}）`);
  if (pickedTitle) await shot(page, '06-desktop-picked-part.png');
  await page.keyboard.press('Escape');

  // 关于弹窗
  await page.locator('.about-trigger').click();
  await page.waitForSelector('.about-card');
  ok((await page.locator('.about-card').innerText()).includes('BodyParts3D'), '关于弹窗列出模型来源');
  await shot(page, '07-desktop-about.png');
  await page.locator('.about-head .icon-btn').click();
  eq(await page.locator('.about-card').count(), 0, '关于弹窗可关闭');

  // ───────── 桌面端：识图自测完整流程 ─────────
  console.log('\n[2] 桌面端 · 识图自测（10 题完整流程）');
  await page.locator('.search-trigger').click(); // 可被忽略，仅确认探索快捷键入口存在
  await page.keyboard.press('Escape');
  await modeBtn(page, '识图自测').click();
  await page.waitForSelector('.quiz-card .option');
  await page.waitForTimeout(1500);
  eq(await page.locator('.quiz-card .option').count(), 4, '识图题显示 4 个选项');
  ok((await page.locator('.quiz-stem').innerText()).includes('哪一结构'), '识图题题干正确');
  ok((await page.locator('.left-panel').innerText()).includes('108 个结构进入识图题库'), '识图题库共 108 个结构（筛选后的有效题池）');
  await shot(page, '08-desktop-identify.png');
  // 自测模式不能通过点模型偷看名称
  await page.mouse.click(660, 430);
  await page.waitForTimeout(350);
  eq(await page.locator('.detail-sheet').count(), 0, '识图模式点击模型不会弹出答案详情');
  eq(await page.locator('.part-hover:not([hidden])').count(), 0, '识图模式没有悬停名称泄露');

  let identifyCorrect = 0, identifyWrong = 0;
  for (let i = 0; i < 10; i++) {
    await page.waitForSelector('.quiz-card .option');
    assert.equal(await page.locator('.quiz-card .option').count(), 4);
    if (i === 0) {
      // 拖动旋转模型（确保锁定模式仍可旋转观察）
      await page.mouse.move(620, 470); await page.mouse.down(); await page.mouse.move(710, 460, { steps: 6 }); await page.mouse.up();
    }
    await page.locator('.quiz-card .option').nth(i % 4).click();
    await page.waitForTimeout(200);
    eq(await page.locator('.quiz-card .option:disabled').count(), 4, `第 ${i + 1} 题作答后选项锁定`);
    eq(await page.locator('.quiz-card .option.correct').count(), 1, `第 ${i + 1} 题标出唯一正确项`);
    const isCorrect = (await page.locator('.option.wrong').count()) === 0;
    if (isCorrect) identifyCorrect++; else identifyWrong++;
    ok((await page.locator('.feedback').count()) === 1, `第 ${i + 1} 题显示解析`);
    if (i === 0) { await page.waitForTimeout(500); await shot(page, '09-desktop-identify-feedback.png'); }
    await page.locator('.quiz-foot .primary-button').click();
    await page.waitForTimeout(180);
  }
  await page.waitForSelector('.quiz-result');
  await page.waitForTimeout(700);
  const resultText = await page.locator('.quiz-result').innerText();
  ok(resultText.includes(`${identifyCorrect}/10`) || (await page.locator('.score-ring strong').innerText()) === String(identifyCorrect), '结果页得分与实际作答一致');
  eq(await page.locator('.wrong-item').count(), identifyWrong, '结果页错题数量与实际错题一致');
  await shot(page, '10-desktop-identify-result.png');
  let stored = await page.evaluate(() => JSON.parse(localStorage.getItem('anatomy-review-lab:v1:stats')));
  eq(stored.identify.answered, 10, '答题统计已写入本地存储（已答 10）');
  eq(stored.identify.correct, identifyCorrect, '答题统计已写入本地存储（正确数）');
  let wrongStored = await page.evaluate(() => JSON.parse(localStorage.getItem('anatomy-review-lab:v1:wrong')));
  eq(wrongStored.identify.length, identifyWrong, '错题本已写入本地存储');

  if (identifyWrong > 0) {
    await page.locator('.result-actions .ghost-button').click();
    await page.waitForSelector('.wrong-pill');
    const meta = await page.locator('.quiz-meta').innerText();
    ok(meta.includes(`/ ${Math.min(identifyWrong, 10)} 题`), '错题重练只抽取错题本中的题目');
    await shot(page, '11-desktop-identify-wrong-practice.png');
    // 完成错题重练，验证“答对后移出错题本”
    let fixed = 0;
    for (let i = 0; i < Math.min(identifyWrong, 10); i++) {
      await page.waitForSelector('.quiz-card .option');
      await page.locator('.quiz-card .option').nth([1, 2, 3, 0][i % 4]).click();
      await page.waitForTimeout(150);
      if ((await page.locator('.option.wrong').count()) === 0) fixed++;
      await page.locator('.quiz-foot .primary-button').click();
      await page.waitForTimeout(150);
    }
    await page.waitForSelector('.quiz-result');
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem('anatomy-review-lab:v1:wrong')));
    eq(after.identify.length, identifyWrong - fixed, '错题重练中答对的题已从错题本移出，答错的保留');
  } else {
    console.log('  （本次随机抽到的 10 题全部答对，未进入错题重练；由理论题流程覆盖错题本移出测试）');
  }

  // ───────── 桌面端：理论自测完整流程 ─────────
  console.log('\n[3] 桌面端 · 理论自测（全对 / 故意答错 / 错题移出 / 章节范围）');
  await modeBtn(page, '理论自测').click();
  await page.waitForSelector('.quiz-card .option');
  await page.waitForTimeout(1300);
  ok((await page.locator('.quiz-stem').innerText()).length > 5, '理论题正常显示题干');
  ok((await page.locator('.left-panel').innerText()).includes('全部章节 · 61 题'), '侧栏显示理论题库共 61 题');
  await shot(page, '12-desktop-theory.png');
  async function answerTheory(correct) {
    const stem = await page.locator('.quiz-stem').innerText();
    const q = bankByStem.get(stem);
    assert.ok(q, '题干应来自教研题库：' + stem);
    const texts = await page.locator('.quiz-card .option-text').allInnerTexts();
    assert.deepEqual(texts, q.options, '选项与题库一致且顺序未乱');
    const idx = correct ? q.answer : (q.answer + 1) % 4;
    await page.locator('.quiz-card .option').nth(idx).click();
    await page.waitForTimeout(170);
    return { q, isCorrect: correct };
  }
  for (let i = 0; i < 10; i++) {
    await answerTheory(true);
    eq(await page.locator('.option.wrong').count(), 0, `理论第 ${i + 1} 题答对提示正确`);
    await page.locator('.quiz-foot .primary-button').click();
    await page.waitForTimeout(160);
  }
  await page.waitForSelector('.quiz-result');
  await page.waitForTimeout(600);
  eq(await page.locator('.score-ring strong').innerText(), '10', '理论全对得 10 分');
  eq(await page.locator('.all-correct').count(), 1, '全对时显示“全部答对”');
  await shot(page, '13-desktop-theory-perfect.png');

  // 再来一组，第一题故意答错，其余全对
  await page.locator('.result-actions .primary-button').click();
  await page.waitForSelector('.quiz-card .option');
  let wrongQid = '';
  for (let i = 0; i < 10; i++) {
    const correct = i !== 0;
    const { q } = await answerTheory(correct);
    if (!correct) { wrongQid = 'th:' + q.id; ok((await page.locator('.feedback.bad').count()) === 1, '答错时显示红色解析并标出正确项'); if (i === 0) { await page.waitForTimeout(500); await shot(page, '14-desktop-theory-wrong-feedback.png'); } }
    await page.locator('.quiz-foot .primary-button').click();
    await page.waitForTimeout(160);
  }
  await page.waitForSelector('.quiz-result');
  await page.waitForTimeout(500);
  eq(await page.locator('.score-ring strong').innerText(), '9', '故意答错 1 题后得 9 分');
  eq(await page.locator('.wrong-item').count(), 1, '结果页列出 1 道错题');
  wrongStored = await page.evaluate(() => JSON.parse(localStorage.getItem('anatomy-review-lab:v1:wrong')));
  ok(wrongStored.theory.includes(wrongQid), '答错的题号进入理论错题本');
  // 错题重练并使用题库答案答对，验证移出
  await page.locator('.result-actions .ghost-button').click();
  await page.waitForSelector('.wrong-pill');
  ok((await page.locator('.quiz-meta').innerText()).includes('/ 1 题'), '理论错题重练只出现 1 道错题');
  await answerTheory(true);
  ok((await page.locator('.feedback.ok').count()) === 1, '错题重练答对显示绿色反馈');
  await page.locator('.quiz-foot .primary-button').click();
  await page.waitForSelector('.quiz-result');
  eq(await page.locator('.score-ring strong').innerText(), '1', '错题重练结果 1/1');
  wrongStored = await page.evaluate(() => JSON.parse(localStorage.getItem('anatomy-review-lab:v1:wrong')));
  eq(wrongStored.theory.length, 0, '理论错题答对后自动移出错题本');

  // 章节范围：运动系统
  await page.locator('.chapter-list button', { hasText: '运动系统' }).click();
  await page.waitForSelector('.quiz-card .option');
  const chapterStem = await page.locator('.quiz-stem').innerText();
  eq(bankByStem.get(chapterStem)?.chapter, '运动系统', '点击章节范围后只抽取该章节题目');
  ok((await page.locator('.left-panel .section-label').last().innerText()).includes('运动系统 · 17 题'), '运动系统章节显示 17 道题');
  await modeBtn(page, '探索图谱').click();
  await page.waitForTimeout(1000);
  eq(await page.locator('.quiz-card').count(), 0, '切回探索模式后自测卡片关闭');
  eq(await page.locator('.right-card').count(), 0, '切回探索模式后无多余侧卡');
  eq(await page.locator('.system-row.enabled').count(), 1, '切回探索模式后恢复默认骨骼视图');

  // 刷新后学习记录仍在
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.left-panel .system-list', { timeout: 30000 });
  await page.waitForFunction(() => !document.querySelector('.loading-screen'), { timeout: 60000 });
  const afterReload = await page.evaluate(() => JSON.parse(localStorage.getItem('anatomy-review-lab:v1:stats')));
  eq(afterReload.theory.answered, 21, '刷新页面后理论答题统计仍然保留（10+10+1）');
  eq(errors.length, 0, '桌面端全程无页面异常 / 本机资源失败');
  await context.close();
}

// ───────────────────────── 移动端：390×844 ─────────────────────────
console.log('\n[4] 移动端 · 390×844 触屏布局与核心流程');
{
  const { context, page, errors } = await makePage({ width: 390, height: 844 }, true);
  await boot(page);
  eq(await page.locator('.mobile-only').first().isVisible(), true, '移动端显示抽屉菜单按钮');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '探索页无横向溢出');
  await shot(page, 'm01-explore.png');
  await page.locator('.menu-button').click();
  await page.waitForSelector('.left-panel.open');
  await page.waitForTimeout(450);
  eq(await page.locator('.left-panel.open').count(), 1, '点击菜单打开学习面板抽屉');
  await shot(page, 'm02-drawer.png');
  await page.locator('.preset-grid button', { hasText: '内脏' }).click();
  await page.waitForTimeout(1500);
  eq(await page.locator('.left-panel.open').count(), 0, '选择预设后抽屉自动收起');
  eq(await page.locator('.system-row.enabled').count(), 7, '移动端预设同样生效');
  await shot(page, 'm03-organs.png');
  // 搜索 → 详情底部弹层
  await page.locator('.top-btn.search-trigger').click();
  await page.locator('.search-box input').fill('心脏');
  await page.waitForTimeout(250);
  ok((await page.locator('.search-result').first().innerText()).includes('心脏'), '移动端中文搜索命中');
  await shot(page, 'm04-search.png');
  await page.locator('.search-result').first().click();
  await page.waitForSelector('.detail-sheet');
  await page.waitForTimeout(1400);
  eq(await page.locator('.detail-title-wrap h2').innerText(), '心脏', '移动端详情底部弹层显示心脏');
  const detailBox = await page.locator('.detail-sheet').boundingBox();
  ok(detailBox && detailBox.y >= 0 && detailBox.y + detailBox.height <= 844 + 1 && detailBox.x >= 0 && detailBox.x + detailBox.width <= 391, '详情弹层完全位于 390×844 视口内');
  await shot(page, 'm05-heart-detail.png');
  await page.locator('.detail-head .icon-btn').click();
  await page.waitForTimeout(300);
  ok(await page.locator('.bottom-dock').isVisible(), '关闭详情后底部拆解坞重新可见');
  // 识图自测
  await modeBtn(page, '识图自测').click();
  await page.waitForSelector('.quiz-card .option');
  await page.waitForTimeout(1600);
  const quizBox = await page.locator('.quiz-card').boundingBox();
  ok(quizBox && quizBox.y >= 0 && quizBox.y + quizBox.height <= 845 && quizBox.x >= 0 && quizBox.x + quizBox.width <= 391, '识图卡片完全位于移动端视口内');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '识图自测无横向溢出');
  eq(await page.locator('.quiz-card .option').count(), 4, '移动端识图题显示 4 个选项');
  await shot(page, 'm06-identify.png');
  await page.locator('.quiz-card .option').nth(1).click();
  await page.waitForTimeout(500);
  eq(await page.locator('.feedback').count(), 1, '移动端作答后显示解析');
  ok((await page.locator('.feedback').innerText()).length > 10, '移动端解析文本可读');
  await shot(page, 'm07-identify-feedback.png');
  // 理论自测
  await modeBtn(page, '理论自测').click();
  await page.waitForSelector('.quiz-card .option');
  await page.waitForTimeout(1400);
  eq(await page.locator('.quiz-card .option').count(), 4, '移动端理论题显示 4 个选项');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '理论自测无横向溢出');
  await shot(page, 'm08-theory.png');
  // 移动端打开抽屉查看章节范围
  await page.locator('.menu-button').click();
  await page.waitForSelector('.left-panel.open');
  await page.waitForTimeout(450);
  ok((await page.locator('.left-panel').innerText()).includes('章节范围'), '移动端抽屉内可选择题库范围');
  await shot(page, 'm09-quiz-drawer.png');
  // 移动端切换成年女性
  await page.locator('.left-panel.open .icon-btn').click();
  await page.waitForTimeout(350);
  await page.locator('.sex-btn', { hasText: '女性' }).click();
  await page.waitForFunction(() => !document.querySelector('.loading-screen'), { timeout: 60000 });
  await page.waitForTimeout(1600);
  eq(await page.locator('.sex-btn.active').innerText(), '女性', '移动端可切换为成年女性人体');
  ok((await page.locator('.panel-foot').innerText()).includes('20 个网格可见'), '移动端女性默认显示体表 20 个网格');
  const mobileNav = await page.locator('.mode-switch').boundingBox();
  ok(mobileNav && mobileNav.x >= -1 && mobileNav.x + mobileNav.width <= 391, '新增男性/女性切换后移动端导航栏仍在视口内');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '移动端女性探索页无横向溢出');
  await shot(page, 'm10-female-surface.png');
  await page.locator('.menu-button').click();
  await page.waitForSelector('.left-panel.open');
  await page.waitForTimeout(450);
  eq(await page.locator('.system-row').count(), 18, '移动端女性图层面板显示 18 个系统');
  ok((await page.locator('.left-panel').innerText()).includes('男性来源骨骼') && (await page.locator('.left-panel').innerText()).includes('供体下肢肌'), '移动端女性面板标明借用骨骼与供体肌肉来源');
  await shot(page, 'm11-female-drawer.png');
  // 移动端网课解析：六按钮导航不溢出、目录抽屉、解析卡片与女性讲次联动
  await page.locator('.left-panel.open .icon-btn').click();
  await page.waitForTimeout(350);
  await page.locator('.course-nav-btn').click();
  await page.waitForFunction(() => !document.querySelector('.loading-screen'), { timeout: 60000 });
  await page.waitForTimeout(1900);
  eq(await page.locator('.course-nav-btn').getAttribute('aria-pressed'), 'true', '移动端可进入网课解析模式');
  eq(await page.locator('.course-head h2').innerText(), '解剖学绪论', '移动端显示第 1 讲原创解析');
  eq(await page.locator('.course-points li').count(), 6, '移动端第 1 讲显示 6 条核心知识点');
  const mobileCourseBox = await page.locator('.course-card').boundingBox();
  ok(mobileCourseBox && mobileCourseBox.x >= -1 && mobileCourseBox.x + mobileCourseBox.width <= 391 && mobileCourseBox.y >= 0 && mobileCourseBox.y + mobileCourseBox.height <= 845, '移动端网课解析卡片完全位于 390×844 视口内');
  const mobileSixNav = await page.locator('.mode-switch').boundingBox();
  ok(mobileSixNav && mobileSixNav.x >= -1 && mobileSixNav.x + mobileSixNav.width <= 391, '加入“网课”后移动端顶部六个按钮仍完整显示且不重叠');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '移动端网课解析无横向溢出');
  await shot(page, 'm12-course-p1.png');
  await page.locator('.menu-button').click();
  await page.waitForTimeout(550);
  const mobileDrawerBox = await page.locator('.left-panel').boundingBox();
  ok(mobileDrawerBox && mobileDrawerBox.x >= 0 && mobileDrawerBox.x + mobileDrawerBox.width <= 390, '移动端网课目录抽屉正常滑入视口');
  eq(await page.locator('.course-item').count(), 59, '移动端网课目录列出全部 59 讲');
  await page.locator('.course-filter select').selectOption('reproductive');
  await page.waitForTimeout(250);
  eq(await page.locator('.course-item').count(), 3, '移动端按“生殖系统”筛选得到 3 讲');
  await page.locator('.course-item').filter({ hasText: '女性生殖系统' }).click();
  await page.waitForTimeout(1900);
  eq(await page.locator('.course-head h2').innerText(), '女性生殖系统卵巢、输卵管和子宫', '移动端可打开女性生殖系统讲次解析');
  eq(await page.locator('.sex-btn.active').innerText(), '女性', '第 33 讲自动联动成年女性参考模型');
  ok((await page.locator('.course-linked').innerText()).includes('推荐女性参考模型') && (await page.locator('.course-linked').innerText()).includes('生殖系统'), '移动端女性讲次显示正确联动模型与系统');
  eq(await page.locator('.left-panel.open').count(), 0, '移动端选择讲次后目录抽屉自动收起');
  const mobileCourseBody = await page.locator('.course-body').evaluate(el => ({ client: el.clientHeight, scroll: el.scrollHeight }));
  ok(mobileCourseBody.scroll > mobileCourseBody.client, '移动端长解析在卡片内部可滚动，未撑出视口');
  await shot(page, 'm13-course-p33.png');
  eq(errors.length, 0, '移动端全程无页面异常 / 本机资源失败');
  await context.close();
}

// ───────────────────────── 桌面端：成年女性模型与切换 ─────────────────────────
console.log('\n[5] 成年女性参考模型 · 切换、图层、全中文搜索与自测回退');
{
  const { context, page, errors } = await makePage({ width: 1440, height: 900 });
  await boot(page);
  eq(await page.locator('.sex-btn').count(), 2, '顶部提供男性 / 女性两个成年人体切换按钮');
  eq(await page.locator('.sex-btn.active').innerText(), '男性', '默认显示成年男性参考模型');
  eq(await page.locator('.system-row').count(), 15, '男性模型显示 15 个图层');
  await page.locator('.sex-btn', { hasText: '女性' }).click();
  await page.waitForFunction(() => !document.querySelector('.loading-screen'), { timeout: 60000 });
  await page.waitForTimeout(1800);
  eq(await page.locator('.sex-btn.active').innerText(), '女性', '点击“女性”切换到成年女性参考模型');
  eq(await page.locator('.system-row').count(), 18, '女性模型显示 18 个图层');
  const sysText = await page.locator('.system-list').innerText();
  for (const label of ['骨骼系统', '男性来源骨骼', '肌肉系统', '供体下肢肌', '脑分区', '生殖系统', '妊娠参考', '体表']) ok(sysText.includes(label), `女性图层包含中文标识“${label}”`);
  eq((await page.locator('.preset-grid button').allInnerTexts()).join('/'), '体表/骨骼/内脏/神经/肌肉/全部', '女性提供体表、骨骼、内脏、神经、肌肉、全部 6 个预设');
  eq(await page.locator('.system-row.enabled').count(), 1, '女性默认为单层显示');
  eq(await page.locator('.system-row.enabled .system-label').innerText(), '体表', '女性默认显示体表');
  ok((await page.locator('.panel-foot').innerText()).includes('20 个网格可见'), '女性体表包含 20 个网格');
  ok((await page.locator('.scene-caption').innerText()).includes('成年女性参考模型') && (await page.locator('.scene-caption').innerText()).includes('HuBMAP'), '女性场景标注成年女性参考模型与来源');
  await shot(page, 'f01-female-surface.png');

  const presets = [['骨骼', 2, '245 个网格可见'], ['内脏', 6, '307 个网格可见'], ['神经', 3, '362 个网格可见'], ['肌肉', 2, '92 个网格可见'], ['全部', 16, '1,192 个网格可见'], ['体表', 1, '20 个网格可见']];
  for (const [label, rows, footer] of presets) {
    await page.locator('.preset-grid button', { hasText: label }).click();
    await page.waitForTimeout(1300);
    eq(await page.locator('.system-row.enabled').count(), rows, `女性“${label}”预设启用 ${rows} 个图层`);
    ok((await page.locator('.panel-foot').innerText()).includes(footer), `女性“${label}”预设：${footer}`);
    if (label === '骨骼') { ok((await page.locator('.system-list').innerText()).includes('男性来源骨骼'), '女性骨骼预设同时显示“男性来源骨骼”并保留来源标识'); await shot(page, 'f02-female-skeletal.png'); }
    if (label === '内脏') await shot(page, 'f03-female-organs.png');
  }

  // 女性特有的生殖器官：中文搜索、中文讲解
  await page.locator('.search-trigger').click();
  await page.locator('.search-box input').fill('子宫');
  await page.waitForTimeout(300);
  const uterusResult = (await page.locator('.search-result').first().innerText()).replace(/\n/g, ' | ');
  ok(uterusResult.includes('子宫') && uterusResult.includes('生殖系统') && !/[A-Za-z]{2,}/.test(uterusResult), '女性搜索“子宫”显示纯中文结果并归入生殖系统');
  await page.locator('.search-result').first().click();
  await page.waitForTimeout(1700);
  eq(await page.locator('.detail-title-wrap h2').innerText(), '子宫', '选中女性子宫显示中文标题');
  const uterusPanel = await page.locator('.detail-sheet').innerText();
  ok(uterusPanel.includes('生殖系统') && uterusPanel.includes('胎儿发育') && uterusPanel.includes('中文考点讲解'), '女性子宫显示原创中文讲解');
  ok(uterusPanel.includes('10 个模型网格') && uterusPanel.includes('HRA:uterus'), '女性子宫显示模型网格数与 HRA 编号');
  ok(!/暂未收录|英文原名|Uterus/.test(uterusPanel), '女性特有结构没有英文回退或未收录中文提示');
  await shot(page, 'f04-female-uterus.png');
  await page.locator('.detail-actions .ghost-button').click();
  await page.waitForTimeout(500);

  await page.locator('.search-trigger').click();
  await page.locator('.search-box input').fill('乳腺');
  await page.waitForTimeout(300);
  await page.locator('.search-result').first().click();
  await page.waitForTimeout(1500);
  eq(await page.locator('.detail-title-wrap h2').innerText(), '乳腺', '女性搜索“乳腺”命中并显示中文标题');
  ok((await page.locator('.detail-desc').innerText()).includes('乳腺叶') && (await page.locator('.detail-desc').innerText()).includes('乳房悬韧带'), '乳腺显示女性体表/乳腺专项中文讲解');
  await page.locator('.detail-actions .ghost-button').click();
  await page.waitForTimeout(450);

  // 妊娠参考默认隐藏、可手动开启；女性皮肤叠加其他系统时自动半透明
  await page.locator('.preset-grid button', { hasText: '体表' }).click();
  await page.waitForTimeout(700);
  const pregnancyToggle = page.locator('.toggle[aria-label="显示或隐藏妊娠参考"]');
  eq(await pregnancyToggle.getAttribute('aria-checked'), 'false', '妊娠参考默认关闭，不混入非孕女性人体');
  await pregnancyToggle.click();
  await page.waitForTimeout(1600);
  eq(await pregnancyToggle.getAttribute('aria-checked'), 'true', '妊娠参考可手动开启');
  ok((await page.locator('.panel-foot').innerText()).includes('28 个网格可见'), '体表叠加妊娠参考后共 28 个网格可见');
  await shot(page, 'f05-female-pregnancy-overlay.png');
  await pregnancyToggle.click();
  await page.waitForTimeout(700);

  // 切回男性（缓存加载）与再次切回女性
  await page.locator('.sex-btn', { hasText: '男性' }).click();
  await page.waitForFunction(() => !document.querySelector('.loading-screen'), { timeout: 60000 });
  await page.waitForTimeout(1500);
  eq(await page.locator('.sex-btn.active').innerText(), '男性', '可从女性切回成年男性');
  eq(await page.locator('.system-row').count(), 15, '切回男性后恢复 15 个图层');
  eq(await page.locator('.system-row.enabled .system-label').innerText(), '骨骼系统', '切回男性后恢复默认骨架视图');
  ok((await page.locator('.panel-foot').innerText()).includes('271 个网格可见'), '切回男性后显示 271 个骨骼网格');
  await page.locator('.sex-btn', { hasText: '女性' }).click();
  await page.waitForFunction(() => !document.querySelector('.loading-screen'), { timeout: 60000 });
  await page.waitForTimeout(1500);
  eq(await page.locator('.sex-btn.active').innerText(), '女性', '再次切换女性使用缓存模型');
  eq(await page.locator('.system-row.enabled .system-label').innerText(), '体表', '再次切回女性恢复默认体表视图');

  // 女性模式下进入识图自测：题库基于男性模型，自动切回男性并给出提示
  await modeBtn(page, '识图自测').click();
  await page.waitForSelector('.toast');
  ok((await page.locator('.toast').innerText()).includes('自测题库'), '女性状态下进入自测会提示题库配图基于男性参考模型');
  await page.waitForSelector('.quiz-card .option');
  await page.waitForFunction(() => !document.querySelector('.loading-screen'), { timeout: 60000 });
  await page.waitForTimeout(1300);
  eq(await page.locator('.sex-btn.active').innerText(), '男性', '进入自测后自动切回男性人体，避免女性模型误配男性题目');
  eq(await page.locator('.quiz-card .option').count(), 4, '自动切回男性后识图题正常生成');
  await shot(page, 'f06-quiz-auto-male.png');
  eq(errors.length, 0, '女性模型切换与浏览全程无页面异常 / 本机资源失败');
  await context.close();
}

// ───────────────────────── 桌面端：霍琨网课知识点解析与三维联动 ─────────────────────────
console.log('\n[6] 霍琨系统解剖学网课 · 59 讲目录、原创知识点、官方直达与部位联动');
{
  const { context, page, errors } = await makePage({ width: 1440, height: 900 });
  await boot(page);
  await page.locator('.course-nav-btn').click();
  await page.waitForTimeout(1700);
  eq(await page.locator('.course-nav-btn').getAttribute('aria-pressed'), 'true', '顶部“网课”进入霍琨系统解剖学解析');
  eq(await page.locator('.course-item').count(), 59, '网课目录完整列出 B 站公开的 59 讲');
  eq(await page.locator('.course-item.active .course-item-no').innerText(), '01', '默认选中第 1 讲');
  eq(await page.locator('.course-head h2').innerText(), '解剖学绪论', '右侧显示第 1 讲中文标题');
  const courseMetaText = await page.locator('.course-meta').innerText();
  ok(courseMetaText.includes('20:39') && courseMetaText.includes('第 1 集') && courseMetaText.includes('共 59 讲'), '第 1 讲显示公开元数据：时长 20:39、第 1 集、共 59 讲');
  eq(await page.locator('.course-official').getAttribute('href'), 'https://www.bilibili.com/video/BV1S1QAY8Eqk/?p=1', '官方视频直达链接指向原课程 B 站第 1 集');
  eq(await page.locator('.course-points li').count(), 6, '第 1 讲展示 6 条原创核心知识点');
  eq(await page.locator('.course-pitfalls li').count(), 2, '第 1 讲展示 2 条易混辨析');
  ok((await page.locator('.course-focus').innerText()).includes('结构层次') && (await page.locator('.course-source-note').innerText()).includes('不是原视频逐字稿'), '解析标明本节定位并明确不是逐字稿');
  eq(await page.locator('iframe, video').count(), 0, '应用不嵌入课程视频、不转载受版权保护的视频流');
  await shot(page, 'c01-course-p1.png');

  // 章节筛选
  await page.locator('.course-filter select').selectOption('urinary');
  await page.waitForTimeout(250);
  eq(await page.locator('.course-item').count(), 2, '“泌尿系统”章节筛选得到 2 讲');
  ok((await page.locator('.course-list').innerText()).includes('泌尿系统-总论及肾') && (await page.locator('.course-list').innerText()).includes('输尿管、膀胱及女性尿道'), '筛选结果包含肾与输尿管膀胱女性尿道两讲');
  await page.locator('.course-filter select').selectOption('all');
  await page.waitForTimeout(250);

  // 第 29 讲：肾 → 自动切换女性参考模型并隔离肾
  await page.locator('.course-item').filter({ hasText: '泌尿系统-总论及肾' }).click();
  await page.waitForFunction(() => !document.querySelector('.loading-screen'), { timeout: 60000 });
  await page.waitForTimeout(1900);
  eq(await page.locator('.course-head h2').innerText(), '泌尿系统-总论及肾', '点击目录可打开第 29 讲解析');
  eq(await page.locator('.sex-btn.active').innerText(), '女性', '第 29 讲联动推荐成年女性参考模型');
  ok((await page.locator('.course-linked').innerText()).includes('泌尿系统') && (await page.locator('.course-linked').innerText()).includes('已隔离：肾'), '第 29 讲解析指出泌尿系统并隔离肾模型');
  eq(await page.locator('.course-points li').count(), 8, '第 29 讲展示 8 条肾与泌尿系统核心知识点');
  eq(await page.locator('.course-official').getAttribute('href'), 'https://www.bilibili.com/video/BV1S1QAY8Eqk/?p=29', '第 29 讲官方链接准确带 p=29');
  ok((await page.locator('.course-points').innerText()).includes('肾门结构排列') && (await page.locator('.course-pitfalls').innerText()).includes('静脉—动脉—肾盂'), '肾讲次包含肾蒂排列及易混提示');
  await shot(page, 'c02-course-p29.png');

  // 返回探索：保留隔离的肾，并在结构详情显示相关网课
  await page.locator('.course-actions .primary-button').click();
  await page.waitForTimeout(800);
  eq(await page.locator('main.mode-explore').count(), 1, '可从网课解析返回探索图谱');
  eq(await page.locator('.detail-title-wrap h2').innerText(), '肾', '返回探索后保留该讲隔离的代表结构');
  const relatedKidney = await page.locator('.detail-course').innerText();
  ok(relatedKidney.includes('霍琨网课') && relatedKidney.includes('第 29 讲') && relatedKidney.includes('泌尿系统-总论及肾'), '肾的结构详情显示相关网课第 29 讲');
  await shot(page, 'c03-detail-kidney-course.png');
  await page.locator('.detail-actions .ghost-button').click();
  await page.waitForTimeout(500);

  // 女性子宫 → 相关部位精讲第 33 讲 → 打开解析
  await page.locator('.search-trigger').click();
  await page.locator('.search-box input').fill('子宫');
  await page.waitForTimeout(300);
  await page.locator('.search-result').first().click();
  await page.waitForTimeout(1600);
  const relatedUterus = await page.locator('.detail-course').innerText();
  ok(relatedUterus.includes('第 33 讲') && relatedUterus.includes('女性生殖系统'), '子宫详情按部位匹配到第 33 讲女性生殖系统');
  await shot(page, 'c04-uterus-course-links.png');
  await page.locator('.detail-course-list button').first().click();
  await page.waitForTimeout(1700);
  eq(await page.locator('.course-head h2').innerText(), '女性生殖系统卵巢、输卵管和子宫', '从子宫详情可跳转到对应网课解析');
  ok((await page.locator('.course-linked').innerText()).includes('推荐女性参考模型') && (await page.locator('.course-linked').innerText()).includes('生殖系统'), '第 33 讲联动女性生殖系统模型');
  eq(await page.locator('.course-points li').count(), 8, '第 33 讲展示 8 条女性生殖系统核心知识点');
  eq(await page.locator('.course-official').getAttribute('href'), 'https://www.bilibili.com/video/BV1S1QAY8Eqk/?p=33', '第 33 讲官方链接准确带 p=33');
  await shot(page, 'c05-course-p33.png');

  // 男性呼吸讲次：切回男性模型并隔离右肺
  await page.locator('.course-item').filter({ hasText: '呼吸系统Ⅱ' }).click();
  await page.waitForFunction(() => !document.querySelector('.loading-screen'), { timeout: 60000 });
  await page.waitForTimeout(1900);
  eq(await page.locator('.course-head h2').innerText(), '呼吸系统Ⅱ', '点击目录可打开呼吸系统Ⅱ讲次解析');
  eq(await page.locator('.sex-btn.active').innerText(), '男性', '普通系统讲次联动推荐成年男性参考模型');
  ok((await page.locator('.course-linked').innerText()).includes('呼吸系统') && (await page.locator('.course-linked').innerText()).includes('已隔离：右肺'), '第 27 讲联动呼吸系统并隔离右肺');
  ok((await page.locator('.course-pitfalls').innerText()).includes('右主支气管') && (await page.locator('.course-points').innerText()).includes('气管隆嵴'), '第 27 讲包含左右主支气管鉴别与气管隆嵴定位');
  eq(await page.locator('.course-official').getAttribute('href'), 'https://www.bilibili.com/video/BV1S1QAY8Eqk/?p=27', '第 27 讲官方链接准确带 p=27');
  await shot(page, 'c06-course-p27.png');

  // 返回自测仍正常；课程解析不影响原有模式
  await modeBtn(page, '识图自测').click();
  await page.waitForSelector('.quiz-card .option');
  await page.waitForTimeout(1200);
  eq(await page.locator('.quiz-card .option').count(), 4, '从网课模式切到识图自测仍正常生成四选一题目');
  eq(errors.length, 0, '网课目录、解析、筛选、联动与返回探索全程无页面异常 / 本机资源失败');
  await context.close();
}

// ───────────────────────── 桌面端：复习进度与骨学相关部位 ─────────────────────────
console.log('\n[7] 复习进度 · 骨学相关部位卡片、掌握标记、持久化与重置');
{
  const { context, page, errors } = await makePage({ width: 1440, height: 900 });
  await boot(page);
  ok(await page.locator('.progress-trigger').isVisible(), '探索页顶部显示“复习进度”入口');
  ok((await page.locator('.sidebar-progress').innerText()).includes('骨 0/54 · 网课 0/59'), '侧栏初始进度为骨学 0/54、网课 0/59');
  const chooseBySearch = async (query) => {
    await page.locator('.search-trigger').click();
    await page.locator('.search-box input').fill(query);
    await page.waitForTimeout(300);
    await page.locator('.search-result').first().click();
    await page.waitForTimeout(1550);
  };
  const clearDetail = async () => { await page.locator('.detail-actions .ghost-button').click(); await page.waitForTimeout(400); };

  // 右肱骨：完整骨学信息卡与掌握标记
  await chooseBySearch('右肱骨');
  eq(await page.locator('.detail-title-wrap h2').innerText(), '右肱骨', '可选中具体骨骼“右肱骨”');
  eq(await page.locator('.bone-card').count(), 1, '选中骨骼后显示专属“骨学详解”信息卡');
  const humerusText = await page.locator('.bone-card').innerText();
  for (const term of ['骨性标志与相关部位', '肌肉、肌腱与韧带附着', '穿行血管神经、关节与毗邻', '高频临床与复习提示', '外科颈', '桡神经沟', '三角肌粗隆', '腋神经', '垂腕', '内上髁']) ok(humerusText.includes(term), `肱骨信息卡展示“${term}”等相关内容`);
  eq(await page.locator('.bone-landmark').count(), 7, '肱骨卡列出 7 组骨性标志与相关内容');
  eq(await page.locator('.bone-list.attachments li').count(), 3, '肱骨卡列出 3 组肌肉/肌腱/韧带附着');
  eq(await page.locator('.bone-block.clinical li').count(), 4, '肱骨卡列出 4 条临床与复习提示');
  eq(await page.locator('.mastery-button').getAttribute('aria-pressed'), 'false', '初始未标记骨型掌握');
  ok((await page.locator('.mastery-button').innerText()).includes('标记这块骨已掌握'), '骨学详情提供“标记这块骨已掌握”按钮');
  await shot(page, 'v14-01-humerus-bone-card.png');
  await page.locator('.mastery-button').click();
  await page.waitForTimeout(350);
  eq(await page.locator('.mastery-button').getAttribute('aria-pressed'), 'true', '点击后肱骨标记为已掌握');
  ok((await page.locator('.sidebar-progress').innerText()).includes('骨 1/54'), '掌握标记实时更新侧栏骨学进度');
  const savedAfterBone = await page.evaluate(() => JSON.parse(localStorage.getItem('anatomy-review-lab:v1:progress')));
  ok(savedAfterBone.masteredBones.humerus > 0 && savedAfterBone.viewedBones.humerus > 0, '已掌握骨型与已查看骨型写入 localStorage 进度记录');
  await clearDetail();

  // 同骨型共享掌握状态：右第5肋与左第5肋
  await chooseBySearch('右侧第5肋');
  ok((await page.locator('.bone-card').innerText()).includes('肋沟') && (await page.locator('.bone-card').innerText()).includes('肋间后静脉、动脉和神经'), '右侧第5肋显示肋骨肋沟、肋间血管神经及附着信息');
  ok((await page.locator('.bone-tag').innerText()).includes('典型肋'), '第5肋归入典型肋骨型卡');
  await page.locator('.mastery-button').click(); await page.waitForTimeout(300);
  eq(await page.locator('.mastery-button').getAttribute('aria-pressed'), 'true', '右侧第5肋可标记为已掌握');
  await clearDetail();
  await chooseBySearch('左侧第5肋');
  eq(await page.locator('.mastery-button').getAttribute('aria-pressed'), 'true', '左侧第5肋与右侧共享同一骨型掌握进度');
  ok((await page.locator('.mastery-button').innerText()).includes('骨学进度 2/54'), '左右第5肋只计为 1 类骨型，共掌握 2 类');
  await clearDetail();

  // 下肢长骨与短骨/跗骨代表
  await chooseBySearch('右股骨');
  const femurText = await page.locator('.bone-card').innerText();
  ok(femurText.includes('股骨颈') && femurText.includes('颈干角') && femurText.includes('大转子') && femurText.includes('小转子'), '股骨卡展示股骨头颈、大小转子等骨性标志及相关结构');
  ok(femurText.includes('股骨头缺血坏死') && femurText.includes('腘动脉'), '股骨卡展示缺血坏死、腘动脉毗邻等临床/血管神经关系');
  await shot(page, 'v14-02-femur-bone-card.png');
  await clearDetail();
  await chooseBySearch('右手舟骨');
  const scaphoidText = await page.locator('.bone-card').innerText();
  ok(scaphoidText.includes('舟骨结节') && scaphoidText.includes('舟骨腰部') && scaphoidText.includes('鼻烟窝') && scaphoidText.includes('缺血坏死'), '手舟骨卡展示舟骨结节、腰部、鼻烟窝与缺血坏死风险');
  await clearDetail();
  await chooseBySearch('右跟骨');
  const calcaneusText = await page.locator('.bone-card').innerText();
  ok(calcaneusText.includes('载距突') && calcaneusText.includes('跟骨结节') && calcaneusText.includes('Böhler') && calcaneusText.includes('跟腱'), '跟骨卡展示跟骨结节、载距突、跟腱及 Böhler 角');
  await clearDetail();

  // 进度总览：汇总浏览、掌握、网课和连续日期活动
  await page.locator('.progress-trigger').click();
  await page.waitForTimeout(650);
  eq(await page.locator('.progress-head h2').innerText(), '学习进度总览', '顶部入口打开“学习进度总览”面板');
  let summary = (await page.locator('.progress-summary').innerText()).replace(/\s+/g, ' ');
  ok(summary.includes('0%') && summary.includes('0 / 59 讲'), '总览显示初始网课完成 0/59 讲');
  ok(summary.includes('骨学掌握') && summary.includes('2 / 54 骨型') && summary.includes('已查看 5 骨型'), '总览显示已掌握 2/54 骨型、已查看 5 骨型');
  const browsedTile = (await page.locator('.progress-stat.plain').first().innerText()).replace(/\s+/g, ' ');
  ok(browsedTile.includes('已浏览结构 · 去重') && browsedTile.startsWith('6 '), '总览显示去重已浏览结构 6 个（左右第5肋分别计数）');
  const nextButtons = await page.locator('.progress-next').allInnerTexts();
  ok(nextButtons[0].includes('继续第 1 讲') && nextButtons[1].includes('学习下一块：额骨'), '总览为网课和骨学分别给出下一步建议');
  eq(await page.locator('.activity-col').count(), 7, '“最近7天”显示 7 天活动柱');
  ok((await page.locator('.activity-col.today').getAttribute('title')).includes('浏览结构 6 次，学习讲次 0 次'), '今日活动统计正确记录 6 次结构浏览');
  await shot(page, 'v14-03-progress-dashboard.png');

  // 从进度面板直接学习下一块骨：额骨
  await page.locator('.progress-next.warm').click();
  await page.waitForTimeout(1600);
  eq(await page.locator('.detail-title-wrap h2').innerText(), '额骨', '“学习下一块”直接隔离并打开额骨详情');
  const frontalText = await page.locator('.bone-card').innerText();
  ok(frontalText.includes('眉弓') && frontalText.includes('眶上切迹') && frontalText.includes('额窦') && frontalText.includes('颅前窝'), '额骨卡展示眉弓、眶上孔、额窦及其颅前窝/鼻旁窦联系');
  await page.locator('.mastery-button').click(); await page.waitForTimeout(300);
  await page.locator('.progress-trigger').click(); await page.waitForTimeout(500);
  ok((await page.locator('.progress-next.warm').innerText()).includes('学习下一块：顶骨'), '掌握额骨后下一块建议自动推进为顶骨');

  // 从总览继续第1讲；标记完成第1、2讲
  await page.locator('.progress-next').first().click();
  await page.waitForTimeout(1700);
  eq(await page.locator('.course-head h2').innerText(), '解剖学绪论', '总览“继续第1讲”直接进入对应网课解析');
  eq(await page.locator('.course-done-btn').getAttribute('aria-pressed'), 'false', '第1讲初始为待复习');
  await page.locator('.course-done-btn').click(); await page.waitForTimeout(350);
  eq(await page.locator('.course-done-btn').getAttribute('aria-pressed'), 'true', '第1讲可标记为已复习完成');
  eq(await page.locator('.course-done-btn small').innerText(), '1/59', '完成按钮显示网课完成数 1/59');
  ok((await page.locator('.course-progress-pill').innerText()).includes('本讲已完成'), '已完成的讲次在卡片顶部显示状态');
  await page.locator('.course-item').filter({ hasText: '骨学-总论' }).click();
  await page.waitForTimeout(1500);
  eq(await page.locator('.course-head h2').innerText(), '骨学-总论', '可切换到第2讲骨学总论');
  await page.locator('.course-done-btn').click(); await page.waitForTimeout(350);
  eq(await page.locator('.course-done-btn small').innerText(), '2/59', '第2讲完成后网课完成数变为 2/59');
  await shot(page, 'v14-04-course-completed.png');
  const savedAfterCourse = await page.evaluate(() => JSON.parse(localStorage.getItem('anatomy-review-lab:v1:progress')));
  ok(savedAfterCourse.completedEpisodes.join(',') === '1,2', '已完成讲次 [1,2] 持久化到 localStorage');
  ok(savedAfterCourse.visitedEpisodes['1'] > 0 && savedAfterCourse.visitedEpisodes['2'] > 0, '打开过的网课讲次记录在进度中');
  ok(savedAfterCourse.masteredBones.humerus > 0 && savedAfterCourse.masteredBones['rib-typical'] > 0 && savedAfterCourse.masteredBones['frontal-bone'] > 0, '三类已掌握骨型均保存在进度中');

  // 网课与骨学统计聚合、章节进度、今日活动
  await page.locator('.progress-trigger').click(); await page.waitForTimeout(650);
  summary = (await page.locator('.progress-summary').innerText()).replace(/\s+/g, ' ');
  ok(summary.includes('3%') && summary.includes('2 / 59 讲') && summary.includes('已打开 2 讲'), '总览实时汇总网课完成 2/59、已打开 2 讲');
  ok(summary.includes('6%') && summary.includes('3 / 54 骨型') && summary.includes('已查看 6 骨型'), '总览实时汇总骨学掌握 3/54、已查看 6 骨型');
  const browsedTileFinal = (await page.locator('.progress-stat.plain').first().innerText()).replace(/\s+/g, ' ');
  ok(browsedTileFinal.includes('已浏览结构 · 去重') && browsedTileFinal.startsWith('7 '), '总览实时汇总去重已浏览结构 7 个');
  const chapterText = await page.locator('.chapter-progress').innerText();
  const introChapter = page.locator('.chapter-progress-item').filter({ hasText: '绪论' });
  const boneChapter = page.locator('.chapter-progress-item').filter({ hasText: '骨学' });
  ok((await introChapter.innerText()).replace(/\s+/g, ' ').includes('1/1'), '章节进度显示绪论 1/1 完成');
  ok((await boneChapter.innerText()).replace(/\s+/g, ' ').includes('1/7'), '章节进度显示骨学 1/7 完成');
  ok(chapterText.includes('泌尿系统') && chapterText.includes('0/2'), '章节进度同时列出未开始的泌尿系统 0/2');
  const todayActivity = await page.locator('.activity-col.today').getAttribute('title');
  ok(todayActivity.includes('浏览结构 7 次，学习讲次 2 次'), '今日活动记录 7 次结构浏览与 2 次讲次学习');
  ok((await page.locator('.progress-panel').nth(2).innerText()).includes('识图自测') && (await page.locator('.progress-panel').nth(2).innerText()).includes('理论自测'), '总览保留识图/理论自测累计与错题统计模块');
  await shot(page, 'v14-05-progress-filled.png');
  await page.locator('.progress-head .icon-btn').click(); await page.waitForTimeout(300);

  // 刷新后进度保留
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.left-panel .system-list', { timeout: 30000 });
  await page.waitForFunction(() => !document.querySelector('.loading-screen'), { timeout: 60000 });
  await page.waitForTimeout(900);
  ok((await page.locator('.sidebar-progress').innerText()).includes('骨 3/54 · 网课 2/59'), '刷新页面后侧栏仍显示骨学 3/54、网课 2/59');
  await page.locator('.progress-trigger').click(); await page.waitForTimeout(500);
  summary = (await page.locator('.progress-summary').innerText()).replace(/\s+/g, ' ');
  ok(summary.includes('2 / 59 讲') && summary.includes('3 / 54 骨型'), '刷新后总览仍恢复网课完成数与骨型掌握数');
  ok((await page.locator('.bone-mastered-list').innerText()).includes('额骨') && (await page.locator('.bone-mastered-list').innerText()).includes('肱骨') && (await page.locator('.bone-mastered-list').innerText()).includes('典型肋'), '刷新后已掌握骨名清单保留');
  await shot(page, 'v14-06-progress-after-reload.png');

  // 二次确认：取消保留；确认后仅清空复习进度
  await page.locator('.progress-reset-btn').click(); await page.waitForTimeout(200);
  ok((await page.locator('.progress-confirm').innerText()).includes('仅清空浏览、掌握标记和网课完成记录'), '清空前要求二次确认并说明清空范围');
  await page.locator('.progress-confirm .ghost-btn').click(); await page.waitForTimeout(200);
  eq(await page.locator('.progress-confirm').count(), 0, '取消清空后退出确认状态');
  ok((await page.locator('.progress-summary').innerText()).replace(/\s+/g, ' ').includes('2 / 59 讲'), '取消清空后原有进度仍保留');
  await page.locator('.progress-reset-btn').click(); await page.waitForTimeout(150);
  await page.locator('.danger-btn').click(); await page.waitForTimeout(500);
  summary = (await page.locator('.progress-summary').innerText()).replace(/\s+/g, ' ');
  ok(summary.includes('0 / 59 讲') && summary.includes('0 / 54 骨型') && summary.includes('—'), '确认清空后网课、骨学、结构掌握与自测正确率归零');
  eq(await page.locator('.bone-mastered-list').innerText().then(t => t.includes('还没有标记')), true, '清空后已掌握骨名清单恢复为空提示');
  const savedAfterReset = await page.evaluate(() => JSON.parse(localStorage.getItem('anatomy-review-lab:v1:progress')));
  ok(savedAfterReset.completedEpisodes.length === 0 && Object.keys(savedAfterReset.masteredBones).length === 0 && Object.keys(savedAfterReset.viewedStructures).length === 0 && Object.keys(savedAfterReset.daily).length === 0, '清空后的进度状态同步写入 localStorage');
  await page.locator('.progress-head .icon-btn').click(); await page.waitForTimeout(250);
  ok((await page.locator('.sidebar-progress').innerText()).includes('骨 0/54 · 网课 0/59'), '关闭总览后侧栏进度恢复 0/54、0/59');
  eq(errors.length, 0, '骨学信息卡与复习进度全流程无页面异常 / 本机资源失败');
  await context.close();
}

// ───────────────────────── 移动端：复习进度与骨学详情 ─────────────────────────
console.log('\n[8] 移动端 · 骨学详情卡与复习进度面板');
{
  const { context, page, errors } = await makePage({ width: 390, height: 844 }, true);
  await boot(page);
  eq(await page.locator('.top-actions .top-btn').count(), 4, '移动端探索页右上显示搜索、复习进度、公益支持、关于四个图标按钮');
  const topActions = await page.locator('.top-actions').boundingBox();
  const brand = await page.locator('.identity').boundingBox();
  ok(topActions && brand && topActions.x >= brand.x + brand.width && topActions.x + topActions.width <= 390, '移动端右上四个工具按钮不与品牌区重叠且位于视口内');
  ok(await page.locator('.progress-trigger').isVisible(), '移动端保留复习进度图标入口');
  ok(await page.locator('.support-trigger').isVisible(), '移动端保留公益支持 / 赞赏码入口');
  await page.locator('.search-trigger').click();
  await page.locator('.search-box input').fill('右股骨');
  await page.waitForTimeout(300);
  await page.locator('.search-result').first().click();
  await page.waitForTimeout(1600);
  eq(await page.locator('.detail-title-wrap h2').innerText(), '右股骨', '移动端可打开右股骨详情');
  ok(await page.locator('.bone-card').isVisible(), '移动端骨学相关部位信息卡可见');
  const masteryBox = await page.locator('.mastery-button').boundingBox();
  ok(masteryBox && masteryBox.x >= 0 && masteryBox.x + masteryBox.width <= 390 && masteryBox.y >= 0 && masteryBox.y + masteryBox.height <= 844, '移动端骨学掌握按钮完整位于视口内');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '移动端骨学详情无横向溢出');
  await page.locator('.mastery-button').click(); await page.waitForTimeout(300);
  eq(await page.locator('.mastery-button').getAttribute('aria-pressed'), 'true', '移动端可标记骨型已掌握');
  await shot(page, 'v14-m07-mobile-bone-card.png');
  await page.locator('.progress-trigger').click(); await page.waitForTimeout(650);
  eq(await page.locator('.progress-head h2').innerText(), '学习进度总览', '移动端打开复习进度总览');
  const cardBox = await page.locator('.progress-card').boundingBox();
  ok(cardBox && cardBox.x >= 0 && cardBox.x + cardBox.width <= 390 && cardBox.y >= 0 && cardBox.y + cardBox.height <= 844, '移动端总览弹层完全位于 390×844 视口内');
  const progressBody = await page.locator('.progress-body').evaluate(el => ({ client: el.clientHeight, scroll: el.scrollHeight }));
  ok(progressBody.scroll > progressBody.client, '移动端长进度面板在卡片内部滚动');
  ok((await page.locator('.progress-summary').innerText()).replace(/\s+/g, ' ').includes('1 / 54 骨型'), '移动端总览显示已掌握 1/54 骨型');
  await shot(page, 'v14-m08-mobile-progress-top.png');
  await page.locator('.progress-body').evaluate(el => el.scrollTo({ top: el.scrollHeight, behavior: 'instant' }));
  await page.waitForTimeout(350);
  ok(await page.locator('.activity-chart').isVisible(), '移动端滚动后可见最近七天学习活动图');
  await shot(page, 'v14-m09-mobile-progress-bottom.png');
  await page.locator('.progress-head .icon-btn').click(); await page.waitForTimeout(300);
  await page.locator('.menu-button').click(); await page.waitForTimeout(550);
  ok(await page.locator('.sidebar-progress').isVisible(), '移动端抽屉底部提供复习进度快捷入口');
  ok((await page.locator('.sidebar-progress').innerText()).includes('骨 1/54 · 网课 0/59'), '移动端抽屉显示当前骨学与网课进度');
  await page.locator('.sidebar-progress').click(); await page.waitForTimeout(550);
  eq(await page.locator('.left-panel.open').count(), 0, '从移动端抽屉打开进度后抽屉自动收起');
  eq(await page.locator('.progress-head h2').innerText(), '学习进度总览', '移动端抽屉入口同样可打开进度总览');
  await page.locator('.progress-head .icon-btn').click();
  eq(errors.length, 0, '移动端骨学信息卡与进度面板全程无页面异常 / 本机资源失败');
  await context.close();
}

// ───────────────────────── 平板：竖屏与横屏自适应、PWA 元数据 ─────────────────────────
console.log('\n[9] 平板端 · 竖屏/横屏布局、触控抽屉、详情卡片与 PWA');
{
  const { context, page, errors } = await makePage({ width: 820, height: 1180 }, true);
  await boot(page);
  const box = async (selector) => await page.locator(selector).boundingBox();
  const overlap = (a, b) => !!(a && b && a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y);
  ok(await page.locator('.menu-button').isVisible(), 'iPad Air 竖屏（820×1180）使用触控抽屉导航');
  ok(await page.locator('.progress-trigger').isVisible() && await page.locator('.support-trigger').isVisible(), '平板顶部显示搜索、复习进度、公益支持、关于四个工具图标');
  const navP = await box('.mode-switch'), idP = await box('.identity'), actP = await box('.top-actions');
  ok(!overlap(navP, idP) && !overlap(navP, actP), '平板竖屏顶部品牌、六个模式按钮、右侧工具图标互不重叠');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '平板竖屏无横向溢出');
  const dockP = await box('.bottom-dock'), capP = await box('.scene-caption');
  ok(dockP && Math.abs((dockP.x + dockP.width / 2) - 410) < 2, '平板竖屏底部模型控制坞水平居中');
  ok(capP && dockP && capP.y + capP.height <= dockP.y, '平板竖屏模型来源说明与底部控制坞不重叠');
  await shot(page, 'v15-tablet-portrait.png');
  // PWA / 主屏幕安装元数据
  const manifestInfo = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    const res = await fetch(link.getAttribute('href'));
    const manifest = await res.json();
    const statuses = await Promise.all(manifest.icons.map(async icon => (await fetch(icon.src)).status));
    const apple = document.querySelector('link[rel="apple-touch-icon"]');
    return { href: link.getAttribute('href'), status: res.status, manifest, statuses, apple: apple?.getAttribute('href'), theme: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'), viewport: document.querySelector('meta[name="viewport"]')?.getAttribute('content') };
  });
  eq(manifestInfo.status, 200, 'PWA 清单可通过网站相对路径读取');
  eq(manifestInfo.manifest.name, '解剖复习室 · 3D 系统解剖学', 'PWA 名称正确');
  eq(manifestInfo.manifest.display, 'standalone', 'PWA 支持添加到主屏幕后独立窗口显示');
  eq(manifestInfo.manifest.start_url, './', 'PWA 起始地址为相对路径，适配任意子路径托管');
  eq(manifestInfo.manifest.icons.length, 3, 'PWA 提供 192、512 与 maskable 三种图标');
  ok(manifestInfo.statuses.every(s => s === 200), 'PWA 全部图标可正常加载');
  eq(manifestInfo.apple, './icons/apple-touch-icon.png', '提供 iOS 主屏幕触控图标');
  ok(manifestInfo.viewport.includes('viewport-fit=cover'), 'viewport 适配刘海屏/安全区');
  ok(manifestInfo.theme.includes('#0b2322'), '浏览器状态栏主题色与界面一致');
  // 公益支持弹窗：平板采用左文右码双栏
  await page.locator('.support-trigger').click();
  await page.waitForSelector('.support-card', { timeout: 5000 });
  await page.waitForTimeout(800);
  const supportP = await box('.support-card'), supportCopyP = await box('.support-copy'), supportCodeP = await box('.support-code-col');
  ok(supportP && supportP.x >= 0 && supportP.y >= 0 && supportP.x + supportP.width <= 820 && supportP.y + supportP.height <= 1180, '平板竖屏公益支持弹窗完整位于视口内');
  ok(supportCopyP && supportCodeP && supportCodeP.x > supportCopyP.x + supportCopyP.width - 1 && Math.abs(supportCopyP.y - supportCodeP.y) < 2, '平板竖屏公益支持采用左文右码双栏布局');
  ok(await page.locator('.support-qr img').evaluate(img => img.complete && img.naturalWidth === 516 && img.naturalHeight === 516), '平板端赞赏码图片真实加载（516×516）');
  await page.locator('.support-head .icon-btn').click();
  await page.waitForTimeout(350);
  // 竖屏详情：底部右侧卡片，模型位于其上方
  await page.locator('.search-trigger').click();
  await page.locator('.search-box input').fill('右肱骨');
  await page.waitForTimeout(300);
  await page.locator('.search-result').first().click();
  await page.waitForTimeout(1700);
  const detailP = await box('.detail-sheet');
  ok(detailP && detailP.x >= 0 && detailP.x + detailP.width <= 820 && detailP.y >= 0 && detailP.y + detailP.height <= 1180, '平板竖屏右肱骨详情卡完整位于视口内');
  ok(detailP.width >= 420 && detailP.width <= 450 && detailP.x > 300, '平板竖屏详情采用右侧宽卡片，保留左侧模型观察区');
  ok(await page.locator('.bone-card').isVisible(), '平板竖屏骨学相关部位卡可正常滚动阅读');
  await shot(page, 'v15-tablet-portrait-detail.png');
  await page.locator('.detail-head .icon-btn').click(); await page.waitForTimeout(400);
  // 抽屉
  await page.locator('.menu-button').click(); await page.waitForTimeout(650);
  const drawerP = await box('.left-panel');
  ok((await page.locator('.left-panel').evaluate(el => getComputedStyle(el).opacity)) === '1', '平板竖屏点击菜单后图层抽屉正常打开');
  ok(drawerP && drawerP.x >= 0 && drawerP.x + drawerP.width <= 820 && drawerP.y >= 100 && drawerP.y + drawerP.height <= 1180, '平板竖屏抽屉完整位于视口内');
  ok((await page.locator('.left-panel').innerText()).includes('复习进度') || await page.locator('.sidebar-progress').isVisible(), '平板抽屉保留复习进度入口');
  await shot(page, 'v15-tablet-portrait-drawer.png');
  eq(errors.length, 0, '平板竖屏加载、详情、抽屉与 PWA 元数据无异常');
  await context.close();
}
{
  const { context, page, errors } = await makePage({ width: 1024, height: 768 }, true);
  await boot(page);
  const box = async (selector) => await page.locator(selector).boundingBox();
  ok(await page.locator('.menu-button').isVisible(), 'iPad 横屏（1024×768）使用触控抽屉导航');
  await shot(page, 'v15-tablet-landscape.png');
  await page.locator('.search-trigger').click();
  await page.locator('.search-box input').fill('右股骨');
  await page.waitForTimeout(300);
  await page.locator('.search-result').first().click();
  await page.waitForTimeout(1700);
  const detailL = await box('.detail-sheet');
  ok(detailL && detailL.x >= 0 && detailL.x + detailL.width <= 1024 && detailL.y >= 110 && detailL.y + detailL.height <= 768, '平板横屏详情固定在右侧且完整位于视口内');
  ok(Math.abs(detailL.width - 440) < 1 && detailL.x >= 540, '平板横屏使用右侧全高解析栏，左侧保留完整模型区域');
  ok(await page.locator('.bone-card').isVisible(), '平板横屏右股骨骨学卡正常显示');
  ok(detailL.y <= 125 && detailL.y + detailL.height >= 740, '平板横屏右侧详情充分利用可用高度');
  await shot(page, 'v15-tablet-landscape-detail.png');
  eq(errors.length, 0, '平板横屏加载与骨学详情无异常');
  await context.close();
}

// ───────────────────────── 骨面指引：三维编号标注与骨学卡联动 ─────────────────────────
console.log('\n[10] 骨面指引 · 胫骨/股骨编号映射、点击联动、背面隐藏、旋转显示与移动端防重叠');
{
  const { context, page, errors } = await makePage({ width: 1440, height: 900 });
  await boot(page);
  await page.locator('.search-trigger').click();
  await page.locator('.search-box input').fill('左胫骨');
  await page.waitForTimeout(300);
  await page.locator('.search-result').first().click();
  await page.waitForTimeout(1800);
  eq(await page.locator('.detail-title-wrap h2').innerText(), '左胫骨', '骨面指引测试选中左胫骨');
  eq(await page.locator('.bone-pin').count(), 5, '左胫骨在骨面上生成 5 个编号指引');
  const tibiaPins = await page.locator('.bone-pin').evaluateAll(els => els.map(el => ({ landmark: el.getAttribute('data-landmark'), label: el.getAttribute('aria-label'), backface: el.classList.contains('backface'), no: el.querySelector('.bone-pin-no')?.textContent })));
  ok(tibiaPins[0].label.includes('内、外侧髁与髁间隆起') && tibiaPins[0].no === '1', '胫骨1号点映射内、外侧髁与髁间隆起');
  ok(tibiaPins[1].label.includes('胫骨粗隆') && tibiaPins[1].no === '2', '胫骨2号点映射胫骨粗隆');
  ok(tibiaPins[2].label.includes('胫骨前缘') && tibiaPins[3].label.includes('骨间缘') && tibiaPins[4].label.includes('内踝'), '胫骨3/4/5号点分别映射前缘、骨间缘与内踝');
  ok(tibiaPins.filter(p => !p.backface).length >= 4, '默认视角至少4个胫骨标志点朝向镜头可见');
  eq(await page.locator('.bone-pin.backface').count(), 1, '默认视角背向镜头的骨间缘点位自动隐藏');
  ok((await page.locator('.bone-guide-toggle').innerText()).includes('骨面指引 · 开') && await page.locator('.bone-guide-toggle').getAttribute('aria-pressed') === 'true', '骨学卡显示骨面指引开启状态');
  ok((await page.locator('.bone-guide-hint').innerText()).includes('骨面编号 = 下方标志编号') && (await page.locator('.bone-guide-hint').innerText()).includes('已标出 5 个'), '骨面指引说明编号与右侧标志一一对应');
  eq((await page.locator('.bone-landmark.has-pin .landmark-pin-no').allInnerTexts()).join(','), '1,2,3,4,5', '右侧骨学卡的5个标志带相同编号徽章');
  await shot(page, 'v16-01-tibia-guide.png');

  // 点击骨面圆点 → 右侧滚动并高亮对应文字 + 显示解析气泡
  await page.locator('.bone-pin[data-landmark="1"]').click();
  await page.waitForTimeout(750);
  eq(await page.locator('.bone-pin.active').getAttribute('data-landmark'), '1', '点击骨面2号圆点后该点高亮');
  ok((await page.locator('.bone-pin.active .bone-pin-tip').innerText()).includes('胫骨粗隆') && (await page.locator('.bone-pin.active .bone-pin-tip').innerText()).includes('髌韧带'), '骨面2号点的气泡显示标志名与相关说明');
  eq(await page.locator('.bone-pin.active .bone-pin-tip').evaluate(el => getComputedStyle(el).visibility), 'visible', '选中骨面点的解析气泡可见');
  const activeRow = page.locator('.bone-landmark.active');
  eq(await activeRow.count(), 1, '右侧骨学卡同步高亮对应条目');
  ok((await activeRow.innerText()).includes('胫骨粗隆') && (await activeRow.innerText()).includes('髌韧带'), '高亮条目正是胫骨粗隆及其中文解析');
  await shot(page, 'v16-02-tibia-pin-active.png');

  // 点击右侧另一条带编号的标志 → 对应骨面点切换高亮
  await page.locator('.bone-landmark[data-landmark-index="4"]').click();
  await page.waitForTimeout(750);
  eq(await page.locator('.bone-pin.active').getAttribute('data-landmark'), '4', '点击右侧“内踝”条目联动骨面5号点高亮');
  ok((await page.locator('.bone-landmark.active').innerText()).includes('内踝') && (await page.locator('.bone-pin.active .bone-pin-no').innerText()) === '5', '文字与骨面编号5保持双向对应');

  // 开关指引
  await page.locator('.bone-guide-toggle').click();
  await page.waitForTimeout(550);
  eq(await page.locator('.bone-guide-toggle').getAttribute('aria-pressed'), 'false', '点击“骨面指引”可关闭标注');
  eq(await page.locator('.bone-guide-hint').count(), 0, '关闭后骨学说明提示同步收起');
  eq(await page.locator('.bone-pin:visible').count(), 0, '关闭后骨面编号标记全部隐藏');
  ok((await page.locator('.bone-guide-toggle').innerText()).includes('骨面指引 · 关'), '按钮文字切换为关闭状态');
  await page.locator('.bone-guide-toggle').click();
  await page.waitForTimeout(700);
  eq(await page.locator('.bone-guide-toggle').getAttribute('aria-pressed'), 'true', '再次点击可重新开启骨面指引');
  ok(await page.locator('.bone-pin:visible').count() >= 4, '重新开启后朝向镜头的骨面标记恢复显示');

  // 真实拖动旋转：转到另一面，原先背向的4号点出现
  let revealed = false;
  for (let step = 0; step < 6; step++) {
    await page.mouse.move(735, 430);
    await page.mouse.down();
    await page.mouse.move(825, 430, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(450);
    if (await page.locator('.bone-pin[data-landmark="3"]:not(.backface)').count()) { revealed = true; break; }
  }
  ok(revealed, '拖动旋转到back面后，原先隐藏的胫骨骨间缘4号点变为可见');
  ok(await page.locator('.bone-pin:not(.backface)').count() >= 2, '旋转过程中始终只显示朝向镜头的骨面标志');
  await shot(page, 'v16-03-tibia-rotated-back.png');

  // 其他骨型与非骨结构
  await page.locator('.detail-head .icon-btn').click(); await page.waitForTimeout(350);
  await page.locator('.search-trigger').click();
  await page.locator('.search-box input').fill('右肱骨');
  await page.waitForTimeout(300);
  await page.locator('.search-result').first().click();
  await page.waitForTimeout(1600);
  eq(await page.locator('.bone-pin').count(), 7, '右肱骨生成7个骨面标志点');
  ok((await page.locator('.bone-pin[data-landmark="4"]').getAttribute('aria-label')).includes('桡神经沟'), '肱骨4号点映射桡神经沟');
  ok((await page.locator('.bone-pin:not(.backface)').count()) >= 4, '右肱骨默认视角至少4个前/侧面标志可见');
  await shot(page, 'v16-04-humerus-guide.png');
  await page.locator('.detail-head .icon-btn').click(); await page.waitForTimeout(350);
  await page.locator('.search-trigger').click();
  await page.locator('.search-box input').fill('心脏');
  await page.waitForTimeout(300);
  await page.locator('.search-result').first().click();
  await page.waitForTimeout(1300);
  eq(await page.locator('.bone-pin').count(), 0, '心脏等非骨结构不显示骨面编号');
  eq(await page.locator('.bone-guide-toggle').count(), 0, '非骨结构不显示骨面指引开关');
  eq(errors.length, 0, '桌面骨面指引投影、点击联动、开关与旋转显隐无页面异常');
  await context.close();
}
{
  const { context, page, errors } = await makePage({ width: 390, height: 844 }, true);
  await boot(page);
  await page.locator('.search-trigger').click();
  await page.locator('.search-box input').fill('右股骨');
  await page.waitForTimeout(300);
  await page.locator('.search-result').first().click();
  await page.waitForTimeout(1800);
  eq(await page.locator('.bone-pin').count(), 6, '手机端右股骨生成6个骨面标志点');
  const mobilePins = await page.locator('.bone-pin').evaluateAll(els => els.map(el => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, back: el.classList.contains('backface'), leader: el.classList.contains('has-leader'), landmark: el.getAttribute('data-landmark') }; }));
  const frontPins = mobilePins.filter(p => !p.back);
  let minDistance = Infinity;
  for (let i = 0; i < frontPins.length; i++) for (let j = i + 1; j < frontPins.length; j++) minDistance = Math.min(minDistance, Math.hypot(frontPins[i].x - frontPins[j].x, frontPins[i].y - frontPins[j].y));
  ok(frontPins.length >= 5 && minDistance >= 28, `手机端6个骨面点自动外展防重叠（最小中心间距 ${minDistance.toFixed(1)}px ≥ 28px）`);
  ok(frontPins.every(p => p.x >= 12 && p.x <= 378 && p.y >= 112 && p.y <= 430), '手机构建的骨面圆点全部位于模型观察区、未溢出屏幕');
  const leaderCount = await page.locator('.bone-pin-lines line').evaluateAll(lines => lines.filter(l => l.style.display !== 'none').length);
  ok(leaderCount >= 2, '手机端拥挤的骨面点自动绘制指向真实骨面锚点的引线');
  ok(frontPins.some(p => p.leader), '发生外展的圆点带引线标记');
  await shot(page, 'v16-m01-phone-guide.png');
  await page.locator('.bone-pin[data-landmark="1"]').click();
  await page.waitForTimeout(750);
  eq(await page.locator('.bone-pin.active').getAttribute('data-landmark'), '1', '手机端可点选骨面2号点');
  ok((await page.locator('.bone-landmark.active').innerText()).includes('股骨颈与颈干角'), '手机端点选骨面圆点后右侧条目联动高亮');
  const tip = await page.locator('.bone-pin.active .bone-pin-tip').boundingBox();
  ok(tip && tip.x >= 0 && tip.x + tip.width <= 390 && tip.y >= 0 && tip.y + tip.height <= 844, '手机端选中圆点的解析气泡完整位于视口内');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '手机端骨面指引与解析气泡不引起横向溢出');
  await shot(page, 'v16-m02-phone-guide-active.png');
  eq(errors.length, 0, '手机端骨面指引、碰撞避让与联动无页面异常');
  await context.close();
}

// ───────────────────────── 公益支持：自愿赞赏码、免责声明与移动端适配 ─────────────────────────
console.log('\n[11] 公益支持 · 赞赏码弹窗、关于入口、键盘/遮罩关闭、下载与手机布局');
{
  const { context, page, errors } = await makePage({ width: 1440, height: 900 });
  await boot(page);
  eq(await page.locator('.top-actions .top-btn').count(), 4, '桌面探索页顶部显示搜索、进度、公益支持、关于四个入口');
  eq(await page.locator('.support-trigger').getAttribute('aria-label'), '公益支持 · 打开赞赏码', '顶部公益支持入口有无障碍名称');
  const requests = [];
  page.on('request', r => requests.push(r.url()));
  const urlBefore = page.url();
  await page.locator('.support-trigger').click();
  await page.waitForSelector('.support-card', { timeout: 5000 });
  await page.waitForTimeout(950);
  eq(await page.locator('.support-card').getAttribute('role'), 'dialog', '公益支持以模态对话框展示');
  eq(await page.locator('.support-card').getAttribute('aria-modal'), 'true', '公益支持弹窗声明模态属性');
  eq(await page.locator('.support-card').getAttribute('aria-labelledby'), 'support-dialog-title', '公益支持弹窗关联标题');
  ok((await page.locator('#support-dialog-title').innerText()).includes('自愿赞赏，支持免费学习工具'), '标题明确是自愿赞赏而非强制付费');
  const supportText = await page.locator('.support-card').innerText();
  ok(supportText.includes('公益支持 · 微信赞赏码') && supportText.includes('利用业余时间整理开发'), '说明公益支持性质与项目维护用途');
  ok(supportText.includes('赞赏完全自愿') && supportText.includes('不设金额门槛') && supportText.includes('全部功能'), '明确赞赏自愿、不设门槛且不解锁收费功能');
  ok(supportText.includes('不收集支付信息') && supportText.includes('不接入支付接口') && supportText.includes('不记录金额'), '明确赞赏不经过应用、不收集支付信息');
  ok(supportText.includes('不是公益募捐或慈善募捐') && supportText.includes('不提供捐赠票据'), '明确个人赞赏不是公益募捐、不提供捐赠票据');
  ok(supportText.includes('款项用于项目维护') && supportText.includes('免费内容更新'), '说明赞赏用于项目维护与免费内容更新');
  eq(page.url(), urlBefore, '打开赞赏弹窗不跳转或劫持当前学习页面');
  ok(requests.length === 0 || requests.every(u => new URL(u).origin === BASE_ORIGIN), '打开弹窗只读取本站静态图片，不调用第三方支付接口');
  const qrInfo = await page.locator('.support-qr img').evaluate(img => ({ complete: img.complete, nw: img.naturalWidth, nh: img.naturalHeight, src: img.getAttribute('src'), alt: img.getAttribute('alt'), w: img.getBoundingClientRect().width, h: img.getBoundingClientRect().height }));
  ok(qrInfo.complete && qrInfo.nw === 516 && qrInfo.nh === 516 && Math.abs(qrInfo.w - qrInfo.h) < 0.5 && qrInfo.w >= 210, '桌面端嵌入真实 516×516 赞赏码并等比清晰显示');
  eq(qrInfo.src, './donation/wechat-appreciation.png', '赞赏码使用相对静态资源路径，适配子路径部署');
  ok(qrInfo.alt.includes('微信赞赏码') && qrInfo.alt.includes('自愿'), '赞赏码图片提供准确替代文本');
  eq(await page.locator('.support-save').getAttribute('download'), 'anatomy-review-lab-wechat-appreciation.png', '保存按钮下载文件名明确');
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }), page.locator('.support-save').click()]);
  eq(download.suggestedFilename(), 'anatomy-review-lab-wechat-appreciation.png', '点击保存能下载赞赏码图片');
  ok(fs.statSync(await download.path()).size > 100000, '下载得到的赞赏码为完整有效图片（>100 KB）');
  await shot(page, 'v17-01-desktop-support.png');
  await page.locator('.support-head .icon-btn').click();
  await page.waitForTimeout(350);
  eq(await page.locator('.support-card').count(), 0, '关闭按钮关闭公益支持弹窗');
  eq(errors.length, 0, '桌面公益支持打开、图片加载与下载无页面异常');

  // 从关于弹窗内入口打开，并验证切换来源和遮罩 / Esc 关闭
  await page.locator('.about-trigger').click();
  await page.waitForSelector('.about-card');
  await page.waitForTimeout(900);
  ok((await page.locator('.about-support-link').innerText()).includes('公益支持 · 自愿赞赏'), '关于弹窗中也提供公益支持入口');
  await shot(page, 'v17-02-about-support-entry.png');
  await page.locator('.about-support-link').click();
  await page.waitForTimeout(500);
  eq(await page.locator('.support-card').count(), 1, '关于弹窗的公益入口打开赞赏码');
  eq(await page.locator('.about-card').count(), 0, '从关于切到公益支持时关闭原弹窗避免叠层');
  await page.locator('.support-backdrop').click({ position: { x: 6, y: 6 } });
  await page.waitForTimeout(350);
  eq(await page.locator('.support-card').count(), 0, '点击遮罩可关闭公益支持弹窗');
  await page.locator('.support-trigger').click();
  await page.waitForTimeout(450);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(350);
  eq(await page.locator('.support-card').count(), 0, '按 Esc 可关闭公益支持弹窗');
  await context.close();
}
{
  const { context, page, errors } = await makePage({ width: 390, height: 844 }, true);
  await boot(page);
  await page.locator('.support-trigger').click();
  await page.waitForSelector('.support-card', { timeout: 5000 });
  await page.waitForTimeout(1100);
  const phoneCard = await page.locator('.support-card').boundingBox();
  ok(phoneCard && phoneCard.x >= 0 && phoneCard.y >= 0 && phoneCard.x + phoneCard.width <= 390.5 && phoneCard.y + phoneCard.height <= 844.5, '手机端公益支持弹窗完整位于视口内');
  const phoneQr = await page.locator('.support-qr img').boundingBox();
  const phoneLead = await page.locator('.support-lead').boundingBox();
  ok(phoneQr && phoneQr.width >= 180 && Math.abs(phoneQr.width - phoneQr.height) < 0.6 && phoneQr.x >= 0 && phoneQr.x + phoneQr.width <= 390, '手机端赞赏码清晰可见、等比且不超出屏幕');
  ok(phoneQr && phoneLead && phoneQr.y + phoneQr.height < phoneLead.y, '手机端优先展示赞赏码，再展示文字说明');
  ok(phoneQr && phoneQr.y + phoneQr.height <= 844, '手机打开弹窗即可看到完整赞赏码，无需先滚动');
  ok(await page.locator('.support-body').evaluate(el => el.scrollHeight > el.clientHeight) && await page.locator('.support-body').evaluate(el => el.scrollWidth <= el.clientWidth + 1), '手机端说明区域可纵向滚动且无横向溢出');
  await page.locator('.support-note').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const phoneNote = await page.locator('.support-note').boundingBox();
  ok(phoneNote && phoneNote.y >= 0 && phoneNote.y + phoneNote.height <= 844, '手机滚动后可完整查看非公益募捐与票据声明');
  ok((await page.locator('.support-note').innerText()).includes('不是公益募捐或慈善募捐'), '手机端保留个人赞赏边界说明');
  await page.locator('.support-body').evaluate(el => { el.scrollTop = 0; });
  await page.waitForTimeout(250);
  await shot(page, 'v17-03-phone-support.png');
  await page.locator('.support-head .icon-btn').click();
  await page.waitForTimeout(350);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.waitForTimeout(450);
  const actions360 = await page.locator('.top-actions').boundingBox(), brand360 = await page.locator('.identity').boundingBox();
  ok(actions360 && brand360 && actions360.x >= brand360.x + brand360.width && actions360.x + actions360.width <= 360, '360px窄屏顶部四个工具图标不与品牌重叠且不溢出');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '360px窄屏无页面横向溢出');
  await page.locator('.support-trigger').click();
  await page.waitForSelector('.support-card', { timeout: 5000 });
  await page.waitForTimeout(1100);
  const card360 = await page.locator('.support-card').boundingBox(), qr360 = await page.locator('.support-qr img').boundingBox();
  ok(card360 && qr360 && card360.x >= 0 && card360.y >= 0 && card360.x + card360.width <= 360.5 && card360.y + card360.height <= 800.5 && qr360.width >= 180, '360×800窄屏公益支持弹窗与赞赏码仍完整可用');
  await shot(page, 'v17-04-phone360-support.png');
  eq(errors.length, 0, '手机公益支持打开、滚动说明与窄屏适配无页面异常');
  await context.close();
}

await browser.close();
console.log(`\nALL PASSED · ${passed} assertions`);
