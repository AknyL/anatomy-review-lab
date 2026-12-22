/** 本地复习进度：只保存在当前浏览器，不包含任何账号或联网同步。 */
export interface ViewedRecord { count: number; last: number }
export interface DailyReview { structures: number; episodes: number }
export interface ReviewProgress {
  version: 1;
  /** 已浏览结构：键为“性别:英文概念名（小写）” */
  viewedStructures: Record<string, ViewedRecord>;
  /** 已手动标记掌握的非骨骼结构 */
  masteredStructures: Record<string, number>;
  /** 已打开过的骨型编号 → 最近时间 */
  viewedBones: Record<string, number>;
  /** 已标记掌握的骨型编号 → 时间 */
  masteredBones: Record<string, number>;
  /** 已打开过的网课讲次 → 最近时间 */
  visitedEpisodes: Record<string, number>;
  /** 已完成（手动勾选）的网课讲次，1～59 */
  completedEpisodes: number[];
  /** 按本地日期 YYYY-MM-DD 汇总的当日学习动作 */
  daily: Record<string, DailyReview>;
}

export function createReviewProgress(): ReviewProgress {
  return { version: 1, viewedStructures: {}, masteredStructures: {}, viewedBones: {}, masteredBones: {}, visitedEpisodes: {}, completedEpisodes: [], daily: {} };
}

/** 读取旧版/损坏的进度数据时做结构校验，只保留有效字段。 */
export function normalizeReviewProgress(raw: unknown): ReviewProgress {
  const base = createReviewProgress();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<ReviewProgress>;
  if (r.viewedStructures && typeof r.viewedStructures === 'object') {
    for (const [k, v] of Object.entries(r.viewedStructures)) {
      if (v && typeof v === 'object' && Number.isFinite(v.count) && Number.isFinite(v.last)) base.viewedStructures[k] = { count: Math.max(1, Math.floor(v.count)), last: v.last };
    }
  }
  if (r.masteredStructures && typeof r.masteredStructures === 'object') {
    for (const [k, v] of Object.entries(r.masteredStructures)) if (Number.isFinite(v)) base.masteredStructures[k] = v;
  }
  if (r.viewedBones && typeof r.viewedBones === 'object') {
    for (const [k, v] of Object.entries(r.viewedBones)) if (Number.isFinite(v)) base.viewedBones[k] = v;
  }
  if (r.masteredBones && typeof r.masteredBones === 'object') {
    for (const [k, v] of Object.entries(r.masteredBones)) if (Number.isFinite(v)) base.masteredBones[k] = v;
  }
  if (r.visitedEpisodes && typeof r.visitedEpisodes === 'object') {
    for (const [k, v] of Object.entries(r.visitedEpisodes)) if (Number.isFinite(v) && Number.isFinite(Number(k))) base.visitedEpisodes[k] = v;
  }
  if (Array.isArray(r.completedEpisodes)) base.completedEpisodes = [...new Set(r.completedEpisodes.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 59))].sort((a, b) => a - b);
  if (r.daily && typeof r.daily === 'object') {
    for (const [k, v] of Object.entries(r.daily)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && v && typeof v === 'object') base.daily[k] = { structures: Math.max(0, Math.floor(Number(v.structures) || 0)), episodes: Math.max(0, Math.floor(Number(v.episodes) || 0)) };
    }
  }
  return base;
}

export function localDayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function lastNDays(n: number, now = new Date()): { key: string; label: string; isToday: boolean }[] {
  const out: { key: string; label: string; isToday: boolean }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    out.push({ key: localDayKey(d), label: i === 0 ? '今天' : `${d.getMonth() + 1}/${d.getDate()}`, isToday: i === 0 });
  }
  return out;
}
