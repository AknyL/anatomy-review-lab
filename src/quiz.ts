import { explanation, primarySystem, zhOf, type Atlas, type Concept, type SystemId } from './anatomy';
import { IDENTIFY_SEEDS } from './data/identify';
import { THEORY_BANK, type Chapter } from './data/theory';

export type QuizKind = 'identify' | 'theory';

export interface QuizQuestion {
  qid: string;
  kind: QuizKind;
  /** 理论题章节，或识图题的部位分组 */
  chapter: string;
  topic: string;
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
  /** 场景中单独展示的概念名（对应 atlas.concepts） */
  conceptName?: string;
  /** 用于隔离显示的元素 ID */
  targetElements?: string[];
}

export interface IdentifyCandidate {
  qid: string;
  en: string;
  zh: string;
  group: string;
  concept: Concept;
  system: SystemId;
  explanation: string;
}

export function shuffle<T>(input: readonly T[], rng: () => number = Math.random): T[] {
  const arr = [...input];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function dominantSystem(concept: Concept, atlas: Atlas): SystemId {
  return primarySystem(concept.elements, new Map(atlas.parts.map(p => [p.id, p]))) ?? 'skeletal';
}

export function buildIdentifyCandidates(atlas: Atlas): IdentifyCandidate[] {
  const concepts = new Map(atlas.concepts.map(c => [c.name.toLowerCase(), c]));
  const result: IdentifyCandidate[] = [];
  const seen = new Set<string>();
  for (const seed of IDENTIFY_SEEDS) {
    const key = seed.en.toLowerCase();
    if (seen.has(key)) continue;
    const concept = concepts.get(key);
    const zh = concept ? zhOf(concept.name) : undefined;
    if (!concept || !zh || concept.elements.length === 0) continue;
    seen.add(key);
    const system = dominantSystem(concept, atlas);
    const sex = atlas.sex === 'female' ? 'female' : 'male';
    result.push({
      qid: `id:${concept.id}`, en: concept.name, zh, group: seed.group, concept, system,
      explanation: explanation(concept.name, system, sex),
    });
  }
  return result;
}

export interface QuizOptions {
  count?: number;
  chapter?: Chapter | '全部';
  onlyQids?: Set<string> | null;
  rng?: () => number;
}

export function makeIdentifyQuestions(atlas: Atlas, opts: QuizOptions = {}): QuizQuestion[] {
  const { count = 10, onlyQids = null, rng = Math.random } = opts;
  const candidates = buildIdentifyCandidates(atlas);
  let pool = candidates;
  if (onlyQids) pool = candidates.filter(c => onlyQids.has(c.qid));
  if (pool.length === 0) return [];
  const picked = shuffle(pool, rng).slice(0, Math.min(count, pool.length));
  return picked.map(target => {
    const sameGroup = candidates.filter(c => c.group === target.group && c.qid !== target.qid && c.zh !== target.zh);
    const distractors = shuffle(sameGroup, rng).slice(0, 3);
    if (distractors.length < 3) {
      const fallback = shuffle(candidates.filter(c => c.qid !== target.qid && c.zh !== target.zh && !distractors.some(d => d.qid === c.qid)), rng);
      distractors.push(...fallback.slice(0, 3 - distractors.length));
    }
    const optionsWithCorrect = shuffle([
      { zh: target.zh, correct: true },
      ...distractors.map(d => ({ zh: d.zh, correct: false })),
    ], rng);
    return {
      qid: target.qid,
      kind: 'identify',
      chapter: '识图自测',
      topic: target.group,
      prompt: '图中单独展示的是哪一结构？',
      options: optionsWithCorrect.map(o => o.zh),
      answer: optionsWithCorrect.findIndex(o => o.correct),
      explanation: target.explanation,
      conceptName: target.en,
      targetElements: target.concept.elements,
    } satisfies QuizQuestion;
  });
}

export function makeTheoryQuestions(opts: QuizOptions = {}): QuizQuestion[] {
  const { count = 10, chapter = '全部', onlyQids = null, rng = Math.random } = opts;
  let pool = THEORY_BANK.filter(q => chapter === '全部' || q.chapter === chapter);
  if (onlyQids) pool = pool.filter(q => onlyQids.has(`th:${q.id}`));
  return shuffle(pool, rng).slice(0, Math.min(count, pool.length)).map(q => ({
    qid: `th:${q.id}`,
    kind: 'theory' as const,
    chapter: q.chapter,
    topic: q.topic,
    prompt: q.stem,
    options: q.options,
    answer: q.answer,
    explanation: q.explanation,
    conceptName: q.concept,
  }));
}

export function theoryCountByChapter(chapter: Chapter | '全部'): number {
  return chapter === '全部' ? THEORY_BANK.length : THEORY_BANK.filter(q => q.chapter === chapter).length;
}
