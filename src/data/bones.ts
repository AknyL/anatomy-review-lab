import { BONE_INFOS_AXIAL } from './bones-data-axial';
import { BONE_INFOS_UPPER } from './bones-data-upper';
import { BONE_INFOS_LOWER } from './bones-data-lower';

export interface BoneLandmark { name: string; related: string }
export interface BoneInfo {
  id: string;
  /** 规范中文骨名（骨型） */
  name: string;
  en: string;
  /** 中轴骨 / 上肢骨 / 下肢骨 */
  region: '中轴骨' | '上肢骨' | '下肢骨';
  /** 骨学分类，如“脑颅骨·不成对”“长骨” */
  category: string;
  /** 男性模型中可整块隔离观察的概念英文名 */
  concept: string;
  /** 小写英文别名（含左右侧与不同模型写法） */
  aliases: string[];
  summary: string;
  /** 骨性标志 → 其上的结构、穿行物或临床联系 */
  landmarks: BoneLandmark[];
  /** 肌肉、肌腱、韧带附着 */
  attachments: string[];
  /** 关节、重要血管神经与毗邻 */
  relations: string[];
  /** 高频临床/考试提示 */
  clinical: string[];
}

/** 生成常见双侧骨名：base / right base / left base。 */
export function sides(base: string): string[] { return [base, `right ${base}`, `left ${base}`]; }

export const BONE_INFOS: BoneInfo[] = [...BONE_INFOS_AXIAL, ...BONE_INFOS_UPPER, ...BONE_INFOS_LOWER];
export const BONE_BY_ID = new Map(BONE_INFOS.map(b => [b.id, b]));

const ORDINALS: Record<string, number> = {
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12,
};
function numberWord(token: string): number {
  return ORDINALS[token] ?? Number(token);
}

/** 将“Right humerus”“Humerus (left)”“Occipital bone (male-derived)”等统一为小写英文骨名。 */
export function normalizeBoneName(raw: string): string {
  let n = raw.toLowerCase().trim().replace(/\s+/g, ' ');
  n = n.replace(/\s*\(male-derived\)$/, '').replace(/\s*\(donor\)$/, '');
  const trailing = n.match(/^(.*?)\s*\((left|right)\)$/);
  if (trailing) n = `${trailing[2]} ${trailing[1].trim()}`;
  n = n.replace(/\s+(left|right)$/, ' $1');
  return n;
}

/**
 * 根据三维模型的英文部件名识别骨型。
 * 同一骨型的不同侧别、不同序号（如第 3～7 颈椎、第 3～10 肋、各指骨）共享一张骨学信息卡，
 * 但卡片正文仍按模型实际名称显示“第 N 肋/第 N 颈椎”等。
 */
export function boneInfoFor(rawName: string): BoneInfo | undefined {
  const raw = normalizeBoneName(rawName);
  if (!raw) return undefined;
  // 排除非骨组织与牙，避免把关节盘、软骨、牙齿等误当骨质卡片
  if (/cartilage|gingiva|tooth|teeth|dental|intervertebral disk|muscle|tract|fascia|tendon/.test(raw)) return undefined;
  // 女性参考模型把部分髋骨/股骨表示为独立的骨密质、骨松质或骨面分区，归属到相应整骨型
  if (raw === 'coccyx' || raw === 'coccyx bone') return BONE_BY_ID.get('coccyx');
  if (/^(?:(?:right|left)\s+)?(ilium|pubis|ischium)\b/.test(raw)) return BONE_BY_ID.get('hip-bone');
  if (raw.includes('femur') || raw.includes('trochlear groove') || raw.includes('intercondylar fossa') || raw.includes('distal most point of medial condyle')) return BONE_BY_ID.get('femur');

  // 椎骨：男性用序数词（First thoracic vertebra），女性用数字（Thoracic vertebra 1）
  let m = raw.match(/^(?:(right|left)\s+)?(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|\d+)\s+(cervical|thoracic|lumbar)\s+vertebra$/);
  if (!m) {
    const m2 = raw.match(/^(?:(right|left)\s+)?(cervical|thoracic|lumbar)\s+vertebra\s+(\d+)$/);
    if (m2) m = [m2[0], m2[1] ?? '', m2[3], m2[2]] as unknown as RegExpMatchArray;
  }
  if (m) {
    const n = numberWord(m[2]);
    if (m[3] === 'cervical') return BONE_BY_ID.get(n === 1 ? 'atlas' : n === 2 ? 'axis' : 'cervical');
    return BONE_BY_ID.get(m[3] === 'thoracic' ? 'thoracic-vertebra' : 'lumbar-vertebra');
  }

  // 肋骨：Right first rib / Fifth rib / Rib 5
  m = raw.match(/^(?:(right|left)\s+)?(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|\d+)\s+rib$/);
  if (m) {
    const n = numberWord(m[2]);
    if (n === 1) return BONE_BY_ID.get('rib-1');
    if (n === 2) return BONE_BY_ID.get('rib-2');
    if (n >= 3 && n <= 10) return BONE_BY_ID.get('rib-typical');
    if (n === 11) return BONE_BY_ID.get('rib-11');
    if (n === 12) return BONE_BY_ID.get('rib-12');
  }

  // 掌骨、跖骨：Right second metacarpal bone 等
  if (/^(?:(?:right|left)\s+)?(?:first|second|third|fourth|fifth|\d+)\s+metacarpal bone$/.test(raw) || raw === 'metacarpal bone') return BONE_BY_ID.get('metacarpal');
  if (/^(?:(?:right|left)\s+)?(?:first|second|third|fourth|fifth|\d+)\s+metatarsal bone$/.test(raw) || raw === 'metatarsal bone') return BONE_BY_ID.get('metatarsal');

  // 指骨/趾骨：先判足，再判手，避免足部名称含 foot/toe 时误归手骨
  if (raw.includes('phalanx') || raw.includes('phalanges')) {
    if (/toe|hallux|foot|big toe/.test(raw)) return BONE_BY_ID.get('foot-phalanx');
    if (/finger|thumb|index|middle|ring|little|hand/.test(raw)) return BONE_BY_ID.get('hand-phalanx');
  }
  if (raw === 'phalanx of finger') return BONE_BY_ID.get('hand-phalanx');
  if (raw === 'phalanx of toe') return BONE_BY_ID.get('foot-phalanx');

  // 籽骨（髌骨单独成卡）
  if (raw.includes('sesamoid')) return BONE_BY_ID.get('sesamoid');

  for (const bone of BONE_INFOS) {
    if (bone.aliases.includes(raw)) return bone;
  }
  return undefined;
}

/** 在详情面板中显示实际选中的名称（如右肱骨、第5肋），同时保留骨型卡片。 */
export function boneDisplayName(info: BoneInfo, rawName: string, zh?: string): string {
  return zh ?? rawName ?? info.name;
}

/** 供“继续学习下一块骨”使用：按骨学目录顺序返回第一块尚未掌握的骨型（优先常用大骨，再由数据顺序决定）。 */
export function nextUnmasteredBone(masteredBoneIds: Record<string, number>): BoneInfo | undefined {
  return BONE_INFOS.find(b => !masteredBoneIds[b.id]);
}
