import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  Activity, ArrowRight, ArrowUpRight, BookOpen, Check, CheckCircle2, ChevronLeft, ChevronRight, Clock, Download,
  Eye, Focus, GraduationCap, Heart, Info, Layers, Lightbulb, Menu, MousePointer2, Pause, Play, RefreshCw,
  RotateCcw, RotateCw, Search, Shuffle, Target, Trophy, Video, X, XCircle,
} from 'lucide-react';
import AnatomyScene from './scene';
import { modelUrl } from './modelSource';
import {
  EXPLANATIONS, SYSTEMS, defaultVisibleFor, explanation, normalizeAtlas, primarySystem, systemById, zhOf,
  type Atlas, type Concept, type SceneState, type Sex, type SystemId, type View,
} from './anatomy';
import { CHAPTERS, type Chapter } from './data/theory';
import { COURSE_CHAPTERS, COURSE_EPISODES, COURSE_INFO, formatDuration, relatedEpisodesFor, type CourseEpisode } from './data/course';
import { BONE_BY_ID, BONE_INFOS, boneInfoFor, nextUnmasteredBone, type BoneInfo } from './data/bones';
import { createReviewProgress, normalizeReviewProgress, localDayKey, lastNDays, type ReviewProgress } from './progress';
import { anchorsForBone, type SceneAnnotation } from './bone-guide';
import {
  buildIdentifyCandidates, makeIdentifyQuestions, makeTheoryQuestions, theoryCountByChapter,
  type QuizKind, type QuizQuestion,
} from './quiz';

type Mode = 'explore' | 'identify' | 'theory' | 'course';

interface ActiveQuiz {
  kind: QuizKind;
  questions: QuizQuestion[];
  index: number;
  picks: (number | null)[];
  finished: boolean;
  chapter: Chapter | '全部' | '识图自测';
  onlyWrong: boolean;
}

interface KindStats { answered: number; correct: number }
type Stats = Record<QuizKind, KindStats>;
interface WrongBook { identify: string[]; theory: string[] }

const STORAGE_WRONG = 'anatomy-review-lab:v1:wrong';
const STORAGE_STATS = 'anatomy-review-lab:v1:stats';
const STORAGE_REVIEW = 'anatomy-review-lab:v1:progress';
function initialSceneFor(sex: Sex): SceneState {
  return { explode: 0, visible: defaultVisibleFor(sex), selected: [], isolate: false, view: 'three-quarter', rotate: false, reset: 0 };
}
const INITIAL_STATS: Stats = { identify: { answered: 0, correct: 0 }, theory: { answered: 0, correct: 0 } };
const INITIAL_WRONG: WrongBook = { identify: [], theory: [] };
const QUICK_CONCEPTS: Record<Sex, string[]> = {
  male: ['heart', 'right kidney', 'right ureter', 'left lung', 'liver', 'stomach', 'brain', 'right coronary artery', 'diaphragm', 'right eyeball'],
  female: ['heart', 'uterus', 'ovary', 'fallopian tube', 'mammary gland', 'liver', 'kidney', 'brain', 'pancreas', 'spleen'],
};
interface Preset { id: string; label: string; systems: SystemId[] }
const MALE_PRESETS: Preset[] = [
  { id: 'skeletal', label: '骨骼', systems: ['skeletal'] },
  { id: 'organs', label: '内脏', systems: ['cardiac', 'respiratory', 'digestive', 'urinary', 'lymphatic', 'endocrine', 'reproductive'] },
  { id: 'vessels', label: '脉管', systems: ['cardiac', 'arterial', 'venous'] },
  { id: 'nerves', label: '神经', systems: ['nervous', 'sensory'] },
  { id: 'muscles', label: '肌肉', systems: ['muscular'] },
  { id: 'all', label: '全部', systems: ['skeletal', 'muscular', 'cardiac', 'arterial', 'venous', 'nervous', 'sensory', 'respiratory', 'digestive', 'urinary', 'lymphatic', 'endocrine', 'reproductive', 'connective'] },
];
const FEMALE_PRESETS: Preset[] = [
  { id: 'surface', label: '体表', systems: ['integumentary'] },
  { id: 'skeletal', label: '骨骼', systems: ['skeletal', 'borrowed'] },
  { id: 'organs', label: '内脏', systems: ['cardiac', 'respiratory', 'digestive', 'urinary', 'lymphatic', 'reproductive'] },
  { id: 'nerves', label: '神经', systems: ['nervous', 'brain', 'sensory'] },
  { id: 'muscles', label: '肌肉', systems: ['muscular', 'donor-muscle'] },
  { id: 'all', label: '全部', systems: ['skeletal', 'borrowed', 'muscular', 'donor-muscle', 'cardiac', 'arterial', 'venous', 'nervous', 'brain', 'sensory', 'respiratory', 'digestive', 'urinary', 'lymphatic', 'reproductive', 'connective'] },
];
const ATLAS_MANIFEST: Record<Sex, string> = { male: 'models/atlas.json', female: 'models/atlas-female.json' };
const VIEW_LABELS: { id: View; label: string; title: string }[] = [
  { id: 'three-quarter', label: '¾', title: '斜位视角' },
  { id: 'front', label: '前', title: '前面观' },
  { id: 'side', label: '侧', title: '侧面观' },
  { id: 'back', label: '后', title: '后面观' },
];

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) } as T;
  } catch { return fallback; }
}
function writeStorage(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 隐私模式等情况下仍可正常刷题，只是不持久化 */ }
}
function readReviewProgress(): ReviewProgress {
  try {
    const raw = localStorage.getItem(STORAGE_REVIEW);
    return normalizeReviewProgress(raw ? JSON.parse(raw) : null);
  } catch { return createReviewProgress(); }
}
function sameSet(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every(v => b.includes(v));
}
function dominantSystemOf(elements: string[], atlas: Atlas): SystemId | undefined {
  return primarySystem(elements, new Map(atlas.parts.map(p => [p.id, p])));
}

export default function App() {
  const [sex, setSex] = useState<Sex>('male');
  const [atlases, setAtlases] = useState<Partial<Record<Sex, Atlas>>>({});
  const [state, setState] = useState<SceneState>(() => initialSceneFor('male'));
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<Mode>('explore');
  const [chosen, setChosen] = useState<Concept | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [aboutOpen, setAboutOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const [confirmResetProgress, setConfirmResetProgress] = useState(false);
  const [review, setReview] = useState<ReviewProgress>(readReviewProgress);
  const [activeLandmark, setActiveLandmark] = useState<number | null>(null);
  const [guideVisible, setGuideVisible] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef<number | undefined>(undefined);
  const [theoryChapter, setTheoryChapter] = useState<Chapter | '全部'>('全部');
  const [courseP, setCourseP] = useState(1);
  const [courseChapter, setCourseChapter] = useState('all');
  const [quiz, setQuiz] = useState<ActiveQuiz | null>(null);
  const [wrong, setWrong] = useState<WrongBook>(() => {
    const loaded = readStorage<Partial<WrongBook>>(STORAGE_WRONG, INITIAL_WRONG);
    return {
      identify: Array.isArray(loaded.identify) ? loaded.identify : [],
      theory: Array.isArray(loaded.theory) ? loaded.theory : [],
    };
  });
  const [stats, setStats] = useState<Stats>(() => {
    const loaded = readStorage<Partial<Stats>>(STORAGE_STATS, INITIAL_STATS);
    return {
      identify: { answered: loaded.identify?.answered ?? 0, correct: loaded.identify?.correct ?? 0 },
      theory: { answered: loaded.theory?.answered ?? 0, correct: loaded.theory?.correct ?? 0 },
    };
  });

  useEffect(() => {
    setProgress(0);
    setError('');
    if (atlases[sex]) return;
    const abort = new AbortController();
    const targetSex = sex;
    fetch(modelUrl(ATLAS_MANIFEST[targetSex]), { signal: abort.signal })
      .then(r => { if (!r.ok) throw new Error(`${targetSex === 'female' ? '女性' : '男性'}图谱目录加载失败，请刷新页面重试。`); return r.json(); })
      .then((raw: Atlas) => setAtlases(prev => ({ ...prev, [targetSex]: normalizeAtlas(raw) })))
      .catch((e: Error) => { if (e.name !== 'AbortError') setError(e.message || '图谱目录加载失败。'); });
    return () => abort.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sex]);
  useEffect(() => { writeStorage(STORAGE_WRONG, wrong); }, [wrong]);
  useEffect(() => { writeStorage(STORAGE_STATS, stats); }, [stats]);
  useEffect(() => { writeStorage(STORAGE_REVIEW, review); }, [review]);
  useEffect(() => () => { if (toastTimer.current) window.clearTimeout(toastTimer.current); }, []);

  function showToast(message: string) {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2600);
  }

  const atlas = atlases[sex] ?? null;
  const presets = sex === 'female' ? FEMALE_PRESETS : MALE_PRESETS;
  const partById = useMemo(() => new Map((atlas?.parts ?? []).map(p => [p.id, p])), [atlas]);
  const counts = useMemo(() => {
    const map = {} as Record<SystemId, number>;
    for (const s of SYSTEMS) map[s.id] = 0;
    atlas?.parts.forEach(p => { map[p.system] = (map[p.system] ?? 0) + 1; });
    return map;
  }, [atlas]);
  const activeSystems = useMemo(() => SYSTEMS.filter(s => (counts[s.id] ?? 0) > 0), [counts]);
  const visibleCount = useMemo(() => atlas?.parts.filter(p => state.isolate ? state.selected.includes(p.id) : state.visible.includes(p.system) || state.selected.includes(p.id)).length ?? 0, [atlas, state.isolate, state.selected, state.visible]);
  const selectedParts = useMemo(() => state.selected.map(id => partById.get(id)).filter((p): p is NonNullable<typeof p> => !!p), [state.selected, partById]);
  const dominantSystem = useMemo(() => chosen && atlas ? dominantSystemOf(chosen.elements, atlas) : undefined, [chosen, atlas]);
  const dominantInfo = systemById(dominantSystem);
  const courseEpisode = COURSE_EPISODES.find(e => e.p === courseP) ?? COURSE_EPISODES[0];
  const filteredCourseEpisodes = courseChapter === 'all' ? COURSE_EPISODES : COURSE_EPISODES.filter(e => e.chapterId === courseChapter);
  const relatedEpisodes = chosen && dominantSystem ? relatedEpisodesFor(chosen.name, dominantSystem, sex) : [];
  const boneInfo = chosen ? boneInfoFor(chosen.name) : undefined;
  const boneAnchors = useMemo(() => anchorsForBone(boneInfo?.id), [boneInfo]);
  const anchorPinNo = useMemo(() => new Map(boneAnchors.map((a, i) => [a.landmark, i + 1])), [boneAnchors]);
  const boneGuideEligible = !!boneInfo && !!chosen && boneAnchors.length > 0 && !/(compact bone|spongy bone|trochlear groove|condyle of|intercondylar fossa|distal most point of medial condyle)/i.test(chosen.name);
  const sceneAnnotations = useMemo<SceneAnnotation[]>(() => {
    if (!boneInfo || !boneGuideEligible || !guideVisible) return [];
    return boneAnchors.map((anchor, i) => {
      const landmark = boneInfo.landmarks[anchor.landmark];
      return { id: `${boneInfo.id}-${i}-${anchor.landmark}`, landmark: anchor.landmark, number: i + 1, label: landmark?.name ?? '', detail: landmark?.related ?? '', u: anchor.u, v: anchor.v, w: anchor.w, part: anchor.part };
    });
  }, [boneInfo, boneAnchors, boneGuideEligible, guideVisible]);
  const chosenProgressKey = chosen ? `${sex}:${chosen.name.toLowerCase().trim()}` : '';
  const chosenMastered = boneInfo ? !!review.masteredBones[boneInfo.id] : !!(chosenProgressKey && review.masteredStructures[chosenProgressKey]);
  const courseEpisodeCompleted = review.completedEpisodes.includes(courseEpisode.p);
  const reviewStats = useMemo(() => {
    const masteredBoneIds = Object.keys(review.masteredBones).filter(id => BONE_BY_ID.has(id));
    const viewedBoneIds = Object.keys(review.viewedBones).filter(id => BONE_BY_ID.has(id));
    const completed = review.completedEpisodes.filter(p => COURSE_EPISODES.some(e => e.p === p));
    const visited = Object.keys(review.visitedEpisodes).map(Number).filter(p => COURSE_EPISODES.some(e => e.p === p));
    const answered = stats.identify.answered + stats.theory.answered;
    const correct = stats.identify.correct + stats.theory.correct;
    const todayKey = localDayKey();
    const week = lastNDays(7).map(d => ({ ...d, structures: review.daily[d.key]?.structures ?? 0, episodes: review.daily[d.key]?.episodes ?? 0 }));
    const maxActivity = Math.max(1, ...week.map(d => d.structures + d.episodes));
    const chapters = COURSE_CHAPTERS.map(c => ({ ...c, total: c.end - c.start + 1, done: completed.filter(p => p >= c.start && p <= c.end).length }));
    return {
      viewedStructures: Object.keys(review.viewedStructures).length,
      masteredStructures: Object.keys(review.masteredStructures).length,
      masteredBoneIds, viewedBoneIds, completed, visited, chapters,
      answered, correct, accuracy: answered ? Math.round(correct / answered * 100) : 0,
      week, maxActivity, today: review.daily[todayKey] ?? { structures: 0, episodes: 0 },
      nextIncomplete: COURSE_EPISODES.find(e => !completed.includes(e.p)),
      nextBone: nextUnmasteredBone(review.masteredBones),
    };
  }, [review, stats]);

  const activeQuestion = quiz && !quiz.finished ? quiz.questions[quiz.index] : null;
  const activeQid = activeQuestion?.qid;
  const quizVisible = (mode === 'identify' || mode === 'theory') && !!quiz;
  const activePicked = quiz && !quiz.finished ? quiz.picks[quiz.index] : null;
  // 移动端答题后解析可能位于卡片折叠区以下，自动滚动让解析和“下一题”保持可见。
  useEffect(() => {
    if (mode === 'explore' || activePicked === null || activePicked === undefined) return;
    const id = window.requestAnimationFrame(() => {
      const body = document.querySelector<HTMLElement>('.quiz-body');
      const feedback = body?.querySelector<HTMLElement>('.feedback');
      if (body && feedback) {
        const top = feedback.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 8;
        body.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, [mode, activePicked, activeQid]);

  // 自测场景：只展示当前题目对应的结构；识图题锁定命名和点选，防止提前看到答案。
  useEffect(() => {
    if (mode === 'explore' || !atlas) return;
    if (!quiz) return;
    if (quiz.finished) {
      setState(s => ({ ...s, selected: [], isolate: false, visible: ['skeletal'], explode: 0, view: 'three-quarter', rotate: true, reset: s.reset + 1 }));
      return;
    }
    const q = quiz.questions[quiz.index];
    if (!q) return;
    if (q.kind === 'identify') {
      setState(s => ({ ...s, selected: q.targetElements ?? [], isolate: true, visible: defaultVisibleFor('male'), explode: 0, rotate: false, view: 'three-quarter', reset: s.reset + 1 }));
      return;
    }
    const concept = q.conceptName ? atlas.concepts.find(c => c.name.toLowerCase() === q.conceptName!.toLowerCase()) : undefined;
    if (concept) {
      setState(s => ({ ...s, selected: concept.elements, isolate: true, visible: defaultVisibleFor('male'), explode: 0, rotate: true, view: 'three-quarter', reset: s.reset + 1 }));
    } else {
      setState(s => ({ ...s, selected: [], isolate: false, visible: ['skeletal'], explode: 0, rotate: true, view: 'three-quarter', reset: s.reset + 1 }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, activeQid, quiz?.finished, atlas]);

  // 网课解析：选中讲次后自动隔离该讲推荐的代表结构（若模型已加载且存在该概念）。
  useEffect(() => {
    if (mode !== 'course' || !atlas) return;
    const ep = COURSE_EPISODES.find(e => e.p === courseP);
    if (!ep?.concept) return;
    const concept = atlas.concepts.find(c => c.name.toLowerCase() === ep.concept!.toLowerCase());
    if (!concept) return;
    setChosen(concept);
    setState(s => ({ ...s, selected: concept.elements, isolate: true, explode: 0, rotate: false, reset: s.reset + 1 }));
  }, [mode, courseP, atlas]);

  // 复习进度：自动记录实际浏览过的结构、骨型与当日学习动作；重复打开同一结构会累加浏览次数。
  useEffect(() => {
    if (!chosen) return;
    const key = `${sex}:${chosen.name.toLowerCase().trim()}`;
    const info = boneInfoFor(chosen.name);
    const now = Date.now();
    const day = localDayKey();
    setReview(prev => {
      const prevViewed = prev.viewedStructures[key];
      const prevDay = prev.daily[day] ?? { structures: 0, episodes: 0 };
      return {
        ...prev,
        viewedStructures: { ...prev.viewedStructures, [key]: { count: (prevViewed?.count ?? 0) + 1, last: now } },
        viewedBones: info ? { ...prev.viewedBones, [info.id]: now } : prev.viewedBones,
        daily: { ...prev.daily, [day]: { ...prevDay, structures: prevDay.structures + 1 } },
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen]);

  useEffect(() => {
    if (mode !== 'course') return;
    const now = Date.now();
    const day = localDayKey();
    setReview(prev => {
      const prevDay = prev.daily[day] ?? { structures: 0, episodes: 0 };
      return {
        ...prev,
        visitedEpisodes: { ...prev.visitedEpisodes, [courseP]: now },
        daily: { ...prev.daily, [day]: { ...prevDay, episodes: prevDay.episodes + 1 } },
      };
    });
  }, [mode, courseP]);

  // 骨面指引：切换选中骨时取消上一个高亮标志；从骨面圆点选中的标志在右侧骨学卡中滚动到可见并高亮。
  useEffect(() => { setActiveLandmark(null); }, [chosenProgressKey]);
  useEffect(() => {
    if (activeLandmark === null || !guideVisible || mode !== 'explore') return;
    const id = window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(`.bone-landmark[data-landmark-index="${activeLandmark}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    return () => window.cancelAnimationFrame(id);
  }, [activeLandmark, guideVisible, mode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false); setAboutOpen(false); setSupportOpen(false); setDrawerOpen(false); setProgressOpen(false); setConfirmResetProgress(false);
      } else if (e.key === '/' && mode === 'explore' && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        setSearchOpen(true); setDetailOpen(false); setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode]);

  function resetForSex(next: Sex) {
    setDrawerOpen(false); setSearchOpen(false); setSearchQuery(''); setAboutOpen(false); setSupportOpen(false);
    setQuiz(null); setChosen(null); setDetailOpen(false); setMode('explore');
    setProgress(0); setError('');
    setState(s => ({ ...initialSceneFor(next), reset: s.reset + 1 }));
  }
  function switchSex(next: Sex) {
    if (next === sex) return;
    setSex(next);
    resetForSex(next);
    showToast(next === 'female' ? '已切换为成年女性参考模型（HuBMAP v1.10）' : '已切换为成年男性参考模型（BodyParts3D 4.0）');
  }
  function switchMode(next: Mode) {
    if (next === mode) return;
    if (next === 'course') {
      selectCourseEpisode(courseP);
      return;
    }
    if (next !== 'explore') {
      const quizModel = atlases.male ?? (sex === 'male' ? atlas : null);
      if (!quizModel) { showToast('三维模型尚在加载，请稍候'); return; }
      if (sex !== 'male') {
        // 识图题库与理论题三维配图均基于成年男性参考模型；进入自测时自动切回男性人体，避免把男性结构当作女性结构出题。
        setSex('male'); resetForSex('male');
        showToast('自测题库以成年男性参考模型配图，已切换回男性人体');
      } else {
        setDrawerOpen(false); setSearchOpen(false); setSearchQuery('');
      }
      setMode(next);
      if (next === 'identify') startQuiz('identify');
      else startQuiz('theory', { chapter: theoryChapter });
      return;
    }
    setDrawerOpen(false); setSearchOpen(false); setSearchQuery('');
    setMode('explore');
    setQuiz(null); setChosen(null); setDetailOpen(false);
    setState(s => ({ ...initialSceneFor(sex), reset: s.reset + 1 }));
  }

  /** 选择网课讲次：切换讲次解析，并把推荐参考人体/系统/代表结构同步到三维场景。 */
  function selectCourseEpisode(p: number) {
    const ep = COURSE_EPISODES.find(e => e.p === p) ?? COURSE_EPISODES[0];
    const targetSex = ep.modelSex ?? 'male';
    setCourseP(ep.p);
    setMode('course'); setQuiz(null); setChosen(null); setDetailOpen(false);
    setDrawerOpen(false); setSearchOpen(false); setSearchQuery('');
    if (targetSex !== sex) {
      setSex(targetSex);
      setProgress(0); setError('');
    }
    setState(s => ({ ...s, visible: [...ep.systems], selected: [], isolate: false, explode: 0, rotate: false, view: 'three-quarter', reset: s.reset + 1 }));
  }
  function continueFromCourse() {
    setMode('explore');
    setDetailOpen(!!chosen);
    setState(s => ({ ...s, rotate: false, explode: 0 }));
  }
  function selectBoneLandmark(landmark: number) {
    if (!boneGuideEligible) return;
    setGuideVisible(true);
    setActiveLandmark(prev => prev === landmark ? null : landmark);
  }
  function toggleBoneGuide() {
    if (guideVisible) { setActiveLandmark(null); setGuideVisible(false); }
    else setGuideVisible(true);
  }
  function toggleEpisodeCompleted(p: number) {
    setReview(prev => ({
      ...prev,
      completedEpisodes: prev.completedEpisodes.includes(p)
        ? prev.completedEpisodes.filter(x => x !== p)
        : [...prev.completedEpisodes, p].sort((a, b) => a - b),
    }));
  }
  function toggleChosenMastery() {
    if (!chosen) return;
    const now = Date.now();
    if (boneInfo) {
      setReview(prev => {
        const next = { ...prev.masteredBones };
        if (next[boneInfo.id]) delete next[boneInfo.id]; else next[boneInfo.id] = now;
        return { ...prev, masteredBones: next };
      });
      return;
    }
    const key = chosenProgressKey;
    if (!key) return;
    setReview(prev => {
      const next = { ...prev.masteredStructures };
      if (next[key]) delete next[key]; else next[key] = now;
      return { ...prev, masteredStructures: next };
    });
  }
  function openProgressPanel() {
    setConfirmResetProgress(false);
    setProgressOpen(true);
    setDrawerOpen(false);
    setSearchOpen(false);
    setAboutOpen(false);
    setSupportOpen(false);
  }
  function openSupportDialog() {
    setSupportOpen(true);
    setAboutOpen(false);
    setProgressOpen(false);
    setConfirmResetProgress(false);
    setSearchOpen(false);
    setDrawerOpen(false);
  }
  function resetLearningProgress() {
    setReview(createReviewProgress());
    setConfirmResetProgress(false);
    showToast('已清空浏览、掌握标记与网课完成进度；自测统计保留');
  }
  /** 隔离学习指定骨型：优先用男性完整骨架；尾骨仅在女性参考模型中有独立网格，按需加载女性模型。 */
  async function studyBone(info: BoneInfo) {
    let targetSex: Sex = 'male';
    let targetAtlas = atlases.male ?? (sex === 'male' ? atlas : null);
    let concept = targetAtlas?.concepts.find(c => c.name.toLowerCase() === info.concept.toLowerCase());
    if (!concept) {
      targetSex = 'female';
      targetAtlas = atlases.female ?? (sex === 'female' ? atlas : null);
      if (!targetAtlas) {
        try {
          const r = await fetch(modelUrl(ATLAS_MANIFEST.female));
          if (!r.ok) throw new Error('female atlas unavailable');
          const loaded = normalizeAtlas(await r.json() as Atlas);
          setAtlases(prev => ({ ...prev, female: loaded }));
          targetAtlas = loaded;
        } catch { showToast('模型尚在加载或女性参考模型不可用，请稍候重试'); return; }
      }
      concept = targetAtlas.concepts.find(c => c.name.toLowerCase() === info.concept.toLowerCase());
    }
    if (!targetAtlas || !concept) { showToast(`模型中暂未找到${info.name}的整块概念`); return; }
    setProgressOpen(false); setConfirmResetProgress(false); setAboutOpen(false); setSupportOpen(false);
    if (sex !== targetSex) { setSex(targetSex); setProgress(0); setError(''); }
    setMode('explore'); setQuiz(null); setDrawerOpen(false); setSearchOpen(false); setSearchQuery('');
    setChosen(concept); setDetailOpen(true);
    setState(s => ({ ...initialSceneFor(targetSex), selected: concept!.elements, isolate: true, rotate: false, reset: s.reset + 1 }));
  }

  function startQuiz(kind: QuizKind, override: { chapter?: Chapter | '全部'; onlyWrong?: boolean } = {}) {
    const modelAtlas = atlases.male ?? (sex === 'male' ? atlas : null);
    if (!modelAtlas) { showToast('三维模型尚在加载，请稍候'); return; }
    const onlyWrong = !!override.onlyWrong;
    if (onlyWrong && wrong[kind].length === 0) {
      showToast(kind === 'identify' ? '还没有识图错题，先完成一组吧' : '还没有理论错题，先完成一组吧');
      return;
    }
    const chapter: Chapter | '全部' = kind === 'theory' ? (onlyWrong ? '全部' : (override.chapter ?? theoryChapter)) : '全部';
    const questions = kind === 'identify'
      ? makeIdentifyQuestions(modelAtlas, { count: 10, onlyQids: onlyWrong ? new Set(wrong.identify) : null })
      : makeTheoryQuestions({ count: 10, chapter, onlyQids: onlyWrong ? new Set(wrong.theory) : null });
    if (!questions.length) { showToast('当前范围暂无可用题目'); return; }
    setQuiz({
      kind, questions, index: 0, picks: Array(questions.length).fill(null), finished: false,
      chapter: kind === 'theory' ? chapter : '识图自测', onlyWrong,
    });
    setDrawerOpen(false);
  }

  function answerQuestion(optionIndex: number) {
    if (!quiz || quiz.finished) return;
    const q = quiz.questions[quiz.index];
    if (quiz.picks[quiz.index] !== null) return;
    const isCorrect = optionIndex === q.answer;
    setQuiz({ ...quiz, picks: quiz.picks.map((p, i) => i === quiz.index ? optionIndex : p) });
    setStats(prev => ({
      ...prev,
      [q.kind]: { answered: prev[q.kind].answered + 1, correct: prev[q.kind].correct + (isCorrect ? 1 : 0) },
    }));
    setWrong(prev => {
      const next = new Set(prev[q.kind]);
      if (isCorrect) next.delete(q.qid); else next.add(q.qid);
      return { ...prev, [q.kind]: [...next] };
    });
  }

  function nextQuestion() {
    if (!quiz) return;
    if (quiz.index >= quiz.questions.length - 1) { setQuiz({ ...quiz, finished: true }); return; }
    setQuiz({ ...quiz, index: quiz.index + 1 });
  }

  function chooseConcept(c: Concept) {
    setChosen(c);
    setState(s => ({ ...s, selected: c.elements, isolate: true, explode: 0, rotate: false }));
    setDetailOpen(true); setSearchOpen(false); setSearchQuery(''); setDrawerOpen(false);
  }
  function choosePart(id: string) {
    const p = partById.get(id);
    if (!p) return;
    setChosen({ id: p.conceptId, name: p.name, elements: [id] });
    setState(s => ({ ...s, selected: [id], isolate: false, rotate: false }));
    setDetailOpen(true); setSearchOpen(false); setDrawerOpen(false);
  }
  function clearSelection() {
    setChosen(null); setDetailOpen(false);
    setState(s => ({ ...s, selected: [], isolate: false }));
  }
  function toggleSystem(id: SystemId) {
    setChosen(null); setDetailOpen(false);
    setState(s => ({ ...s, selected: [], isolate: false, visible: s.visible.includes(id) ? s.visible.filter(x => x !== id) : [...s.visible, id] }));
  }
  function soloSystem(id: SystemId) {
    setChosen(null); setDetailOpen(false); setDrawerOpen(false);
    setState(s => ({ ...s, selected: [], isolate: false, visible: [id] }));
  }
  function applyPreset(ids: SystemId[]) {
    setChosen(null); setDetailOpen(false); setDrawerOpen(false);
    setState(s => ({ ...s, selected: [], isolate: false, visible: [...ids] }));
  }
  function resetExplore() {
    setChosen(null); setDetailOpen(false); setSearchOpen(false);
    setState(s => ({ ...initialSceneFor(sex), reset: s.reset + 1 }));
  }
  function toggleIsolate() {
    if (!chosen) return;
    setState(s => ({ ...s, isolate: !s.isolate, explode: 0 }));
  }

  const results = useMemo(() => {
    if (!atlas) return [] as Concept[];
    const raw = searchQuery.trim();
    if (!raw) return QUICK_CONCEPTS[sex].map(name => atlas.concepts.find(c => c.name.toLowerCase() === name)).filter((c): c is Concept => !!c);
    const term = raw.toLowerCase();
    const score = (c: Concept) => {
      const zh = zhOf(c.name);
      const en = c.name.toLowerCase();
      if (en === term || zh === raw) return 0;
      if (en.startsWith(term) || (zh && zh.startsWith(raw))) return 1;
      return 2;
    };
    return atlas.concepts
      .filter(c => {
        const zh = zhOf(c.name);
        return c.name.toLowerCase().includes(term) || c.id.toLowerCase().includes(term) || (zh?.toLowerCase().includes(term) ?? false);
      })
      .sort((a, b) => score(a) - score(b) || a.name.length - b.name.length)
      .slice(0, 80);
  }, [atlas, searchQuery, sex]);

  const correctCount = quiz ? quiz.picks.reduce<number>((n, p, i) => n + (p !== null && p === quiz.questions[i].answer ? 1 : 0), 0) : 0;
  const picked = quiz ? quiz.picks[quiz.index] : null;
  const currentChapterLabel = theoryChapter === '全部' ? `全部章节 · ${theoryCountByChapter('全部')} 题` : `${theoryChapter} · ${theoryCountByChapter(theoryChapter)} 题`;
  const activeKind: QuizKind = mode === 'theory' ? 'theory' : 'identify';
  const activeStats = stats[activeKind];
  const accuracy = activeStats.answered ? Math.round(activeStats.correct / activeStats.answered * 100) : 0;
  const chosenZh = chosen ? zhOf(chosen.name) : undefined;
  const resultPct = quiz && quiz.questions.length ? Math.round(correctCount / quiz.questions.length * 100) : 0;
  const courseDonePct = Math.round(reviewStats.completed.length / COURSE_EPISODES.length * 100);
  const boneDonePct = Math.round(reviewStats.masteredBoneIds.length / BONE_INFOS.length * 100);

  return (
    <main className={`app mode-${mode} sex-${sex} ${(mode === 'explore' && detailOpen && chosen) || mode === 'course' ? 'has-detail' : ''} ${drawerOpen ? 'drawer-open' : ''}`}>
      {atlas && (
        <AnatomyScene
          key={sex}
          atlas={atlas}
          state={{ ...state, inspectorOpen: (mode === 'explore' && detailOpen && !!chosen) || quizVisible || mode === 'course' }}
          quiet={mode === 'identify' || mode === 'theory'}
          highlightSelected={mode === 'explore'}
          onSelect={choosePart}
          onProgress={n => { setProgress(n); if (n === 100) setError(''); }}
          onError={setError}
          annotations={mode === 'explore' ? sceneAnnotations : []}
          activeAnnotation={mode === 'explore' ? activeLandmark : null}
          onAnnotationSelect={selectBoneLandmark}
        />
      )}
      <div className="ambient" aria-hidden="true" />

      <header className="identity">
        <button type="button" className="menu-button mobile-only" aria-label="打开学习面板" onClick={() => setDrawerOpen(v => !v)}>
          <Menu size={19} />
        </button>
        <div className="brand-mark" aria-hidden="true"><Activity size={20} /></div>
        <div className="brand-copy">
          <div className="eyebrow">系统解剖学 · 三维图谱</div>
          <h1>解剖复习室<span>三维</span></h1>
        </div>
      </header>

      <nav className="mode-switch glass" aria-label="学习模式与参考人体切换">
        <button type="button" className={mode === 'explore' ? 'active' : ''} aria-pressed={mode === 'explore'} onClick={() => switchMode('explore')}><Layers size={15} /><span>探索图谱</span></button>
        <button type="button" className={mode === 'identify' ? 'active' : ''} aria-pressed={mode === 'identify'} onClick={() => switchMode('identify')}><Target size={15} /><span>识图自测</span></button>
        <button type="button" className={mode === 'theory' ? 'active' : ''} aria-pressed={mode === 'theory'} onClick={() => switchMode('theory')}><BookOpen size={15} /><span>理论自测</span></button>
        <button type="button" className={`course-nav-btn ${mode === 'course' ? 'active' : ''}`} aria-pressed={mode === 'course'} onClick={() => switchMode('course')}><GraduationCap size={15} /><span>网课</span></button>
        <span className="nav-divider" aria-hidden="true" />
        <span className="sex-group" role="group" aria-label="切换成年参考人体">
          <button type="button" className={`sex-btn ${sex === 'male' ? 'active' : ''}`} aria-pressed={sex === 'male'} title="成年男性参考模型（BodyParts3D 4.0）" onClick={() => switchSex('male')}>男性</button>
          <button type="button" className={`sex-btn ${sex === 'female' ? 'active' : ''}`} aria-pressed={sex === 'female'} title="成年女性参考模型（HuBMAP HRA v1.10）" onClick={() => switchSex('female')}>女性</button>
        </span>
      </nav>

      <nav className="top-actions" aria-label="工具">
        {mode === 'explore' && (
          <button type="button" className="top-btn glass search-trigger" aria-label="搜索解剖结构" onClick={() => { setSearchOpen(v => !v); setDetailOpen(false); setDrawerOpen(false); }}>
            <Search size={16} /><span>搜索结构</span><kbd>/</kbd>
          </button>
        )}
        <button type="button" className="top-btn glass progress-trigger" aria-label="查看复习进度" title="复习进度" onClick={openProgressPanel}><Activity size={16} /><span>复习进度</span></button>
        <button type="button" className="top-btn icon-only glass support-trigger" aria-label="公益支持 · 打开赞赏码" title="公益支持 · 赞赏码" onClick={openSupportDialog}><Heart size={17} /></button>
        <button type="button" className="top-btn icon-only glass about-trigger" aria-label="关于图谱与数据来源" title="关于图谱" onClick={() => setAboutOpen(true)}><Info size={17} /></button>
      </nav>

      {drawerOpen && <button type="button" className="drawer-backdrop" aria-label="关闭面板" onClick={() => setDrawerOpen(false)} />}

      <aside className={`left-panel glass ${drawerOpen ? 'open' : ''}`} aria-label={mode === 'explore' ? '解剖图层' : mode === 'course' ? '网课目录' : '自测控制'}>
        {mode === 'explore' && (
          <>
            <div className="panel-heading">
              <div><div className="eyebrow">图谱图层</div><h2>结构分层</h2></div>
              <button type="button" className="icon-btn mobile-only" aria-label="收起面板" onClick={() => setDrawerOpen(false)}><X size={18} /></button>
            </div>
            <div className="preset-grid">
              {presets.map(p => (
                <button type="button" key={p.id} className={sameSet(state.visible, p.systems) && !state.selected.length ? 'active' : ''} aria-pressed={sameSet(state.visible, p.systems)} onClick={() => applyPreset(p.systems)}>{p.label}</button>
              ))}
            </div>
            <div className="section-label"><span>系统图层</span><span>{activeSystems.length} 个系统</span></div>
            <div className="system-list">
              {activeSystems.map(s => {
                const enabled = state.visible.includes(s.id);
                return (
                  <div className={`system-row ${enabled ? 'enabled' : ''}`} key={s.id}>
                    <button type="button" className="system-name" title={`只显示${s.name}`} onClick={() => soloSystem(s.id)}>
                      <span className="system-dot" style={{ background: s.color, boxShadow: `0 0 10px ${s.color}55` }} />
                      <span className="system-label">{s.name}</span>
                      <span className="system-count">{counts[s.id]}</span>
                    </button>
                    <button type="button" role="switch" aria-checked={enabled} aria-label={`显示或隐藏${s.name}`} className="toggle" onClick={() => toggleSystem(s.id)}><span /></button>
                  </div>
                );
              })}
            </div>
            <div className="panel-foot">
              <span><b>{visibleCount.toLocaleString()}</b> 个网格可见</span>
              <button type="button" onClick={() => applyPreset([])}>清空图层</button>
            </div>
            <div className="sidebar-tip"><MousePointer2 size={13} /><span>{sex === 'female' ? '当前为成年女性参考模型。默认显示体表；可切换骨骼、内脏、神经、肌肉等图层。' : '点击模型结构查看名称与讲解；点击系统名称可单独显示。'}</span></div>
          </>
        )}

        {mode === 'course' && (
          <>
            <div className="panel-heading">
              <div><div className="eyebrow">网课目录 · {COURSE_INFO.owner}</div><h2>霍琨系统解剖学</h2></div>
              <button type="button" className="icon-btn mobile-only" aria-label="收起面板" onClick={() => setDrawerOpen(false)}><X size={18} /></button>
            </div>
            <p className="course-side-note">B 站公开目录共 <b>{COURSE_INFO.videos} 讲</b>，总时长约 {Math.round(COURSE_INFO.totalDuration / 3600)} 小时。选择讲次即可查看原创知识点解析，并联动三维模型。</p>
            <label className="course-filter">
              <span>课程章节</span>
              <select value={courseChapter} onChange={e => setCourseChapter(e.target.value)} aria-label="筛选网课章节">
                <option value="all">全部章节（{COURSE_EPISODES.length} 讲）</option>
                {COURSE_CHAPTERS.map(c => <option key={c.id} value={c.id}>{c.name}（{c.end - c.start + 1} 讲）</option>)}
              </select>
            </label>
            <div className="section-label"><span>课程讲次</span><span>{filteredCourseEpisodes.length} 讲</span></div>
            <div className="course-list" role="list" aria-label="霍琨系统解剖学课程讲次">
              {filteredCourseEpisodes.map(ep => (
                <button type="button" key={ep.p} role="listitem" className={`course-item ${courseP === ep.p ? 'active' : ''}`} aria-pressed={courseP === ep.p} onClick={() => selectCourseEpisode(ep.p)}>
                  <span className="course-item-no">{String(ep.p).padStart(2, '0')}</span>
                  <span className="course-item-main"><strong>{ep.cleanTitle}</strong><small>{ep.chapterName}</small></span>
                  <span className="course-item-time"><Clock size={11} />{formatDuration(ep.duration)}</span>
                </button>
              ))}
            </div>
            <div className="panel-foot">
              <span><b>{filteredCourseEpisodes.length}</b> 讲可查看解析</span>
              <a href={COURSE_INFO.sourceUrl} target="_blank" rel="noreferrer">官方课程主页 <ArrowUpRight size={11} /></a>
            </div>
            <div className="sidebar-tip"><Info size={13} /><span>目录与时长来自 B 站公开元数据；点击讲次查看解析，观看请前往官方视频。</span></div>
          </>
        )}

        {mode !== 'explore' && mode !== 'course' && (
          <>
            <div className="panel-heading">
              <div><div className="eyebrow">复习自测</div><h2>{mode === 'identify' ? '识图自测' : '理论自测'}</h2></div>
              <button type="button" className="icon-btn mobile-only" aria-label="收起面板" onClick={() => setDrawerOpen(false)}><X size={18} /></button>
            </div>
            <p className="quiz-intro">{mode === 'identify'
              ? '看孤立的三维模型，从四个名称中选出正确结构。答错的题自动收入错题本，答对后再移出。'
              : '系统解剖学高频选择题，覆盖运动、内脏、脉管、感觉器、神经和内分泌。每题附简明解析。'}</p>
            <div className="stat-grid">
              <div><span>已答</span><strong>{activeStats.answered}</strong></div>
              <div><span>正确率</span><strong>{activeStats.answered ? `${accuracy}%` : '—'}</strong></div>
              <div><span>错题</span><strong>{wrong[activeKind].length}</strong></div>
            </div>
            {mode === 'theory' && (
              <>
                <div className="section-label"><span>章节范围</span><span>{currentChapterLabel}</span></div>
                <div className="chapter-list">
                  {(['全部', ...CHAPTERS] as (Chapter | '全部')[]).map(ch => (
                    <button type="button" key={ch} className={theoryChapter === ch ? 'active' : ''} aria-pressed={theoryChapter === ch} onClick={() => { setTheoryChapter(ch); startQuiz('theory', { chapter: ch }); }}>
                      {ch}<span>{theoryCountByChapter(ch)}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
            {mode === 'identify' && (
              <div className="pool-note"><Target size={14} /><span>{atlas ? `${buildIdentifyCandidates(atlas).length} 个结构进入识图题库，每轮随机 10 题` : '正在准备题库…'}</span></div>
            )}
            <div className="quiz-launch">
              <button type="button" className="primary-button wide" onClick={() => startQuiz(mode === 'theory' ? 'theory' : 'identify', { chapter: mode === 'theory' ? theoryChapter : undefined })}><Play size={15} />开始新一组<small>10 题</small></button>
              <button type="button" className="ghost-button wide" disabled={wrong[activeKind].length === 0} onClick={() => startQuiz(mode === 'theory' ? 'theory' : 'identify', { onlyWrong: true })}><RefreshCw size={14} />错题重练<small>{wrong[activeKind].length} 题</small></button>
            </div>
            <div className="sidebar-tip"><Lightbulb size={13} /><span>学习记录只保存在当前浏览器；换设备或清除站点数据后不会同步。</span></div>
          </>
        )}
        <button type="button" className="sidebar-progress" onClick={openProgressPanel} aria-label="打开复习进度总览">
          <Activity size={14} /><span>复习进度</span><small>骨 {reviewStats.masteredBoneIds.length}/{BONE_INFOS.length} · 网课 {reviewStats.completed.length}/{COURSE_EPISODES.length}</small><ChevronRight size={13} />
        </button>
      </aside>

      {mode === 'explore' && (
        <>
          <div className="scene-caption"><span className="caption-line" /><span>{state.isolate && chosen ? `单独观察 · ${chosenZh ?? chosen.name}` : state.explode > 0.95 ? '结构拆解清单' : state.explode > 0.05 ? '分离中的结构' : sex === 'female' ? '成年女性参考模型 · HuBMAP HRA v1.10' : '成年男性参考模型 · BodyParts3D'}</span><span className="caption-line" /></div>

          <div className="bottom-dock glass" role="group" aria-label="模型与视角控制">
            <div className="view-group" role="group" aria-label="标准视角">
              {VIEW_LABELS.map(v => (
                <button type="button" key={v.id} title={v.title} aria-label={v.title} aria-pressed={state.view === v.id} className={state.view === v.id ? 'active' : ''} disabled={state.explode > 0.8 && v.id !== 'front'} onClick={() => setState(s => ({ ...s, view: v.id, reset: s.reset + 1, rotate: false }))}>{v.label}</button>
              ))}
            </div>
            <button type="button" className={`dock-icon rotate-btn ${state.rotate ? 'active' : ''}`} title={state.rotate ? '暂停自动旋转' : '自动旋转'} aria-label={state.rotate ? '暂停自动旋转' : '自动旋转'} disabled={state.explode >= 0.4} onClick={() => setState(s => ({ ...s, rotate: !s.rotate }))}>{state.rotate ? <Pause size={16} /> : <RotateCw size={16} />}</button>
            <span className="dock-divider" />
            <div className="explode-control">
              <div className="explode-label"><label htmlFor="explode-range">拆解程度</label><output>{Math.round(state.explode * 100)}%</output></div>
              <input id="explode-range" type="range" min={0} max={100} step={1} value={Math.round(state.explode * 100)} style={{ '--val': `${state.explode * 100}%` } as CSSProperties}
                onChange={e => { const v = Number(e.target.value); setState(s => ({ ...s, explode: v / 100, isolate: v > 0 ? false : s.isolate, view: v > 80 ? 'front' : s.view, rotate: false })); }} />
              <div className="range-ends"><span>完整</span><span>全部展开</span></div>
            </div>
            <button type="button" className="dock-reset" onClick={resetExplore} title="复位视角与图层" aria-label="复位视角与图层"><RotateCcw size={16} /><span>复位</span></button>
          </div>

          {detailOpen && chosen && (
            <aside className="right-card glass detail-sheet" aria-label="结构详情">
              <div className="detail-head">
                <div className="detail-title-wrap">
                  <div className="eyebrow"><span className="system-dot" style={{ background: dominantInfo?.color ?? '#7fe8d8' }} />{dominantInfo?.name ?? '解剖结构'}{state.isolate ? ' · 已隔离' : ''}</div>
                  <h2>{chosenZh ?? chosen.name}</h2>
                </div>
                <button type="button" className="icon-btn" aria-label="关闭详情" onClick={clearSelection}><X size={18} /></button>
              </div>
              <div className="detail-body">
                <div className="tag-row">
                  <span className="tag accent">{state.selected.length} 个模型网格</span>
                  <span className="tag">编号 {chosen.id.replace(/^FMA/, 'FMA ')}</span>
                  {boneInfo && <span className="tag bone-tag">{boneInfo.name} · {boneInfo.category}</span>}
                </div>
                {boneInfo && (
                  <section className="bone-card" aria-label={`${boneInfo.name}的骨性标志与相关部位`}>
                    <div className="bone-card-head">
                      <div><span className="bone-kicker">骨学详解 · {boneInfo.region}</span><h3>这块骨上有什么？</h3></div>
                      <div className="bone-guide-control">
                        {boneAnchors.length > 0 ? (
                          <button type="button" className={`bone-guide-toggle ${guideVisible && boneGuideEligible ? 'active' : ''}`} aria-pressed={guideVisible && boneGuideEligible} disabled={!boneGuideEligible} title={boneGuideEligible ? '显示或隐藏骨面上的编号指引' : '该分区骨块请选择整块骨查看骨面点位'} onClick={toggleBoneGuide}>
                            <Target size={12} />{boneGuideEligible ? `骨面指引 · ${guideVisible ? '开' : '关'}` : '分区骨块：见整骨点位'}
                          </button>
                        ) : <span className="bone-no-guide">暂无骨面点位</span>}
                        <span className="bone-region-dot" aria-hidden="true" />
                      </div>
                    </div>
                    <p className="bone-summary">{boneInfo.summary}</p>
                    {boneGuideEligible && guideVisible && (
                      <div className="bone-guide-hint"><Target size={14} /><span><b>骨面编号 = 下方标志编号。</b>已标出 {boneAnchors.length} 个可定位标志，点击圆点或对应条目可联动高亮；拖动旋转，背向镜头的点位会自动隐藏，转到另一面即可查看。</span></div>
                    )}
                    <div className="bone-block">
                      <h4><span>01</span>骨性标志与相关部位</h4>
                      <div className="bone-landmarks">
                        {boneInfo.landmarks.map((lm, i) => {
                          const pinNo = anchorPinNo.get(i);
                          return (
                            <button type="button" key={i} data-landmark-index={i} disabled={!pinNo} className={`bone-landmark ${pinNo ? 'has-pin' : ''} ${pinNo && activeLandmark === i ? 'active' : ''}`} aria-label={pinNo ? `骨面标志 ${pinNo}：${lm.name}` : undefined} aria-pressed={pinNo ? activeLandmark === i : undefined} onClick={pinNo ? () => selectBoneLandmark(i) : undefined}>
                              <strong>{pinNo && <span className="landmark-pin-no">{pinNo}</span>}{lm.name}</strong><p>{lm.related}</p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="bone-block">
                      <h4><span>02</span>肌肉、肌腱与韧带附着</h4>
                      <ul className="bone-list attachments">{boneInfo.attachments.map((t, i) => <li key={i}>{t}</li>)}</ul>
                    </div>
                    <div className="bone-block">
                      <h4><span>03</span>穿行血管神经、关节与毗邻</h4>
                      <ul className="bone-list relations">{boneInfo.relations.map((t, i) => <li key={i}>{t}</li>)}</ul>
                    </div>
                    <div className="bone-block clinical"><h4><span>04</span>高频临床与复习提示</h4><ul className="bone-list">{boneInfo.clinical.map((t, i) => <li key={i}>{t}</li>)}</ul></div>
                    <div className="bone-card-foot"><Lightbulb size={12} /><span>以上为骨学复习导读；左右、第 N 肋等同骨型共享本卡，具体形态以模型与教材为准。</span></div>
                  </section>
                )}
                <p className="detail-desc">{explanation(chosen.name, dominantSystem, sex)}</p>
                {relatedEpisodes.length > 0 && (
                  <div className="detail-course">
                    <div className="detail-course-head"><Video size={14} /><span>霍琨网课 · 相关部位精讲</span></div>
                    <div className="detail-course-list">
                      {relatedEpisodes.map(ep => (
                        <button type="button" key={ep.p} onClick={() => selectCourseEpisode(ep.p)}>
                          <span className="detail-course-p">第 {ep.p} 讲</span>
                          <span className="detail-course-title">{ep.cleanTitle}</span>
                          <ArrowUpRight size={13} />
                        </button>
                      ))}
                    </div>
                    <small>点击讲次查看该部位的知识点解析与视频直达入口</small>
                  </div>
                )}
                {state.isolate && <div className="isolation-note"><Focus size={14} /><span>当前只显示该结构。拖动旋转、滚轮或双指缩放，观察它的立体形态与毗邻。</span></div>}
                <div className="detail-footnote"><Info size={13} /><span>{Object.prototype.hasOwnProperty.call(EXPLANATIONS, chosen.name.toLowerCase()) ? `中文考点讲解 · ${dominantInfo?.name ?? ''}` : `所属系统概述 · ${dominantInfo?.name ?? ''}（该结构暂无专属考点讲解）`}</span></div>
              </div>
              <div className="detail-actions">
                <button type="button" className={`mastery-button ${chosenMastered ? 'mastered' : ''}`} aria-pressed={chosenMastered} onClick={toggleChosenMastery}>
                  <CheckCircle2 size={16} /><span>{chosenMastered ? (boneInfo ? '这块骨已掌握 · 点击取消' : '已掌握 · 点击取消') : (boneInfo ? '标记这块骨已掌握' : '标记为已掌握')}</span><small>{boneInfo ? `骨学进度 ${reviewStats.masteredBoneIds.length}/${BONE_INFOS.length}` : `已掌握 ${reviewStats.masteredStructures} 个非骨结构`}</small>
                </button>
                <button type="button" className="primary-button" onClick={toggleIsolate}><Focus size={16} />{state.isolate ? '显示周围结构' : '单独观察'}<ChevronRight size={16} /></button>
                <button type="button" className="ghost-button" onClick={clearSelection}>清除选择</button>
              </div>
            </aside>
          )}
        </>
      )}

      {mode === 'course' && (
        <>
          <div className="scene-caption course-caption"><span className="caption-line" /><span>网课联动 · 第 {courseEpisode.p} 讲 · {sex === 'female' ? '成年女性参考模型' : '成年男性参考模型'}</span><span className="caption-line" /></div>
          <aside className="right-card glass course-card" aria-label="网课视频解析" key={courseEpisode.p}>
            <div className="course-head">
              <div>
                <div className="eyebrow">霍琨系统解剖学 · {courseEpisode.chapterName}</div>
                <h2>{courseEpisode.cleanTitle}</h2>
              </div>
              <span className="course-badge">第 {courseEpisode.p} 讲</span>
            </div>
            <div className="course-body">
              <div className="course-meta">
                <span><Clock size={12} />{formatDuration(courseEpisode.duration)}</span>
                <span>官方分 P · 第 {courseEpisode.p} 集</span>
                <span>共 {COURSE_INFO.videos} 讲</span>
                <span className={`course-progress-pill ${courseEpisodeCompleted ? 'done' : ''}`}><CheckCircle2 size={12} />{courseEpisodeCompleted ? '本讲已完成' : '本讲待复习'}</span>
              </div>
              <a className="course-official" href={courseEpisode.url} target="_blank" rel="noreferrer">
                <span className="course-official-icon"><Play size={15} /></span>
                <span><b>去 B 站看本讲</b><small>官方独家授权视频 · 第 {courseEpisode.p} 集</small></span>
                <ArrowUpRight size={16} />
              </a>
              <div className="course-linked">
                <div className="course-linked-title"><Layers size={13} /><span>三维联动</span><small>{courseEpisode.modelSex === 'female' ? '推荐女性参考模型' : '推荐男性参考模型'}</small></div>
                <div className="course-linked-body">
                  {courseEpisode.systems.filter(id => systemById(id)).map(id => {
                    const s = systemById(id)!;
                    return <span className="course-system-chip" key={id}><i style={{ background: s.color }} />{s.name}</span>;
                  })}
                  {chosen && state.isolate && <span className="course-isolated">已隔离：{zhOf(chosen.name) ?? chosen.id.replace(/^FMA/, 'FMA ')}</span>}
                </div>
              </div>
              <h3 className="course-section"><span>01</span>本节定位与内容主线</h3>
              <p className="course-focus">{courseEpisode.focus}</p>
              <h3 className="course-section"><span>02</span>核心知识点<small>{courseEpisode.points.length} 条</small></h3>
              <ol className="course-points">
                {courseEpisode.points.map((point, i) => <li key={i}><span>{String(i + 1).padStart(2, '0')}</span><p>{point}</p></li>)}
              </ol>
              <h3 className="course-section"><span>03</span>易混辨析与复习提示</h3>
              <ul className="course-pitfalls">
                {courseEpisode.pitfalls.map((tip, i) => <li key={i}><Lightbulb size={13} /><p>{tip}</p></li>)}
              </ul>
              <div className="course-source-note"><Info size={13} /><span>本页为依据 B 站公开分 P 目录与系统解剖学大纲原创整理的知识点解析，不是原视频逐字稿，也不包含课程视频或字幕。具体讲授细节、口诀与举例以霍琨老师官方视频为准；视频版权归原作者与授权方所有。</span></div>
            </div>
            <div className="course-actions">
              <button type="button" className={`course-done-btn ${courseEpisodeCompleted ? 'done' : ''}`} aria-pressed={courseEpisodeCompleted} onClick={() => toggleEpisodeCompleted(courseEpisode.p)}>
                <CheckCircle2 size={16} /><span>{courseEpisodeCompleted ? '已复习完成 · 点击取消' : '标记本讲已复习完成'}</span><small>{reviewStats.completed.length}/{COURSE_EPISODES.length}</small>
              </button>
              <button type="button" className="primary-button wide" onClick={continueFromCourse}><Layers size={15} />在探索图谱中继续操作<ChevronRight size={15} /></button>
            </div>
          </aside>
        </>
      )}

      {quizVisible && quiz && (
        <aside className="right-card glass quiz-card" aria-live="polite">
          {!quiz.finished && activeQuestion ? (
            <>
              <div className="quiz-head">
                <div>
                  <div className="eyebrow">{quiz.kind === 'identify' ? '识图自测' : '理论自测'} · {activeQuestion.topic}</div>
                  <div className="quiz-meta"><span>第 <b>{quiz.index + 1}</b> / {quiz.questions.length} 题</span>{quiz.onlyWrong && <span className="wrong-pill">错题重练</span>}</div>
                </div>
                <div className="mini-score"><Trophy size={13} />答对 {correctCount}</div>
              </div>
              <div className="quiz-progress"><i style={{ width: `${((quiz.index + (picked !== null ? 1 : 0)) / quiz.questions.length) * 100}%` }} /></div>
              <div className="quiz-body" key={activeQuestion.qid}>
                <h2 className="quiz-stem">{activeQuestion.prompt}</h2>
                {quiz.kind === 'identify' && <p className="quiz-hint"><RotateCw size={13} />拖动模型旋转观察，滚轮或双指缩放</p>}
                <div className="options">
                  {activeQuestion.options.map((opt, idx) => {
                    let cls = '';
                    if (picked !== null) {
                      if (idx === activeQuestion.answer) cls = 'correct';
                      else if (idx === picked) cls = 'wrong';
                      else cls = 'dim';
                    }
                    return (
                      <button type="button" key={`${activeQuestion.qid}-${idx}`} className={`option ${cls}`} disabled={picked !== null} onClick={() => answerQuestion(idx)}>
                        <span className="option-letter">{'ABCD'[idx]}</span>
                        <span className="option-text">{opt}</span>
                        {picked !== null && idx === activeQuestion.answer && <Check size={17} className="option-mark" />}
                        {picked !== null && idx === picked && idx !== activeQuestion.answer && <X size={17} className="option-mark" />}
                      </button>
                    );
                  })}
                </div>
                {picked !== null && (
                  <div className={`feedback ${picked === activeQuestion.answer ? 'ok' : 'bad'}`}>
                    <div className="feedback-title">
                      {picked === activeQuestion.answer ? <><CheckCircle2 size={17} />回答正确</> : <><XCircle size={17} />回答错误 · 正确答案：{'ABCD'[activeQuestion.answer]}. {activeQuestion.options[activeQuestion.answer]}</>}
                    </div>
                    <p>{activeQuestion.explanation}</p>
                  </div>
                )}
              </div>
              <div className="quiz-foot">
                <span className="foot-note">{picked === null ? '选出你认为正确的答案' : picked === activeQuestion.answer ? '已掌握，继续保持' : '已收入错题本，稍后可重练'}</span>
                <button type="button" className="primary-button" disabled={picked === null} onClick={nextQuestion}>{quiz.index === quiz.questions.length - 1 ? '查看结果' : '下一题'}<ChevronRight size={16} /></button>
              </div>
            </>
          ) : (
            <div className="quiz-result">
              <div className="result-top">
                <div className="score-ring" style={{ '--pct': `${resultPct * 3.6}deg` } as CSSProperties}>
                  <div><strong>{correctCount}</strong><span>/{quiz.questions.length}</span></div>
                </div>
                <div className="result-copy">
                  <div className="eyebrow">本组完成 · {quiz.kind === 'identify' ? '识图自测' : '理论自测'}</div>
                  <h2>{resultPct >= 90 ? '太稳了，继续保持！' : resultPct >= 70 ? '不错，再把错题过一遍。' : resultPct >= 50 ? '基础还在，重点回看错题。' : '别着急，先把错题弄懂。'}</h2>
                  <p>本组答对 {correctCount} 题，正确率 <b>{resultPct}%</b>{quiz.onlyWrong ? ' · 错题重练' : ''}</p>
                </div>
              </div>
              <div className="result-body">
                {quiz.questions.some((q, i) => quiz.picks[i] !== q.answer) ? (
                  <>
                    <div className="section-label"><span>本组错题</span><span>{quiz.questions.filter((q, i) => quiz.picks[i] !== q.answer).length} 题</span></div>
                    <div className="result-wrong-list">
                      {quiz.questions.map((q, i) => quiz.picks[i] === q.answer ? null : (
                        <div className="wrong-item" key={q.qid}>
                          <span className="wrong-index">{String(i + 1).padStart(2, '0')}</span>
                          <div>
                            <strong>{q.kind === 'identify' ? `识别错误：${q.options[q.answer]}` : q.prompt}</strong>
                            <p>正确答案：{'ABCD'[q.answer]}. {q.options[q.answer]}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="all-correct"><Trophy size={24} /><div><strong>全部答对</strong><span>这一组没有错题，换一组继续检验吧。</span></div></div>
                )}
              </div>
              <div className="result-actions">
                <button type="button" className="primary-button" onClick={() => startQuiz(quiz.kind, { chapter: quiz.kind === 'theory' ? (quiz.onlyWrong ? theoryChapter : quiz.chapter as Chapter | '全部') : undefined })}><Shuffle size={15} />再来一组</button>
                <button type="button" className="ghost-button" disabled={wrong[quiz.kind].length === 0} onClick={() => startQuiz(quiz.kind, { onlyWrong: true })}><RefreshCw size={14} />错题重练（{wrong[quiz.kind].length}）</button>
                <button type="button" className="text-button" onClick={() => switchMode('explore')}><ChevronLeft size={14} />回到图谱探索</button>
              </div>
            </div>
          )}
        </aside>
      )}

      {searchOpen && mode === 'explore' && (
        <>
          <button type="button" className="search-backdrop" aria-label="关闭搜索" onClick={() => { setSearchOpen(false); setSearchQuery(''); }} />
          <section className="search-panel glass" role="dialog" aria-label="搜索解剖结构">
            <div className="search-box">
              <Search size={18} />
              <input autoFocus value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="搜索结构名称或编号，如：右肾、颈半棘肌、二尖瓣…" aria-label="搜索解剖结构" />
              {searchQuery && <button type="button" className="clear-query" onClick={() => setSearchQuery('')} aria-label="清空搜索">清空</button>}
              <button type="button" className="icon-btn" onClick={() => { setSearchOpen(false); setSearchQuery(''); }} aria-label="关闭搜索"><X size={17} /></button>
            </div>
            <div className="search-note">{searchQuery.trim() ? `找到相关结构，显示前 ${results.length} 条` : '高频考点 · 点击后在模型中高亮'}</div>
            <div className="search-results">
              {results.length === 0 && <div className="search-empty"><Search size={22} /><span>没有找到匹配的结构<br /><small>可以试试更短的关键词，如“半棘肌”“动脉”“神经”，或输入 FMA 编号。</small></span></div>}
              {results.map(c => {
                const zh = zhOf(c.name);
                const sys = systemById(dominantSystemOf(c.elements, atlas!));
                return (
                  <button type="button" className="search-result" key={c.id} onClick={() => chooseConcept(c)}>
                    <span className="system-dot" style={{ background: sys?.color ?? '#7fe8d8' }} />
                    <span className="result-name"><strong>{zh ?? c.name}</strong></span>
                    <span className="result-meta">{sys?.name ?? ''} · {c.elements.length} 网格</span>
                    <ChevronRight size={15} />
                  </button>
                );
              })}
            </div>
          </section>
        </>
      )}

      {progressOpen && (
        <div className="modal-backdrop progress-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) { setProgressOpen(false); setConfirmResetProgress(false); } }}>
          <section className="progress-card glass" role="dialog" aria-modal="true" aria-label="复习进度总览">
            <div className="progress-head">
              <div><div className="eyebrow">复习进度 · 仅保存在本机浏览器</div><h2>学习进度总览</h2></div>
              <button type="button" className="icon-btn" aria-label="关闭复习进度" onClick={() => { setProgressOpen(false); setConfirmResetProgress(false); }}><X size={19} /></button>
            </div>
            <div className="progress-body">
              <div className="progress-summary">
                <div className="progress-stat featured">
                  <div className="stat-ring" style={{ '--pct': `${courseDonePct}%` } as CSSProperties}><span>{courseDonePct}%</span></div>
                  <div><small>网课完成</small><strong>{reviewStats.completed.length}<i>/ {COURSE_EPISODES.length} 讲</i></strong><em>已打开 {reviewStats.visited.length} 讲</em></div>
                </div>
                <div className="progress-stat featured warm">
                  <div className="stat-ring" style={{ '--pct': `${boneDonePct}%` } as CSSProperties}><span>{boneDonePct}%</span></div>
                  <div><small>骨学掌握</small><strong>{reviewStats.masteredBoneIds.length}<i>/ {BONE_INFOS.length} 骨型</i></strong><em>已查看 {reviewStats.viewedBoneIds.length} 骨型</em></div>
                </div>
                <div className="progress-stat plain"><Eye size={20} /><div><strong>{reviewStats.viewedStructures}</strong><small>已浏览结构 · 去重</small><em>非骨结构已掌握 {reviewStats.masteredStructures}</em></div></div>
                <div className="progress-stat plain"><Trophy size={20} /><div><strong>{reviewStats.answered ? `${reviewStats.accuracy}%` : '—'}</strong><small>自测正确率</small><em>累计答对 {reviewStats.correct} / {reviewStats.answered} 题</em></div></div>
              </div>

              <div className="progress-panel">
                <div className="progress-panel-head">
                  <div><span className="progress-kicker"><Video size={13} />霍琨系统解剖学</span><h3>网课复习进度</h3></div>
                  <button type="button" className="progress-next" disabled={!reviewStats.nextIncomplete} onClick={() => { if (reviewStats.nextIncomplete) { setProgressOpen(false); selectCourseEpisode(reviewStats.nextIncomplete.p); } }}>
                    {reviewStats.nextIncomplete ? <>继续第 {reviewStats.nextIncomplete.p} 讲<ChevronRight size={14} /></> : <><Check size={14} />全部讲次已完成</>}
                  </button>
                </div>
                <div className="progress-bar" role="progressbar" aria-label="网课完成进度" aria-valuemin={0} aria-valuemax={59} aria-valuenow={reviewStats.completed.length}><i style={{ width: `${courseDonePct}%` }} /></div>
                <p className="progress-caption">标记完成 <b>{reviewStats.completed.length}</b> / {COURSE_EPISODES.length} 讲 · 已打开 <b>{reviewStats.visited.length}</b> 讲 · 今日学习 <b>{reviewStats.today.episodes}</b> 次讲次动作</p>
                <div className="chapter-progress">
                  {reviewStats.chapters.map(ch => {
                    const pct = Math.round(ch.done / ch.total * 100);
                    return (
                      <div className={`chapter-progress-item ${ch.done === ch.total ? 'done' : ''}`} key={ch.id}>
                        <div><span>{ch.name}</span><small>{ch.done}/{ch.total}</small></div>
                        <div className="chapter-progress-track"><i style={{ width: `${pct}%` }} /></div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="progress-panel">
                <div className="progress-panel-head">
                  <div><span className="progress-kicker warm"><Layers size={13} />骨学图谱 · {BONE_INFOS.length} 类骨型卡</span><h3>骨学掌握进度</h3></div>
                  <button type="button" className="progress-next warm" disabled={!reviewStats.nextBone} onClick={() => { if (reviewStats.nextBone) studyBone(reviewStats.nextBone); }}>
                    {reviewStats.nextBone ? <>学习下一块：{reviewStats.nextBone.name}<ChevronRight size={14} /></> : <><Check size={14} />全部骨型已掌握</>}
                  </button>
                </div>
                <div className="progress-bar warm" role="progressbar" aria-label="骨学掌握进度" aria-valuemin={0} aria-valuemax={BONE_INFOS.length} aria-valuenow={reviewStats.masteredBoneIds.length}><i style={{ width: `${boneDonePct}%` }} /></div>
                <p className="progress-caption">已标记掌握 <b>{reviewStats.masteredBoneIds.length}</b> / {BONE_INFOS.length} 类骨型 · 已查看 <b>{reviewStats.viewedBoneIds.length}</b> 类。左右同名骨、各序颈椎/胸椎/腰椎、各典型肋骨与各指（趾）骨共用同一骨型进度；点击模型中的具体骨可在右侧查看骨性标志、附着肌、穿行血管神经、关节与临床提示。</p>
                <div className="bone-region-progress">
                  {(['中轴骨', '上肢骨', '下肢骨'] as const).map(region => {
                    const all = BONE_INFOS.filter(b => b.region === region);
                    const done = all.filter(b => review.masteredBones[b.id]).length;
                    return <div key={region}><span>{region}</span><strong>{done}<i>/{all.length}</i></strong><small>已掌握骨型</small></div>;
                  })}
                  <div className="bone-mastered-list"><span>已掌握骨名</span><p>{reviewStats.masteredBoneIds.length ? reviewStats.masteredBoneIds.map(id => BONE_BY_ID.get(id)?.name).filter(Boolean).join('、') : '还没有标记，点击“学习下一块”开始骨学复习。'}</p></div>
                </div>
              </div>

              <div className="progress-panel">
                <div className="progress-panel-head">
                  <div><span className="progress-kicker"><Activity size={13} />最近 7 天</span><h3>学习节奏</h3></div>
                  <span className="progress-today">今天：浏览结构 <b>{reviewStats.today.structures}</b> 次 · 学习讲次 <b>{reviewStats.today.episodes}</b> 次</span>
                </div>
                <div className="activity-chart" aria-label="最近七天学习活动柱状图">
                  {reviewStats.week.map(d => {
                    const total = d.structures + d.episodes;
                    return (
                      <div className={`activity-col ${d.isToday ? 'today' : ''}`} key={d.key} title={`${d.key}：浏览结构 ${d.structures} 次，学习讲次 ${d.episodes} 次`}>
                        <span>{total || ''}</span>
                        <div className="activity-track"><i style={{ height: `${Math.max(total ? 10 : 3, Math.round(total / reviewStats.maxActivity * 100))}%` }} /></div>
                        <small>{d.label}</small>
                      </div>
                    );
                  })}
                </div>
                <div className="progress-quiz-mini">
                  <div><span>识图自测</span><b>{stats.identify.correct}/{stats.identify.answered}</b><small>错题 {wrong.identify.length} 道</small></div>
                  <div><span>理论自测</span><b>{stats.theory.correct}/{stats.theory.answered}</b><small>错题 {wrong.theory.length} 道</small></div>
                  <p><Lightbulb size={13} /><span>浏览结构自动记入进度；在结构详情点击“标记为已掌握 / 标记这块骨已掌握”，在网课讲次点击“标记本讲已复习完成”，可手动管理掌握状态。自测统计与错题本沿用原有记录。</span></p>
                </div>
              </div>
            </div>
            <div className="progress-foot">
              <div className="progress-local-note"><Info size={13} /><span>进度保存在当前浏览器 localStorage；换设备、换浏览器或清除站点数据不会同步。</span></div>
              {confirmResetProgress ? (
                <div className="progress-confirm" role="group" aria-label="确认清空复习进度"><span>仅清空浏览、掌握标记和网课完成记录，确定吗？</span><button type="button" className="danger-btn" onClick={resetLearningProgress}>确认清空</button><button type="button" className="ghost-btn" onClick={() => setConfirmResetProgress(false)}>取消</button></div>
              ) : (
                <button type="button" className="progress-reset-btn" onClick={() => setConfirmResetProgress(true)}><RotateCcw size={13} />清空复习进度</button>
              )}
            </div>
          </section>
        </div>
      )}

      {aboutOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setAboutOpen(false); }}>
          <section className="about-card glass" role="dialog" aria-modal="true" aria-label="关于解剖复习室">
            <div className="about-head">
              <div><div className="eyebrow">关于图谱</div><h2>关于图谱与使用说明</h2></div>
              <button type="button" className="icon-btn" aria-label="关闭" onClick={() => setAboutOpen(false)}><X size={19} /></button>
            </div>
            <div className="about-body">
              <div className="about-hero"><div className="brand-mark" aria-hidden="true"><Activity size={20} /></div><p>一座可以转、可以拆、可以自测的<strong>系统解剖学复习室</strong>。</p></div>
              <h3>怎么用</h3>
              <ul>
                <li><b>探索图谱：</b>左侧切换系统图层或预设；点击模型结构查看中文名称和讲解；“单独观察”可把目标从复杂的毗邻中拿出来看。</li>
                <li><b>拆解模型：</b>拖动底部“拆解程度”可把可见结构逐渐分离；全部展开后可拖动平移、点击各部分。</li>
                <li><b>识图自测：</b>模型只展示一个目标结构且隐藏名称，选出正确选项后才会显示答案与讲解；拖动能帮你看清形态。</li>
                <li><b>理论自测：</b>按章节抽题，共 61 道高频选择题。答错自动进入错题本，答对后自动移出。</li>
                <li><b>网课解析：</b>顶部“网课”进入霍琨老师《系统解剖学》59 讲配套目录。点击任意讲次，右侧显示本节定位、核心知识点与易混提示，中间三维模型按该讲主题联动；点击“去 B 站看本讲”前往官方视频。探索图谱时，选中结构详情的“霍琨网课 · 相关部位精讲”也可直接跳到对应讲次。</li>
                <li><b>骨学相关部位：</b>在探索图谱中选中任意一块骨，右侧除常规讲解外会显示“这块骨上有什么？”骨学卡：骨性标志与相关部位、肌肉/肌腱/韧带附着、穿行血管神经与关节毗邻、高频临床提示。男性完整骨架的骨、各骨型与女性模型的自身骨骼/借用骨均已接入，共 54 类骨型卡；左右同名骨、各序椎骨、典型肋骨与各指（趾）骨共用同型内容，女性骨密质/骨松质分段归入所属髋骨或股骨。</li>
                <li><b>复习进度：</b>顶部“复习进度”或左侧底部入口打开总览。自动记录已浏览结构、骨型和最近 7 天活动；在结构详情可标记“已掌握/这块骨已掌握”，在网课讲次可标记“已复习完成”。总览按 59 讲、14 章节和 54 类骨型统计，并汇总识图/理论自测正确率与错题；进度只保存在本机浏览器，可二次确认后单独清空，不影响自测统计与错题本。</li>
              </ul>
              <h3>模型与数据</h3>
              <p><b>成年男性模型：</b>三维几何来自 <b>BodyParts3D 4.0</b>（日本生命科学数据库中心 DBCLS），许可为 CC BY 4.0。使用简化后的 2,234 个网格、3,432 个命名概念、15 个分块，是全身骨、肌、血管、神经与内脏的综合参考。</p>
              <p><b>成年女性模型：</b>来自 <b>HuBMAP 人体参考图谱 3D Reference Organ Set for Female v1.10</b>（Kristen Browne、Heidi Schlehlein），基于美国国家医学图书馆 Visible Human Dataset，许可为 CC BY 4.0。模型合计 1,220 个网格（其中女性自身参考组装 964 个，另有 180 个借用男性参考骨骼、76 个供体下肢肌网格），覆盖体表与乳腺、脑与脊髓、感觉器、心脏与大血管、呼吸、消化、泌尿、淋巴及女性生殖系统等。其髋、大腿与小腿肌肉来自另一位女性——Visible Human Female 下肢数据集（Andreassen 等），未使用男性肌肉。</p>
              <p><b>女性模型请特别注意：</b>女性参考模型自身只含部分中轴骨、骨盆与膝部骨骼，颅面骨、肋骨、上肢骨、足部骨等列在“男性来源骨骼”图层，是按女性标志点分区缩放配准的男性数据；妊娠参考图层（胎盘、胎膜、脐带）默认隐藏，不属于非孕女性固有结构。两套模型均为简化参考，不含全部解剖变异，<b>不能</b>替代教材、标本实习或临床影像，也不可用于诊断、手术或体格测量。</p>
              <p>模型打包、分层思路与渲染核心参考了开源项目 <b>human-atlas</b> 与 <b>Human-Atlas_zh</b>（MIT）。本应用重做了深色界面、全量中文名词、重点结构讲解、系统归类修正，并新增识图与理论自测、错题本。临床相关内容仅作复习用途。</p>
              <p><b>网课配套解析：</b>课程目录、标题与各讲时长来自 B 站公开视频元数据（BV1S1QAY8Eqk，up 主“鼎湖影像”，霍琨老师主讲，共 59 讲，总时长约 31 小时 12 分）。本应用的 59 篇解析、451 条知识点与易混提示是依据公开分 P 主题和系统解剖学教学大纲<b>原创整理</b>的复习导读，不是对原视频的逐字转写，不代表霍琨老师或授权方的官方讲义；未下载、嵌入、上传或转载课程视频与字幕，观看请经“去 B 站看本讲”前往官方页面。课程为 B 站独家授权，版权归原作者及授权方所有。</p>
              <p className="about-note"><Info size={14} /><span><b>全量中文名称：</b>男性 2,234 个网格 / 3,432 个概念，女性 1,220 个网格 / 1,434 个唯一结构名，均已中文化。以人工精选的 308 条高频规范名词为准，其余参考 Human-Atlas_zh（MIT，含 Wikidata 中文标签）与 anatomy 社区部件名整理，统一转为简体并校订语序；女性特有结构另按 HuBMAP HRA 术语人工翻译。生僻细分结构若暂无专属考点讲解，会显示所属系统的中文概述。识图题库 108 个结构及理论题三维配图基于成年男性参考模型；在女性模式下进入自测会自动切回男性人体并提示。若某处与任课教师讲义或教材版本不一致，请以课堂要求为准。</span></p>
              <button type="button" className="about-support-link" onClick={openSupportDialog}><span className="about-support-icon"><Heart size={16} /></span><span><b>公益支持 · 自愿赞赏</b><small>如果这份免费工具帮到了你的学习，可以扫码自愿支持项目维护；不赞赏也能完整使用全部功能。</small></span><ArrowRight size={15} /></button>
              <div className="about-links">
                <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html" target="_blank" rel="noreferrer">BodyParts3D 数据许可 <ArrowUpRight size={13} /></a>
                <a href="https://github.com/ashemag/human-atlas" target="_blank" rel="noreferrer">上游 human-atlas 项目 <ArrowUpRight size={13} /></a>
                <a href="https://github.com/newStar2099/Human-Atlas_zh" target="_blank" rel="noreferrer">中文词表 Human-Atlas_zh <ArrowUpRight size={13} /></a>
                <a href="https://github.com/jixiangying/anatomy" target="_blank" rel="noreferrer">社区部件中文名参考 <ArrowUpRight size={13} /></a>
                <a href="https://doi.org/10.1093/nar/gkn613" target="_blank" rel="noreferrer">BodyParts3D 论文 <ArrowUpRight size={13} /></a>
                <a href="https://humanatlas.io/3d-reference-library" target="_blank" rel="noreferrer">HuBMAP 三维参考器官库 <ArrowUpRight size={13} /></a>
              </div>
            </div>
          </section>
        </div>
      )}

      {supportOpen && (
        <div className="modal-backdrop support-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setSupportOpen(false); }}>
          <section className="support-card glass" role="dialog" aria-modal="true" aria-labelledby="support-dialog-title">
            <div className="support-head">
              <div><div className="eyebrow"><Heart size={11} /> 公益支持 · 微信赞赏码</div><h2 id="support-dialog-title">自愿赞赏，支持免费学习工具</h2></div>
              <button type="button" className="icon-btn" aria-label="关闭公益支持" onClick={() => setSupportOpen(false)}><X size={19} /></button>
            </div>
            <div className="support-body">
              <div className="support-copy">
                <div className="support-lead"><span className="support-heart"><Heart size={20} /></span><p><strong>让这座「解剖复习室」继续免费开放</strong><br />图谱、骨学卡、网课导读和自测题库由我利用业余时间整理开发，通过公网免费提供给大家。</p></div>
                <p className="support-text">如果它确实帮到了你的学习或教学，可以自愿扫码赞赏，支持我持续维护、校对内容、更新功能，以及承担公网分发资源开销。</p>
                <ul className="support-points">
                  <li><Check size={14} /><span><b>赞赏完全自愿。</b>不设金额门槛，不赞赏也能完整使用图谱、题库、骨学指引和网课解析等全部功能。</span></li>
                  <li><Check size={14} /><span><b>不收集支付信息。</b>赞赏通过微信扫码完成，本应用不接入支付接口，不记录金额、身份或支付账号，也不会改变学习进度。</span></li>
                  <li><Check size={14} /><span><b>用于持续维护。</b>款项用于项目维护、免费内容更新与学习资源分享，让更多同学可以无门槛使用。</span></li>
                </ul>
                <p className="support-note"><Info size={13} /><span>这里展示的是创作者个人的微信赞赏码，属于自愿打赏支持，<b>不是公益募捐或慈善募捐</b>；不承诺特定公益支出比例，不提供捐赠票据或税前扣除凭证。请量力而行，谨防冒充本项目的其他收款码。</span></p>
              </div>
              <div className="support-code-col">
                <div className="support-code-kicker">微信扫一扫 · 长按识别</div>
                <figure className="support-qr">
                  <img src={`${import.meta.env.BASE_URL}donation/wechat-appreciation.png`} width={516} height={516} alt="创作者微信赞赏码，微信扫一扫或长按识别，自愿赞赏" decoding="async" />
                </figure>
                <a className="support-save" href={`${import.meta.env.BASE_URL}donation/wechat-appreciation.png`} download="anatomy-review-lab-wechat-appreciation.png"><Download size={14} />保存赞赏码</a>
                <p className="support-code-tip">手机微信长按图片识别；电脑端请打开微信「扫一扫」，或保存图片后识别。付款前请在微信内核对收款方信息。</p>
              </div>
            </div>
          </section>
        </div>
      )}

      {toast && <div className="toast glass" role="status">{toast}</div>}

      {(!atlas || (progress < 100 && !error)) && (
        <div className="loading-screen" role="status" aria-live="polite">
          <div className="loading-card glass">
            <div className="loading-orbit"><span /><Activity size={22} /></div>
            <div className="eyebrow">正在准备图谱</div>
            <h2>{atlas ? '正在拼装三维人体' : '正在打开解剖图谱'}</h2>
            <p>{atlas ? `${progress}% · 正在加载 ${atlas.parts.length.toLocaleString()} 个解剖网格` : '读取结构目录与中文名词表…'}</p>
            <div className="loading-track"><i style={{ width: `${Math.max(atlas ? progress : 6, 6)}%` }} /></div>
            <small>首次打开需加载约 33 MB 模型数据，本地服务下通常只需数秒</small>
          </div>
        </div>
      )}

      {error && (
        <div className="loading-screen" role="alert">
          <div className="loading-card glass error-card">
            <XCircle size={28} />
            <h2>模型加载遇到问题</h2>
            <p>{error}</p>
            <button type="button" className="primary-button" onClick={() => location.reload()}><RefreshCw size={15} />重新加载</button>
          </div>
        </div>
      )}
    </main>
  );
}
