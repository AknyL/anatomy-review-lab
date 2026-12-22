import { ZH_BY_EN } from './data/translations';
import ZH_ALL from './data/zh-all.json';
import ZH_FEMALE_ALL from './data/zh-female-all.json';

export type Sex = 'male' | 'female';
export type SystemId =
  | 'skeletal' | 'muscular' | 'cardiac' | 'sensory' | 'arterial' | 'venous' | 'nervous'
  | 'respiratory' | 'digestive' | 'urinary' | 'lymphatic' | 'endocrine' | 'reproductive'
  | 'integumentary' | 'connective' | 'brain' | 'pregnancy' | 'borrowed' | 'donor-muscle';

export interface SystemInfo {
  id: SystemId;
  name: string;
  en: string;
  color: string;
  description: string;
}

export const SYSTEMS: SystemInfo[] = [
  { id: 'skeletal', name: '骨骼系统', en: 'Skeletal system', color: '#eadfc8',
    description: '骨构成人体的支架，具有支持、保护、运动杠杆及造血、储钙等作用。按部位分为颅骨、躯干骨和四肢骨；成人共有 206 块骨。' },
  { id: 'borrowed', name: '男性来源骨骼', en: 'Male-derived bones', color: '#93b5c6',
    description: '这些骨骼并非女性参考模型自身采集的数据，而是来自成年男性参考模型（BodyParts3D 4.0）。女性模型自身缺少颅面骨、肋骨、上肢骨与足部骨等，上游按女性身体标志点分区缩放、配准后借用，仅用于提供整体位置与毗邻参照，不能当作女性骨骼尺寸的测量依据。' },
  { id: 'muscular', name: '肌肉系统', en: 'Muscular system', color: '#d27a6d',
    description: '骨骼肌多借肌腱附着于骨，收缩时牵引骨产生关节运动，并参与维持姿势、保护内脏和产热。每块肌都有特定的起止点、作用与神经支配。' },
  { id: 'donor-muscle', name: '供体下肢肌', en: 'Donor leg muscles', color: '#d98c80',
    description: '女性参考模型自身几乎不含全身骨骼肌，仅有眼外肌、股直肌及股四头肌腱等少量肌肉。本层髋部、大腿与小腿的肌肉来自另一位女性——可见人体女性（Visible Human Female）下肢数据集（Andreassen 等），按骨盆和下肢骨分区旋转、缩放、配准后用于参照；未借用男性肌肉。' },
  { id: 'cardiac', name: '心脏', en: 'Heart', color: '#ff7d6e',
    description: '心脏位于中纵隔内，是推动血液循环的肌性泵。四个心腔由房间隔、室间隔分开；房室瓣与动脉瓣保证血液单向流动。' },
  { id: 'sensory', name: '感觉器', en: 'Sensory organs', color: '#8ccbdc',
    description: '感觉器由感受器及其附属结构组成。本图谱以视器为主，同时包含外耳等结构；眼球壁分纤维膜、血管膜和视网膜三层。' },
  { id: 'arterial', name: '动脉', en: 'Arteries', color: '#e36055',
    description: '动脉是把血液从心室输送到全身各部的血管。肺循环的动脉内为静脉血，体循环的动脉内为动脉血；动脉分支常以行程、分布区域命名。' },
  { id: 'venous', name: '静脉', en: 'Veins', color: '#649bea',
    description: '静脉是导血回心的血管，起自毛细血管，逐渐汇合成小静脉、中静脉和大静脉，最终注入心房。分为浅静脉与深静脉，两者间有丰富的吻合。' },
  { id: 'nervous', name: '神经系统', en: 'Nervous system', color: '#f1c36c',
    description: '神经系统由中枢神经系统（脑和脊髓）与周围神经系统（脑神经、脊神经等）组成，是人体内起主导作用的调节系统。' },
  { id: 'brain', name: '脑分区', en: 'Brain regions', color: '#b7a6e8',
    description: '女性参考模型将脑进一步细分为可单独点选的脑区、皮质分区、深部核团与白质纤维束。这里的名称多来自人类脑图谱的精细分区，适合观察结构位置；部分分区命名与系统解剖学教材的概括性分叶不完全等同。' },
  { id: 'respiratory', name: '呼吸系统', en: 'Respiratory system', color: '#e9a3b1',
    description: '呼吸系统由呼吸道和肺组成。鼻、咽、喉为上呼吸道，气管及各级支气管为下呼吸道；肺泡是气体交换的场所。' },
  { id: 'digestive', name: '消化系统', en: 'Digestive system', color: '#dba671',
    description: '消化系统由消化管和消化腺组成。消化管起自口腔，经咽、食管、胃、小肠、大肠终于肛门；消化腺包括唾液腺、肝、胰及管壁内的小腺体。' },
  { id: 'urinary', name: '泌尿系统', en: 'Urinary system', color: '#b59af2',
    description: '泌尿系统由肾、输尿管、膀胱和尿道组成。肾生成尿液，输尿管输送尿液，膀胱储存尿液，尿道排出尿液。' },
  { id: 'lymphatic', name: '淋巴系统', en: 'Lymphatic organs', color: '#93c48c',
    description: '淋巴系统由淋巴管道、淋巴器官和淋巴组织组成，是静脉回流的重要辅助系统，也参与机体的免疫应答。本模型包含脾和胸腺。' },
  { id: 'endocrine', name: '内分泌系统', en: 'Endocrine system', color: '#efa9c6',
    description: '内分泌系统由独立的内分泌腺和散在于其他器官内的内分泌细胞组成，激素直接入血，调节新陈代谢、生长发育和生殖等生命活动。' },
  { id: 'reproductive', name: '生殖系统', en: 'Reproductive system', color: '#d2a8a0',
    description: '生殖系统主要功能是产生生殖细胞、繁衍后代和分泌性激素。本参考模型为成年男性，包含睾丸、附睾、输精管、精囊、前列腺和阴茎等。' },
  { id: 'pregnancy', name: '妊娠参考', en: 'Pregnancy reference', color: '#e6a1b7',
    description: '胎盘、绒毛膜板、基底板、羊膜、脐带及脐动静脉属于妊娠期参考结构，并不是非孕女性固有结构。默认不显示，可在“妊娠参考”图层手动开启观察；仅作解剖参照，不代表具体孕周或临床情况。' },
  { id: 'connective', name: '结缔组织', en: 'Connective tissue', color: '#9fc4bd',
    description: '本层收集分布在各器官间的韧带、筋膜和部分膜性结构，用于观察其连接、支持与分隔作用。' },
  { id: 'integumentary', name: '体表', en: 'Body surface', color: '#c8ae92',
    description: '皮肤及其附属结构构成人体的体表，具有屏障、感觉、体温调节和排泄等功能。' },
];

/** 女性参考模型的图层说明（同一系统在男、女模型中来源与覆盖范围不同）。 */
const FEMALE_SYSTEM_DESCRIPTIONS: Partial<Record<SystemId, string>> = {
  skeletal: '女性参考模型自身包含的骨骼主要有脊柱（颈椎、胸椎、腰椎等）、胸骨、骨盆诸骨及膝关节周围的骨性结构。颅面骨、肋骨、上肢骨与足部骨等见“男性来源骨骼”图层；观察时请区分女性自身数据与借用参照。',
  muscular: '女性参考模型自身只包含少量肌肉：眼外肌、股直肌、股四头肌腱及部分膝部肌肉。髋部、大腿和小腿的大部分肌肉列在“供体下肢肌”图层，来自另一位女性的可见人体下肢数据集；没有使用男性肌肉。',
  reproductive: '女性生殖系统由卵巢、输卵管、子宫、阴道及外生殖器等组成。卵巢产生卵子并分泌雌激素、孕激素；输卵管壶腹部是受精部位；子宫是孕育胎儿、产生月经的器官；子宫圆韧带、主韧带、骶子宫韧带及阔韧带等对子宫位置起支持作用。本模型包含成年女性盆腔生殖器官及支持韧带。',
  integumentary: '皮肤、皮下脂肪与乳房结构构成女性参考模型的体表。该层包含乳头、乳晕、乳晕结节、乳腺叶、输乳管、输乳管窦、乳房悬韧带及乳房脂肪等，适合观察成年女性体表形态与乳腺大体结构；默认显示体表，可切换至其他系统。',
  connective: '本层包含女性参考模型中的椎间盘（纤维环、髓核等）、膝关节周围软组织和部分韧带筋膜结构，用于观察其连接、支持与分隔作用。',
};

export interface Part {
  id: string;
  name: string;
  conceptId: string;
  system: SystemId;
  chunk: number;
  positions: number;
  normals: number;
  indices: number;
  vertexCount: number;
  indexCount: number;
  bounds: [number[], number[]];
}

export interface Concept {
  id: string;
  name: string;
  elements: string[];
}

export interface Atlas {
  version: string;
  sex?: string;
  source?: string;
  scope?: string;
  parts: Part[];
  concepts: Concept[];
  chunks: { url: string; bytes: number; gzip?: string; gzipBytes?: number }[];
  triangles: number;
}

export type View = 'three-quarter' | 'front' | 'back' | 'side';

export interface SceneState {
  inspectorOpen?: boolean;
  explode: number;
  visible: SystemId[];
  selected: string[];
  isolate: boolean;
  view: View;
  rotate: boolean;
  reset: number;
}

export const DEFAULT_VISIBLE: SystemId[] = ['skeletal'];

/**
 * 上游分组把少数结构放错了系统：脑室被归入 cardiac，几块下肢肌被归入 skeletal。
 * 加载时按解剖学归类纠正，便于按系统复习时得到干净的分层。
 */
const TO_MUSCULAR = new Set([
  'fibularis brevis', 'fibularis longus', 'fibularis tertius', 'tibialis anterior',
  'tibialis posterior', 'levator scapulae', 'subscapularis', 'tensor fasciae latae',
]);
const TO_NERVOUS = new Set([
  'third ventricle', 'fourth ventricle', 'interventricular foramen', 'left lateral ventricle', 'right lateral ventricle',
]);
const TO_CONNECTIVE = new Set(['iliotibial tract']);
const TO_RESPIRATORY = new Set(['thyroid cartilage', 'cricoid cartilage', 'arytenoid cartilage', 'corniculate cartilage', 'cuneiform cartilage']);

export function normalizeAtlas(raw: Atlas): Atlas {
  const fix = (system: SystemId, name: string): SystemId => {
    const n = name.toLowerCase();
    const bare = n.replace(/^(right|left) /, '');
    if (TO_MUSCULAR.has(bare) && (system === 'skeletal' || system === 'connective')) return 'muscular';
    if (TO_NERVOUS.has(n) && system === 'cardiac') return 'nervous';
    if (TO_CONNECTIVE.has(bare) && system === 'skeletal') return 'connective';
    if (TO_RESPIRATORY.has(bare) && system === 'skeletal') return 'respiratory';
    return system;
  };
  return { ...raw, parts: raw.parts.map(p => ({ ...p, system: fix(p.system, p.name) })) };
}

export function zhOf(name: string): string | undefined {
  const key = name.toLowerCase().trim();
  return ZH_BY_EN[key] ?? (ZH_ALL as Record<string, string>)[key] ?? (ZH_FEMALE_ALL as Record<string, string>)[key];
}

export function labelFor(name: string): string {
  return zhOf(name) ?? name;
}

export function systemById(id: SystemId | undefined): SystemInfo | undefined {
  return SYSTEMS.find(s => s.id === id);
}

export function systemDescription(id: SystemId | undefined, sex: Sex = 'male'): string {
  if (!id) return '';
  if (sex === 'female' && FEMALE_SYSTEM_DESCRIPTIONS[id]) return FEMALE_SYSTEM_DESCRIPTIONS[id]!;
  return systemById(id)?.description ?? '';
}

/** 男性默认显示骨架；女性默认显示成年女性体表，便于直观区分两套参考人体。 */
export function defaultVisibleFor(sex: Sex): SystemId[] {
  return sex === 'female' ? ['integumentary'] : DEFAULT_VISIBLE;
}

/**
 * 复合概念（例如 heart 同时含心肌、瓣膜、冠状动脉和心静脉）在界面中应归到
 * 学习者最熟悉的系统。按“器官系统优先于管道系统”的顺序取第一个出现的系统，
 * 而不是简单按网格数量投票，否则心脏会被归成“动脉”。
 */
const PRIMARY_PRIORITY: SystemId[] = [
  'cardiac', 'digestive', 'respiratory', 'urinary', 'reproductive', 'pregnancy', 'lymphatic', 'nervous', 'brain',
  'muscular', 'donor-muscle', 'skeletal', 'borrowed', 'sensory', 'endocrine', 'connective', 'integumentary', 'arterial', 'venous',
];

export function primarySystem(elements: string[], partsById: Map<string, Part>): SystemId | undefined {
  const present = new Set<SystemId>();
  for (const id of elements) {
    const sys = partsById.get(id)?.system;
    if (sys) present.add(sys);
  }
  for (const sys of PRIMARY_PRIORITY) if (present.has(sys)) return sys;
  return undefined;
}

/** 重点结构的中文讲解，按英文小写名检索。未收录的细小题结构回退到所属系统概述。 */
export const EXPLANATIONS: Record<string, string> = {
  'heart': '心脏位于中纵隔内，是推动血液循环的肌性泵。右心房接受静脉血经右心室泵入肺动脉（肺循环）；左心房接受肺静脉回流的动脉血，经左心室泵入主动脉（体循环）。房室瓣与动脉瓣保证血液单向流动。',
  'right atrium': '右心房位于心的右上部，接受上腔静脉、下腔静脉和冠状窦回流的静脉血，收缩时经三尖瓣口把血液送入右心室。',
  'left atrium': '左心房是四个心腔中位置最靠后的一个，接受左、右各两条肺静脉回流的动脉血，经二尖瓣口流入左心室。',
  'right ventricle': '右心室位于右心房的前下方，接受右心房来的静脉血，收缩时经肺动脉瓣口将血液射入肺动脉干，进入肺循环。',
  'left ventricle': '左心室位于右心室的左后方，室壁最厚，收缩时把血液经主动脉瓣口射入升主动脉，推动体循环。',
  'tricuspid valve': '三尖瓣位于右房室口，由前、后和隔侧三个瓣叶组成，借腱索连于乳头肌；右心室收缩时关闭，防止血液反流入右心房。',
  'mitral valve': '二尖瓣位于左房室口，由前、后两个瓣叶组成，借腱索连于乳头肌；左心室收缩时关闭，防止血液反流入左心房。',
  'aortic valve': '主动脉瓣位于左心室与升主动脉之间，由三个半月形的瓣叶组成；心室舒张时关闭，阻止主动脉内血液反流入左心室。',
  'pulmonary valve': '肺动脉瓣位于右心室与肺动脉干之间，由三个半月瓣组成；心室舒张时关闭，防止血液自肺动脉反流入右心室。',
  'right coronary artery': '右冠状动脉起自主动脉的右冠窦，沿冠状沟向右下走行，多发出后室间支；主要营养右心房、右心室、室间隔后 1/3 以及窦房结、房室结等。',
  'left coronary artery': '左冠状动脉起自左冠窦，短干向左前走行后分为前室间支和旋支；主要营养左心房、左心室及室间隔前 2/3。',
  'anterior interventricular branch of left coronary artery': '前室间支（临床常称前降支，LAD）沿前室间沟下行，多止于心尖切迹；供应室间隔前 2/3 和左、右心室前壁的一部分，是心肌梗死最常累及的血管之一。',
  'circumflex branch of left coronary artery': '旋支沿冠状沟向左后方走行，分布于左心房、左心室侧壁及后壁；其阻塞可引起左心室侧壁心肌缺血或梗死。',
  'coronary sinus': '冠状窦位于冠状沟后部、左心房与左心室之间，收集心大静脉、心中静脉、心小静脉等回流的血液，最终开口于右心房。',
  'anterior interventricular vein': '前室间静脉与左冠状动脉前室间支伴行，上行注入心大静脉或直接注入冠状窦，收集心室前壁的静脉血。',
  'aorta': '主动脉起自左心室，是体循环的动脉主干。按行程分为升主动脉、主动脉弓和降主动脉；降主动脉又分为胸主动脉与腹主动脉。',
  'ascending aorta': '升主动脉起自左心室主动脉口，向右前上方走行至右侧第 2 胸肋关节处续为主动脉弓；起始部发出左、右冠状动脉。',
  'arch of aorta': '主动脉弓呈弓形向左后方走行，其凸侧自右向左依次发出头臂干、左颈总动脉和左锁骨下动脉，是复习主动脉分支的重点。',
  'descending aorta': '降主动脉自第 4 胸椎体下缘续主动脉弓，沿脊柱前方下行，穿膈的主动脉裂孔后续为腹主动脉，分为胸主动脉和腹主动脉两部分。',
  'abdominal aorta': '腹主动脉为降主动脉的腹段，沿脊柱前方下行，发出腹腔干、肠系膜上动脉、肾动脉、生殖腺动脉、肠系膜下动脉等成单或成对的脏支，约平第 4 腰椎体下缘分左、右髂总动脉。',
  'pulmonary trunk': '肺动脉干起自右心室的动脉圆锥，向左后上方走行，在主动脉弓下方分为左、右肺动脉，将静脉血送入肺进行气体交换。',
  'superior vena cava': '上腔静脉由左、右头臂静脉在右侧第 1 胸肋结合处后方汇合而成，沿升主动脉右侧下行，注入右心房，收集头颈、上肢和胸壁等处的静脉血。',
  'inferior vena cava': '下腔静脉由左、右髂总静脉约平第 4～5 腰椎体右前方汇合而成，沿腹主动脉右侧上行，穿膈的腔静脉孔入胸腔，注入右心房，是人体最粗大的静脉。',
  'hepatic portal vein': '肝门静脉多由肠系膜上静脉与脾静脉在胰颈后方汇合而成，收集胃、小肠、大肠（至直肠上部）、胰、脾和胆囊的静脉血入肝，是复习门静脉属支与侧支循环的核心。',
  'pulmonary vein': '肺静脉通常左、右各两条（左上、左下、右上、右下），收集经肺泡气体交换后的动脉血，注入左心房。',
  'trachea': '气管位于食管前方，上接环状软骨，下行至胸骨角平面分为左、右主支气管。气管隆嵴是支气管镜检查的重要定位标志。',
  'right main bronchus': '右主支气管较粗、较短、走行较陡直，因此气管异物更易坠入右肺；左主支气管则细长而较倾斜。',
  'left main bronchus': '左主支气管细而长，走行较倾斜，约平第 6 胸椎高度经左肺门入肺；与右主支气管相比，异物较少坠入左侧。',
  'right lung': '右肺位于胸腔右侧，通常分上、中、下三叶，由斜裂和水平裂分隔。因右侧膈穹窿受肝右叶推挤而较高，右肺较左肺宽而短。',
  'left lung': '左肺位于胸腔左侧，通常分上、下两叶，仅由斜裂分隔；左肺前缘下部有心切迹，下方有小舌。',
  'upper lobe of right lung': '右肺上叶位于斜裂和水平裂上方，借水平裂与中叶相邻，借斜裂与下叶相邻。',
  'middle lobe of lung': '右肺中叶位于水平裂与斜裂之间，是右肺特有的肺叶；左肺通常只有上、下两叶。',
  'lower lobe of right lung': '右肺下叶位于斜裂的后下方，占据右肺后下部，膈面与肝右叶相邻。',
  'upper lobe of left lung': '左肺上叶位于斜裂的前上方，占左肺大部分，前缘下部有心切迹和小舌。',
  'lower lobe of left lung': '左肺下叶位于斜裂的后下方，占据左肺后下部，膈面与胃底、脾等相邻。',
  'epiglottis': '会厌是喉口的活瓣，由会厌软骨和黏膜构成。吞咽时喉上提，会厌向后下封闭喉口，防止食物误入气管。',
  'thyroid cartilage': '甲状软骨是喉软骨中最大的一块，由左、右板汇合而成；前上部正中向前突出形成喉结，是颈前重要的体表标志。',
  'cricoid cartilage': '环状软骨位于甲状软骨下方、气管上方，呈完整环形，前部窄为环状软骨弓，后部宽为环状软骨板，是呼吸道中唯一完整的软骨环。',
  'arytenoid cartilage': '杓状软骨成对，位于环状软骨板上缘两侧，呈三棱锥形，底与环状软骨构成环杓关节，声带突和肌突为喉肌、声韧带的重要附着点。',
  'esophagus': '食管是连接咽与胃的肌性管道，平分颈、胸、腹三部。全程有三处生理性狭窄：起始处、左主支气管跨越处、穿膈食管裂孔处，是异物滞留和肿瘤好发部位。',
  'stomach': '胃是消化管最膨大的部分，分贲门部、胃底、胃体和幽门部。胃可暂时储存食物，分泌胃液并对食物进行初步消化，幽门括约肌控制食糜排入十二指肠。',
  'duodenum': '十二指肠是小肠的起始部，呈“C”形包绕胰头，分上部、降部、水平部和升部。降部后内侧壁有十二指肠大乳头，是胆总管与胰管的共同开口处。',
  'jejunum': '空肠占系膜小肠的近侧 2/5，多位于腹腔左上部。管径较粗、壁较厚、血管丰富，环状襞高而密，是营养吸收的重要部位。',
  'ileum': '回肠占系膜小肠的远侧 3/5，多位于腹腔右下部。管径较细、壁较薄，环状襞低而稀，黏膜内有丰富的集合淋巴滤泡，末端连盲肠。',
  'cecum': '盲肠是大肠的起始部，位于右髂窝内，呈囊袋状，是结肠袋、结肠带和肠脂垂的汇集处；后内侧壁有阑尾根部开口。',
  'appendix': '阑尾通常位于右髂窝内，形似蚯蚓，根部连于盲肠后内侧壁，三条结肠带均汇聚于阑尾根部，是手术寻找阑尾的标志。其根部体表投影多在麦氏点。',
  'ascending colon': '升结肠起自盲肠，沿右腹后壁上行至肝右叶下方，续于结肠右曲（肝曲），为腹膜间位器官。',
  'transverse colon': '横结肠起自结肠右曲，横过腹腔至脾下方续于结肠左曲（脾曲），为腹膜内位器官，由横结肠系膜悬于腹后壁。',
  'descending colon': '降结肠起自结肠左曲，沿左腹后壁下行至左髂嵴处续于乙状结肠，为腹膜间位器官。',
  'rectum': '直肠位于盆腔后部，上接乙状结肠，下续肛管，沿骶骨、尾骨前方下行。直肠并非笔直，在矢状面有骶曲和会阴曲，在冠状面有侧曲。',
  'liver': '肝是人体最大的消化腺，主要位于右季肋区和腹上区，借镰状韧带等分为左、右两叶。肝分泌胆汁，并参与糖、脂类、蛋白质代谢及解毒。',
  'right lobe of liver': '肝右叶体积较大，位于肝门静脉右支分布区，以肝中静脉与左叶分界（Couinaud 分段）；其上膈面与右膈相贴。',
  'left lobe of liver': '肝左叶较小，位于肝门静脉左支分布区，以肝中静脉与右叶分界；镰状韧带附着于其膈面。',
  'gallbladder': '胆囊位于肝下面的胆囊窝内，由胆囊底、体、颈和胆囊管组成，具有储存和浓缩胆汁的功能。胆囊底的体表投影相当于右锁骨中线与右肋弓交点附近。',
  'pancreas': '胰腺横卧于腹后壁，分头、颈、体、尾四部。外分泌部分泌胰液经胰管排入十二指肠；内分泌部（胰岛）分泌胰岛素、胰高血糖素等，调节血糖。',
  'spleen': '脾位于左季肋区、胃底与膈之间，长轴大致与左侧第 10 肋一致。脾是人体最大的淋巴器官，具有滤血、储血、造血和免疫应答等功能。',
  'bile duct': '胆总管由肝总管和胆囊管汇合而成，向下经十二指肠上部后方、胰头后方，多与胰管汇合成肝胰壶腹，开口于十二指肠大乳头。',
  'kidney': '肾为成对的实质性器官，位于脊柱两侧、腹膜后间隙，形似蚕豆。左肾略高，右肾因肝右叶推挤而稍低；肾门是肾血管、肾盂、神经和淋巴管出入之处。',
  'right kidney': '右肾位于腹膜后间隙，因受肝右叶推挤，通常比左肾低 1～2 cm。右肾门结构由前向后依次为肾静脉、肾动脉和肾盂。',
  'left kidney': '左肾位于腹膜后间隙，上端约平第 11 胸椎下缘，下端约平第 2～3 腰椎间盘；其上方邻肾上腺，前上方邻胃底和脾。',
  'ureter': '输尿管是细长的肌性管道，起自肾盂，沿腹后壁下行入盆腔，终于膀胱。全程有三处生理性狭窄：肾盂输尿管移行处、跨过髂血管处、膀胱壁内部，是结石易滞留处。',
  'right ureter': '右输尿管起自右肾盂，沿腹后壁、腰大肌前方下行，跨过右髂血管处入盆腔，斜穿膀胱壁开口于膀胱。三处狭窄是结石易嵌顿部位。',
  'left ureter': '左输尿管起自左肾盂，沿腹后壁下行，跨过左髂血管处入盆腔，斜穿膀胱壁开口于膀胱。肾盂输尿管移行处、跨髂血管处和膀胱壁内部为三处狭窄。',
  'urinary bladder': '膀胱是储存尿液的肌性囊状器官，空虚时位于小骨盆腔内，充盈时顶端可高出耻骨联合上缘。膀胱底内面两侧输尿管口与尿道内口之间的三角形区域为膀胱三角，是肿瘤、结核和炎症的好发部位。',
  'urethra': '男性尿道兼有排尿和排精功能，长约 18～22 cm，分前列腺部、膜部和海绵体部。有三个狭窄、三个扩大和两个弯曲；耻骨前弯可随阴茎上提而消失。',
  'pituitary gland': '垂体位于蝶骨体上面的垂体窝内，是体内重要的内分泌腺。腺垂体分泌生长激素、促甲状腺激素、促肾上腺皮质激素、促性腺激素等；神经垂体储存并释放抗利尿激素和催产素。',
  'pineal body': '松果体位于间脑背侧、中脑上丘前方，属于上丘脑；可分泌褪黑素，参与调节昼夜节律，成年后常出现钙化，是影像学上的重要中线标志。',
  'right adrenal gland': '右肾上腺位于右肾上端上方，与肝右叶相邻，呈三角形或半月形；皮质由外向内分球状带、束状带和网状带，髓质分泌肾上腺素和去甲肾上腺素。',
  'left adrenal gland': '左肾上腺位于左肾上端内上方，靠近腹主动脉和胰尾，多呈半月形；皮质分泌盐皮质激素、糖皮质激素和性激素，髓质分泌儿茶酚胺。',
  'brain': '脑位于颅腔内，由端脑、间脑、中脑、脑桥、延髓和小脑组成。通常将中脑、脑桥和延髓合称脑干；脑是高级神经活动、感觉、运动与内脏调节的中枢。',
  'brainstem': '脑干自上而下由中脑、脑桥和延髓组成，向上连间脑，向下续脊髓，背侧与小脑相连。脑干内有意识觉醒、呼吸、心血管活动等基本生命中枢，以及第 Ⅲ～Ⅻ 对脑神经核。',
  'cerebellum': '小脑位于颅后窝，脑桥和延髓的背侧，上方隔小脑幕与大脑枕叶相邻。主要功能是维持身体平衡、调节肌张力和协调随意运动。',
  'pons': '脑桥位于中脑与延髓之间，形似宽阔的桥，腹侧有基底沟，两侧与小脑借小脑中脚相连。其内有三叉神经、展神经、面神经和前庭蜗神经核等。',
  'medulla oblongata': '延髓位于脑桥下方，上接脑桥，下续脊髓，腹侧前正中裂两侧有锥体。延髓内含心血管中枢、呼吸中枢等基本生命中枢，损伤可危及生命。',
  'midbrain': '中脑位于脑干最上部，以大脑脚底与脑桥分界，内有中脑水管。背侧四叠体由一对上丘和一对下丘组成：上丘与视觉反射有关，下丘与听觉传导有关。',
  'thalamus': '丘脑是间脑最大的灰质团块，成对位于第三脑室两侧，是除嗅觉外各种感觉传导通路换元后投射到大脑皮质的皮质下中枢，也参与运动调节和意识维持。',
  'hypothalamus': '下丘脑位于丘脑下沟的下方，构成第三脑室的侧壁下部和底壁。它是神经内分泌和自主神经活动的高级中枢，调节体温、摄食、水平衡、昼夜节律等。',
  'hippocampus': '海马位于颞叶内侧深部，是边缘系统的重要组成部分，与学习、记忆（尤其近期记忆）和情绪活动密切相关。',
  'amygdala': '杏仁体位于颞叶前内侧深部，属于边缘系统，主要参与情绪反应（尤其是恐惧、防御反应）以及情绪记忆的形成。',
  'corpus callosum': '胼胝体位于大脑纵裂底，是连接左、右大脑半球最大的连合纤维板，由前向后分为嘴、膝、干和压部，使两侧半球能够交换信息。',
  'internal capsule': '内囊位于尾状核、背侧丘脑与豆状核之间，是大脑皮质与皮质下中枢之间上下行投射纤维集中的部位。分前肢、膝和后肢；后肢损伤可出现对侧偏瘫、偏身感觉障碍和双眼对侧同向性偏盲（三偏综合征）。',
  'lateral ventricle': '侧脑室位于左、右大脑半球内，为成对的腔隙，左右各一，分前角、中央部、后角和下角，借左、右室间孔与第三脑室相通。',
  'third ventricle': '第三脑室是位于两侧背侧丘脑和下丘脑之间的矢状窄隙，向前外上方借左、右室间孔通侧脑室，向后下方经中脑水管通第四脑室。',
  'fourth ventricle': '第四脑室位于脑桥、延髓背侧与小脑之间，向上借中脑水管通第三脑室，向下通脊髓中央管，借正中孔和一对外侧孔通蛛网膜下隙。',
  'cerebral aqueduct': '中脑水管（Sylvius 水管）纵贯中脑，连接第三脑室与第四脑室，管腔细窄，是脑脊液循环途中最易发生梗阻的部位之一。',
  'spinal cord': '脊髓位于椎管内，上端在枕骨大孔处连延髓，成人下端约平第 1 腰椎体下缘，下端变细为脊髓圆锥。脊髓有 31 个节段：颈 8、胸 12、腰 5、骶 5、尾 1。',
  'optic nerve': '视神经由视网膜节细胞的轴突在视神经盘处集合而成，穿视神经管入颅，终于视交叉；传导视觉冲动，是第 Ⅱ 对脑神经。',
  'right eyeball': '右眼球位于右眼眶前部，由眼球壁（纤维膜、血管膜、视网膜）和眼球内容物（房水、晶状体、玻璃体）构成，是视觉感受装置的主要部分。',
  'left eyeball': '左眼球位于左眼眶前部，与右眼球结构相同：外层纤维膜（角膜、巩膜）、中层血管膜（虹膜、睫状体、脉络膜）、内层视网膜，以及房水、晶状体、玻璃体等屈光介质。',
  'cornea': '角膜占眼球纤维膜的前 1/6，无色透明、无血管而富有神经末梢，曲率较大，是眼屈光系统的重要组成部分，也是角膜反射的感受部位。',
  'lens': '晶状体位于虹膜后方、玻璃体前方，呈双凸透镜状、有弹性而透明，无血管和神经。借睫状小带连于睫状体；视近物时睫状肌收缩，晶状体变凸，屈光力增强。',
  'iris': '虹膜位于角膜后方、晶状体前方，呈圆盘状，中央有瞳孔。虹膜内含瞳孔括约肌（副交感支配，缩瞳）和瞳孔开大肌（交感支配，扩瞳），调节进入眼内的光线量。',
  'sclera': '巩膜占眼球纤维膜的后 5/6，呈乳白色、质地坚韧，具有维持眼球形状和保护眼球内容物的作用；向前接角膜，表面有眼外肌附着。',
  'choroid': '脉络膜占眼球血管膜的后部，薄而柔软，富含血管和色素，具有营养眼球内组织和遮光作用，使眼球内形成暗箱环境。',
  'vitreous body': '玻璃体充填于晶状体与视网膜之间，为无色透明的胶状物质，约占眼球容积的 4/5，具有屈光和支撑视网膜的作用。',
  'optic part of retina': '视网膜视部位于视网膜后部，紧贴脉络膜内面，含感光细胞（视锥细胞和视杆细胞）及多层神经元，是视觉冲动产生的部位。',
  'lacrimal gland': '泪腺位于眶上壁前外侧的泪腺窝内，分泌泪液，经排泄管排入结膜囊，具有湿润角膜、清洁结膜囊和杀菌作用。',
  'mandible': '下颌骨位于面颅下部，是面颅中最大的骨，分下颌体和下颌支。下颌支上端有髁突和冠突，下颌体上缘有牙槽；颞下颌关节由下颌头与颞骨下颌窝构成。',
  'maxilla': '上颌骨成对，构成颜面中部，参与构成眶下壁、鼻腔外侧壁和硬腭。上颌骨内有上颌窦，开口于中鼻道；上颌骨骨折可累及眶底和牙槽。',
  'frontal bone': '额骨位于颅前上部，构成颅盖前部、眶上壁和颅前窝底的大部分。内含额窦，开口于中鼻道；额骨与顶骨之间以冠状缝相连。',
  'parietal bone': '顶骨成对，位于颅盖中部，左右顶骨以矢状缝相连，前借冠状缝连额骨，后借人字缝连枕骨，下接颞骨等。',
  'occipital bone': '枕骨位于颅后下部，构成颅后窝的大部分，中央有枕骨大孔，两侧有枕髁与寰椎相关节，外面有枕外隆凸等骨性标志。',
  'temporal bone': '颞骨参与构成颅底和颅腔侧壁，分鳞部、鼓部、乳突部和岩部。乳突、茎突为重要体表标志；岩部内有内耳，鼓室位于鼓部与岩部之间。',
  'sphenoid bone': '蝶骨位于颅底中部，形似展翅的蝴蝶，分体、大翼、小翼和翼突。蝶骨体内的垂体窝容纳垂体，视神经管、眶上裂等有重要血管神经通过。',
  'ethmoid': '筛骨位于两眶之间，构成鼻腔外侧壁、顶壁和鼻中隔的一部分，分筛板、垂直板和筛骨迷路。筛骨迷路内有筛窦，鼻腔外侧壁可见上、中鼻甲。',
  'hyoid bone': '舌骨位于下颌骨下方、甲状软骨上方，呈马蹄铁形，分体和大角、小角，不与其他骨直接构成关节，借肌和韧带悬于颈部，是舌肌和部分舌骨下肌群的附着处。',
  'sacrum': '骶骨由 5 块骶椎融合而成，呈倒三角形，底朝上接第 5 腰椎，尖朝下接尾骨。前面光滑，有 4 对骶前孔；底前缘突出为骶岬，是骨盆界线的重要标志。',
  'atlas': '寰椎即第 1 颈椎，无椎体和棘突，由前弓、后弓和两侧块构成，承托颅骨，与枕髁构成寰枕关节，可作点头运动。',
  'axis': '枢椎即第 2 颈椎，椎体向上伸出齿突，与寰椎前弓后面的齿突凹相关节构成寰枢正中关节，是头部旋转运动的支点。',
  'clavicle': '锁骨呈“～”形，是上肢骨与躯干骨之间唯一的连结，内侧端连胸骨柄，外侧端连肩峰。锁骨中、外 1/3 交界处较细，是骨折好发部位。',
  'scapula': '肩胛骨为三角形扁骨，贴于胸廓后外侧，介于第 2～7 肋之间。背面有肩胛冈和肩峰，关节盂与肱骨头构成肩关节，喙突为重要肌和韧带附着点。',
  'humerus': '肱骨是上肢最大的长骨，分一体两端。上端有肱骨头、大结节和小结节；体后面有桡神经沟，中段骨折易伤及桡神经；下端有肱骨小头和滑车。',
  'radius': '桡骨位于前臂外侧，上端有桡骨头，下端有桡骨茎突。桡骨下端是松质骨与密质骨交界处，为骨折好发部位；桡骨可围绕尺骨作旋前、旋后运动。',
  'ulna': '尺骨位于前臂内侧，上端粗大有鹰嘴和滑车切迹，参与构成肘关节；下端较细为尺骨头和茎突。',
  'hip bone': '髋骨由髂骨、坐骨和耻骨三部分组成，幼年借 Y 形软骨相连，约 16 岁融合为一体。三骨汇合处形成髋臼，与股骨头构成髋关节。',
  'bony pelvis': '骨盆由骶骨、尾骨和左、右髋骨及其连结组成，以界线分为大骨盆和小骨盆。界线由骶岬、弓状线、耻骨梳、耻骨结节、耻骨联合上缘围成。',
  'femur': '股骨是人体最长的长骨，分一体两端。上端有股骨头、股骨颈及大、小转子；股骨颈与体之间形成颈干角，股骨颈骨折易损伤血管导致股骨头缺血性坏死。',
  'patella': '髌骨是人体最大的籽骨，位于股四头肌腱内，底朝上、尖朝下，后面与股骨髌面相关节，可保护膝关节并增加股四头肌的力臂。',
  'tibia': '胫骨位于小腿内侧，是小腿主要承重骨。上端参与构成膝关节，前缘和内侧面的体表可触及；下端内侧向下突起为内踝。',
  'fibula': '腓骨位于小腿外侧，细长，不直接参与膝关节的构成和承重。上端为腓骨头，下端为外踝；外踝比内踝略低、偏后，是踝关节稳定的重要结构。',
  'calcaneus': '跟骨是最大的跗骨，位于距骨下方，构成足的后部，后方的跟骨结节为跟腱附着处，承受人体站立时的主要重力。',
  'talus': '距骨位于胫、腓骨下方与跟骨上方，分头、颈、体三部。距骨滑车上面与胫骨下关节面及内、外踝关节面构成距小腿关节（踝关节），可完成背屈与跖屈。',
  'diaphragm': '膈为向上膨隆的扁肌，封闭胸廓下口，分隔胸腔与腹腔。有三个裂孔：腔静脉孔约平第 8 胸椎，食管裂孔约平第 10 胸椎，主动脉裂孔约平第 12 胸椎。膈是主要的呼吸肌。',
  'sternocleidomastoid': '胸锁乳突肌位于颈部两侧，起自胸骨柄前面和锁骨胸骨端，止于颞骨乳突。一侧收缩使头向同侧屈、面部转向对侧；两侧收缩可仰头或辅助吸气。',
  'gluteus maximus': '臀大肌位于臀部浅层，起自髂骨翼外面和骶、尾骨背面等，止于髂胫束和股骨臀肌粗隆。主要作用为伸髋、使大腿旋外，并维持人体直立姿势。',
  'gluteus medius': '臀中肌位于臀大肌深面，起自髂骨翼外面，止于股骨大转子。主要作用为使髋关节外展；单足站立时拉紧骨盆，防止对侧骨盆下沉。',
  'sartorius': '缝匠肌是人体最长的扁带状肌，起自髂前上棘，斜向内下止于胫骨上端内侧（鹅足）。作用为屈髋、屈膝并使大腿旋外。',
  'rectus femoris': '股直肌位于大腿前面，为股四头肌之一，起自髂前下棘，向下参与形成髌韧带止于胫骨粗隆。可屈髋关节、伸膝关节。',
  'vastus lateralis': '股外侧肌是股四头肌中体积最大的一块，位于大腿外侧，起自股骨转子间线、大转子等处，向下止于髌骨和髌韧带，主要作用为伸膝关节。',
  'soleus': '比目鱼肌位于小腿后群浅层，腓肠肌深面，起自胫、腓骨后面上部，与腓肠肌共同形成小腿三头肌，向下汇成跟腱止于跟骨结节，主要作用为跖屈踝关节。',
  'tibialis anterior': '胫骨前肌位于小腿前群，起自胫骨外侧面，止于内侧楔骨和第一跖骨底。可使踝关节背屈并使足内翻，受腓深神经支配。',
  'tibialis posterior': '胫骨后肌位于小腿后群深层，起自胫、腓骨后面及骨间膜，止于足舟骨及多数楔骨等。主要作用为跖屈踝关节并使足内翻，维持足弓。',
  'fibularis longus': '腓骨长肌位于小腿外侧群，起自腓骨外侧面，肌腱经外踝后方绕足底，止于第一跖骨底和内侧楔骨。可使足跖屈、外翻并维持横足弓。',
  'fibularis brevis': '腓骨短肌位于腓骨长肌深面，起自腓骨外侧面下部，肌腱经外踝后方止于第五跖骨粗隆，作用为足外翻和辅助跖屈。',
  'serratus anterior': '前锯肌位于胸廓侧壁，起自上 8～9 肋，止于肩胛骨内侧缘和下角。拉肩胛骨向前紧贴胸壁；受胸长神经支配，损伤后可出现“翼状肩”。',
  'supraspinatus': '冈上肌位于肩胛骨冈上窝内，肌腱经肩峰和喙肩韧带下方止于肱骨大结节上部，是肩袖的组成部分，可外展肩关节并稳定肱骨头。',
  'infraspinatus': '冈下肌位于冈下窝内，止于肱骨大结节中部，属于肩袖肌，主要使肩关节旋外并稳定肩关节。',
  'subscapularis': '肩胛下肌位于肩胛骨前面的肩胛下窝内，止于肱骨小结节，属于肩袖肌，主要使肩关节旋内并稳定肩关节。',
  'teres major': '大圆肌位于冈下肌和小圆肌下方，起自肩胛骨下角背面，止于肱骨小结节嵴，作用于肩关节旋内、内收和后伸。',
  'external oblique': '腹外斜肌位于腹前外侧壁浅层，肌纤维由外上斜向内下；其腱膜参与构成腹直肌鞘前层，下缘卷曲增厚形成腹股沟韧带。',
  'psoas major': '腰大肌位于脊柱腰段两侧，起自腰椎体侧面和横突，向下与髂肌汇合为髂腰肌，经腹股沟韧带深面止于股骨小转子，可屈髋并使大腿旋外。',
  'iliacus': '髂肌位于髂窝内，与腰大肌共同形成髂腰肌，止于股骨小转子，是髋关节强有力的屈肌，并参与维持直立姿势。',
  'tensor fasciae latae': '阔筋膜张肌位于大腿上部外侧，起自髂前上棘，移行于髂胫束，可屈髋并使阔筋膜紧张，协助稳定髋、膝关节。',

  // ── 成年女性参考模型重点结构 ───────────────────────────────────
  'uterus': '子宫位于骨盆中央、膀胱与直肠之间，呈前后略扁的倒置梨形，成年未孕女性长约 7～8 cm。自上而下分为子宫底、子宫体和子宫颈；子宫壁由外向内为浆膜、肌层和内膜。子宫内膜随月经周期发生周期性变化，是受精卵着床和胎儿发育的场所。',
  'ovary': '卵巢是成对的女性生殖腺，位于盆腔侧壁的卵巢窝内，呈扁椭圆形，左右各一。主要功能是产生并排出卵子，以及合成、分泌雌激素、孕激素和少量雄激素。',
  'left ovary': '左卵巢位于左盆腔侧壁的卵巢窝内，借卵巢悬韧带和卵巢固有韧带固定，内侧借卵巢系膜连于子宫阔韧带。产生卵子并分泌雌、孕激素。',
  'right ovary': '右卵巢位于右盆腔侧壁的卵巢窝内，毗邻髂内、外血管及输尿管盆腔段。与左卵巢共同承担排卵及分泌女性性激素的功能。',
  'fallopian tube': '输卵管为成对的肌性管道，位于子宫两侧的阔韧带上缘内，由内侧向外侧分为子宫部、峡部、壶腹部和漏斗部。壶腹部管腔宽大，是受精的常见部位；漏斗部借腹腔口与腹膜腔相通，末端有输卵管伞。',
  'fallopian tube (left)': '左输卵管位于左子宫角与左卵巢之间，分为子宫部、峡部、壶腹部和漏斗部。峡部细直，是输卵管结扎的常用部位；壶腹部是卵子受精的常见部位。',
  'fallopian tube (right)': '右输卵管位于右子宫角与右卵巢之间，由内向外分子宫部、峡部、壶腹部和漏斗部。输卵管伞在排卵时“拾卵”，壶腹部是受精常见部位，也是异位妊娠好发部位。',
  'vagina': '阴道是连接子宫与外生殖器的肌性管道，前邻膀胱和尿道，后邻直肠。阴道上端包绕子宫颈阴道部形成阴道穹，后穹最深，临床上可经阴道后穹穿刺协助诊断腹腔内出血或积液。',
  'cervix': '子宫颈是子宫下部的缩窄部分，下段伸入阴道形成宫颈阴道部，中央有子宫颈管，上通子宫腔、下开口于阴道。子宫颈外口是宫颈癌及宫颈细胞学筛查的重要部位。',
  'placenta': '胎盘是妊娠期胎儿与母体进行物质交换的重要器官，由胎儿部分的丛密绒毛膜与母体部分的底蜕膜共同构成。具有物质交换、屏障和内分泌功能；图中胎盘、胎膜与脐带属于妊娠参考结构，并非非孕女性固有结构。',
  'amnion': '羊膜是胎膜的最内层，为半透明薄膜，围成羊膜腔，腔内充满羊水。羊水可保护胎儿、缓冲外界压力，并便于胎儿活动和发育。',
  'umbilical cord': '脐带是连接胎儿与胎盘的条索状结构，含一条脐静脉和两条脐动脉，周围有华通胶包绕。脐静脉把胎盘的富氧血和营养物质输送给胎儿，脐动脉把胎儿体内的缺氧血送回胎盘。',
  'mammary gland': '乳腺位于胸前壁浅筋膜内，由 15～20 个乳腺叶组成，各腺叶借输乳管开口于乳头。乳腺导管和腺泡的发育及泌乳受雌激素、孕激素、催乳素等调节。乳房悬韧带（Cooper 韧带）连于皮肤与胸肌筋膜之间，对乳腺起支持固定作用。',
  'mammary gland (left)': '左乳腺位于左侧胸前壁，由乳腺叶、输乳管、输乳管窦、脂肪组织和乳房悬韧带等组成。乳头周围有乳晕及散在的乳晕结节（蒙氏结节）。',
  'mammary gland (right)': '右乳腺位于右侧胸前壁，与左侧对称。乳腺组织被脂肪和结缔组织分隔成叶，输乳管向乳头汇聚并膨大为输乳管窦；乳房悬韧带对乳腺起支持作用。',
  'broad ligament': '子宫阔韧带是位于子宫两侧的双层腹膜皱襞，由子宫侧缘延伸至骨盆侧壁，可分子宫系膜、输卵管系膜和卵巢系膜，内含子宫血管、神经、淋巴管及卵巢固有韧带等，对子宫位置起重要维持作用。',
  'ovarian ligament': '卵巢固有韧带是连于卵巢子宫端与子宫角之间的索状结构，包在子宫阔韧带两层之间，与卵巢悬韧带共同固定卵巢。',
  'mesosalpinx': '输卵管系膜是子宫阔韧带包绕输卵管的部分，位于输卵管与卵巢系膜根之间，内含输卵管血管、神经和淋巴管。',
};

export function explanation(name: string, system?: SystemId, sex: Sex = 'male'): string {
  return EXPLANATIONS[name.toLowerCase()] ?? systemDescription(system, sex);
}
