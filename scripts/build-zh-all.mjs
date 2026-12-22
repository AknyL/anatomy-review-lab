/**
 * 生成全量中文解剖名词表 src/data/zh-all.json。
 * 数据来源：
 *  1. 本项目人工整理的 308 条高频名词（最高优先级，人卫版常用术语）；
 *  2. Human-Atlas_zh（MIT）的 terms-zh.json：人工复核 + Wikidata 中文标签 + 构词法合成；
 *  3. 对缺失条目，基于同一词干表与本项目扩充词典按解剖学中文语序合成（左右侧、序数、of 属格、并列词干）。
 * 所有繁体标签用 OpenCC 转为简体。最终要求 atlas 的全部 3432 个概念名都有中文。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as OpenCC from 'opencc-js';
import { ZH_BY_EN } from '../src/data/translations.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cv = OpenCC.Converter({ from: 't', to: 'cn' });
const atlas = JSON.parse(fs.readFileSync(path.join(root, 'public/models/atlas.json'), 'utf8'));
const atlasFemale = JSON.parse(fs.readFileSync(path.join(root, 'public/models/atlas-female.json'), 'utf8'));
const haRaw = JSON.parse(fs.readFileSync(path.join(root, 'scripts/sources/terms-zh-human-atlas-zh.json'), 'utf8'));
const upstreamSrc = fs.readFileSync(path.join(root, 'scripts/sources/compose-chinese-terms.upstream.mjs'), 'utf8');
const m = upstreamSrc.match(/const WORDS=(\{.*?\});\nconst BUILTIN=(\{.*?\});/s);
if (!m) throw new Error('无法读取上游词干表');
const UP_WORDS = JSON.parse(m[1]);
const UP_BUILTIN = JSON.parse(m[2]);
const stems = JSON.parse(fs.readFileSync(path.join(root, 'scripts/sources/anatomy-stems-zh.json'), 'utf8')).phrases;
// 可选的逐部件参考标签：原参考仓库未声明许可证，因此公开源码仓库不分发此文件。
// 显式运行 build:zh 时，如有合法取得的本地副本可放到该路径以复现历史词表；日常构建直接使用已提交的 src/data/zh-*.json。
const partLabelsPath = path.join(root, 'scripts/sources/part-labels-jxy-anatomy.json');
const partLabels = fs.existsSync(partLabelsPath) ? JSON.parse(fs.readFileSync(partLabelsPath, 'utf8')) : {};

const asciiGloss = /（[^（）]*[A-Za-z][^（）]*）|\([^()]*[A-Za-z][^()]*\)/g;
function cleanZh(raw) {
  let s = cv(String(raw).trim());
  s = s.replace(asciiGloss, '');
  s = s.replace(/\s+/g, '').replace(/\(/g, '（').replace(/\)/g, '）');
  // 自动构词偶尔会出现“静脉静脉”“牙牙”之类叠字，统一去重。
  s = s.replace(/([\u4e00-\u9fff])\1+/g, '$1');
  return s.trim();
}
const polishZh = s => String(s).replace(/\s+/g, '').replace(/\(/g, '（').replace(/\)/g, '）').replace(/([\u4e00-\u9fff])\1+/g, '$1');

// ── 人工校正表： Wikidata 直接标签中不规范/不统一/残留英文的少数条目 ───────────────
const FIX_HA = {
  'anterior cerebral artery': '大脑前动脉',
  'posterior cerebral artery': '大脑后动脉',
  'middle cerebral artery': '大脑中动脉',
  'parasympathetic ganglion': '副交感神经节',
  'organ cavity subdivision': '器官腔分区',
  'cerebral arterial circle': '大脑动脉环',
  'penis': '阴茎',
  'corona ciliaris': '睫状冠',
  'thoracic aorta': '胸主动脉',
  'common carotid artery': '颈总动脉',
  'internal carotid artery': '颈内动脉',
  'external carotid artery': '颈外动脉',
  'subclavian artery': '锁骨下动脉',
  'vertebral artery': '椎动脉',
  'internal thoracic artery': '胸廓内动脉',
  'external iliac artery': '髂外动脉',
  'internal iliac artery': '髂内动脉',
  'common iliac artery': '髂总动脉',
  'brachiocephalic artery': '头臂干',
};

const exact = new Map();
for (const [k, v] of Object.entries(haRaw)) {
  if (typeof v !== 'string' || !v.trim()) continue;
  const key = k.toLowerCase().trim();
  let zh = cleanZh(v);
  if (FIX_HA[key]) zh = FIX_HA[key];
  if (zh) exact.set(key, zh);
}
for (const [k, v] of Object.entries(stems)) {
  const key = k.toLowerCase().trim();
  if (!exact.has(key)) exact.set(key, cleanZh(v));
}
for (const [k, v] of Object.entries(UP_BUILTIN)) {
  const key = k.toLowerCase().trim();
  if (!exact.has(key)) exact.set(key, cleanZh(v));
}
// 实际可点选的 1674 个网格名：优先使用社区逐件校对表（仅采用与 FMA 英文名精确对应的条目）。
for (const [k, v] of Object.entries(partLabels)) {
  const key = k.toLowerCase().trim();
  if (!/[A-Za-z]/.test(v) && v.trim()) exact.set(key, cleanZh(v));
}
// 本项目人工表永远覆盖第三方标签。
for (const [k, v] of Object.entries(ZH_BY_EN)) exact.set(k.toLowerCase().trim(), v);

// ── 扩充词典（针对 BodyParts3D 的构词特点与心脑血管、肌肉、被膜等细分名称） ───────────
const EXTRA_WORDS = {
  // 方位、序数、数量与常用后缀
  'right': '右', 'left': '左', 'bilateral': '双侧', 'paired': '成对', 'proper': '固有', 'common': '总', 'deep': '深', 'superficial': '浅',
  'superior': '上', 'inferior': '下', 'anterior': '前', 'posterior': '后', 'medial': '内侧', 'lateral': '外侧', 'intermediate': '中间', 'middle': '中',
  'internal': '内', 'external': '外', 'proximal': '近侧', 'distal': '远侧', 'upper': '上', 'lower': '下', 'inner': '内', 'outer': '外',
  'dorsal': '背侧', 'ventral': '腹侧', 'palmar': '掌侧', 'plantar': '足底', 'volar': '掌侧', 'radial': '桡侧', 'ulnar': '尺侧', 'tibial': '胫侧', 'fibular': '腓侧', 'peroneal': '腓侧',
  'first': '第1', 'second': '第2', 'third': '第3', 'fourth': '第4', 'fifth': '第5', 'sixth': '第6', 'seventh': '第7', 'eighth': '第8', 'ninth': '第9', 'tenth': '第10', 'eleventh': '第11', 'twelfth': '第12',
  'single': '单', 'double': '双', 'multiple': '多', 'accessory': '副', 'variant': '变异', 'aberrant': '迷走', 'recurrent': '返', 'ascending': '升', 'descending': '降', 'transverse': '横', 'horizontal': '水平', 'vertical': '垂直', 'oblique': '斜', 'straight': '直', 'long': '长', 'short': '短', 'great': '大', 'small': '小', 'little': '小', 'major': '大', 'minor': '小', 'largest': '最大', 'smallest': '最小',
  // 通用解剖名词
  'branch': '支', 'branches': '支', 'trunk': '干', 'stem': '干', 'root': '根', 'wall': '壁', 'cavity': '腔', 'apex': '尖', 'base': '底', 'head': '头', 'neck': '颈', 'body': '体', 'shaft': '体', 'wing': '翼', 'process': '突', 'tubercle': '结节', 'condyle': '髁', 'fossa': '窝', 'foramen': '孔', 'canal': '管', 'groove': '沟', 'sulcus': '沟', 'gyrus': '回', 'notch': '切迹', 'spine': '棘', 'tuberosity': '粗隆', 'ramus': '支', 'hiatus': '裂孔', 'fovea': '凹', 'septum': '隔', 'isthmus': '峡', 'horn': '角', 'lobe': '叶', 'lobule': '小叶', 'border': '缘', 'margin': '缘', 'surface': '面', 'aspect': '面', 'part': '部', 'portion': '部', 'area': '区', 'zone': '区', 'region': '区', 'space': '隙', 'junction': '连接', 'sinus': '窦', 'recess': '隐窝', 'eminence': '隆起', 'crest': '嵴', 'line': '线', 'angle': '角', 'artery': '动脉', 'arteries': '动脉', 'arteriole': '小动脉', 'vein': '静脉', 'veins': '静脉', 'venule': '小静脉', 'nerve': '神经', 'nerves': '神经', 'muscle': '肌', 'muscles': '肌', 'ligament': '韧带', 'ligaments': '韧带', 'cartilage': '软骨', 'tendon': '腱', 'tendons': '腱', 'fascia': '筋膜', 'bone': '骨', 'membrane': '膜', 'gland': '腺', 'organ': '器官', 'cord': '索', 'plexus': '丛', 'ganglion': '神经节', 'node': '结', 'duct': '管', 'valve': '瓣', 'chamber': '腔', 'atrium': '心房', 'ventricle': '心室', 'disk': '盘', 'disc': '盘', 'joint': '关节', 'bursa': '囊', 'marrow': '髓', 'trabecula': '小梁', 'tonsil': '扁桃体', 'pedicle': '脚', 'lamina': '板', 'meninx': '脑膜', 'flexure': '曲', 'curvature': '曲', 'fold': '襞', 'plica': '襞', 'papilla': '乳头', 'pyramid': '锥体', 'column': '柱', 'tract': '束', 'fasciculus': '束', 'lemniscus': '丘系', 'peduncle': '脚', 'brachium': '臂', 'commissure': '连合', 'decussation': '交叉', 'chiasm': '交叉', 'nucleus': '核', 'nuclei': '核', 'cortex': '皮质', 'medulla': '髓质', 'white': '白', 'gray': '灰', 'matter': '质', 'layer': '层', 'lamella': '板层', 'tunic': '膜', 'tunica': '膜', 'sheath': '鞘', 'capsule': '囊', 'stroma': '基质', 'parenchyma': '实质', 'septation': '分隔', 'opening': '口', 'orifice': '口', 'ostium': '口', 'hilum': '门', 'hilum': '门', 'fundus': '底', 'cervix': '颈', 'corpus': '体', 'cornu': '角', 'concha': '甲', 'meatus': '道', 'antrum': '窦', 'cell': '细胞', 'cells': '细胞', 'tissue': '组织', 'cavity': '腔', 'content': '内容物', 'contents': '内容物', 'apparatus': '器', 'system': '系统', 'tree': '树', 'arch': '弓', 'ring': '环', 'circle': '环', 'loop': '袢', 'ansa': '袢', 'network': '网', 'rete': '网', 'tributary': '属支', 'tributaries': '属支', 'subdivision': '分部', 'division': '部', 'segment': '段', 'segments': '段', 'subsegment': '亚段', 'subsegmental': '亚段', 'segmental': '段', 'lobar': '叶', 'lobes': '叶', 'neck': '颈', 'fundiform': '悬韧带样', 'proper': '固有', 'external': '外', 'internal': '内', 'superficial': '浅', 'deep': '深', 'medial': '内侧', 'lateral': '外侧', 'intermediate': '中间', 'central': '中央', 'peripheral': '周围', 'marginal': '边缘', 'marginal': '缘', 'collateral': '侧副', 'communicating': '交通', 'perforating': '穿', 'perforans': '穿', 'nutrient': '滋养', 'nutricia': '滋养', 'muscular': '肌', 'cutaneous': '皮', 'mucous': '黏膜', 'serous': '浆膜', 'fibrous': '纤维', 'elastic': '弹性', 'hyaline': '透明', 'bony': '骨性', 'osseous': '骨性', 'membranous': '膜性', 'cartilaginous': '软骨性', 'synovial': '滑膜', 'tendinous': '腱性', 'aponeurotic': '腱膜性', 'subcutaneous': '皮下', 'mucosal': '黏膜', 'submucosal': '黏膜下', 'subserosal': '浆膜下', 'visceral': '脏', 'parietal': '壁', 'parietalis': '顶', 'frontal': '额', 'parietal': '顶', 'occipital': '枕', 'temporal': '颞', 'sphenoidal': '蝶', 'ethmoidal': '筛', 'zygomatic': '颧', 'maxillary': '上颌', 'mandibular': '下颌', 'palatine': '腭', 'lacrimal': '泪', 'nasal': '鼻', 'orbital': '眶', 'ocular': '眼', 'optic': '视', 'ophthalmic': '眼', 'ciliary': '睫状', 'corneal': '角膜', 'retinal': '视网膜', 'lenticular': '晶状体', 'scleral': '巩膜', 'choroidal': '脉络膜', 'meningeal': '脑膜', 'dural': '硬膜', 'cerebral': '大脑', 'cerebellar': '小脑', 'cranial': '颅', 'spinal': '脊髓', 'medullary': '延髓', 'pontine': '脑桥', 'midbrain': '中脑', 'thalamic': '丘脑', 'hypothalamic': '下丘脑', 'callosal': '胼胝体', 'hippocampal': '海马', 'caudate': '尾状', 'lentiform': '豆状', 'capsular': '囊', 'cortical': '皮质', 'subcortical': '皮质下', 'central': '中央', 'basal': '底', 'apical': '尖', 'basilar': '基底', 'lateral': '外侧', 'medial': '内侧', 'dorsal': '背', 'ventral': '腹', 'rostral': '嘴侧', 'caudal': '尾侧', 'oral': '口', 'pharyngeal': '咽', 'laryngeal': '喉', 'tracheal': '气管', 'bronchial': '支气管', 'pulmonary': '肺', 'alveolar': '肺泡', 'pleural': '胸膜', 'mediastinal': '纵隔', 'thoracic': '胸', 'intercostal': '肋间', 'subcostal': '肋下', 'phrenic': '膈', 'diaphragmatic': '膈', 'abdominal': '腹', 'pelvic': '盆', 'perineal': '会阴', 'inguinal': '腹股沟', 'femoral': '股', 'gluteal': '臀', 'sciatic': '坐骨', 'obturator': '闭孔', 'popliteal': '腘', 'genicular': '膝', 'crural': '小腿', 'tibial': '胫', 'fibular': '腓', 'peroneal': '腓', 'sural': '腓肠', 'calcaneal': '跟', 'plantar': '足底', 'dorsalis': '足背', 'pedis': '足', 'manual': '手', 'digital': '指', 'digiti': '指', 'digitorum': '指', 'pollicis': '拇', 'hallucis': '踇', 'indicis': '示指', 'carpi': '腕', 'metacarpi': '掌', 'tarsi': '跗', 'metatarsi': '跖', 'brachial': '肱', 'antebrachial': '前臂', 'cubital': '肘', 'axillary': '腋', 'subclavian': '锁骨下', 'clavicular': '锁骨', 'scapular': '肩胛', 'humeral': '肱', 'ulnar': '尺', 'radial': '桡', 'carpal': '腕', 'palmar': '掌', 'thenar': '鱼际', 'hypothenar': '小鱼际', 'pectoral': '胸', 'pectoralis': '胸', 'sternal': '胸骨', 'sternocostal': '胸肋', 'costal': '肋', 'costodiaphragmatic': '肋膈', 'scalene': '斜角', 'scalenus': '斜角肌', 'cervical': '颈', 'thoracic': '胸', 'lumbar': '腰', 'sacral': '骶', 'coccygeal': '尾', 'vertebral': '椎', 'intervertebral': '椎间', 'costovertebral': '肋椎', 'lumbosacral': '腰骶', 'iliac': '髂', 'hypogastric': '下腹', 'mesenteric': '肠系膜', 'celiac': '腹腔', 'coeliac': '腹腔', 'gastric': '胃', 'gastro': '胃', 'gastroepiploic': '胃网膜', 'gastroduodenal': '胃十二指肠', 'duodenal': '十二指肠', 'jejunal': '空肠', 'ileal': '回肠', 'ileocolic': '回结肠', 'colic': '结肠', 'colica': '结肠', 'sigmoid': '乙状结肠', 'rectal': '直肠', 'anal': '肛门', 'anorectal': '肛门直肠', 'appendicular': '阑尾', 'hepatic': '肝', 'hepatis': '肝', 'portal': '门', 'porta': '门', 'biliary': '胆', 'cystic': '胆囊', 'cholecystic': '胆囊', 'pancreatic': '胰', 'pancreaticoduodenal': '胰十二指肠', 'splenic': '脾', 'lienal': '脾', 'renal': '肾', 'suprarenal': '肾上腺', 'adrenal': '肾上腺', 'ureteric': '输尿管', 'ureteral': '输尿管', 'vesical': '膀胱', 'urethral': '尿道', 'testicular': '睾丸', 'ovarian': '卵巢', 'uterine': '子宫', 'prostatic': '前列腺', 'deferential': '输精管', 'epididymal': '附睾', 'scrotal': '阴囊', 'penile': '阴茎', 'cavernous': '海绵体', 'coronal': '冠状', 'coronary': '冠状', 'cardiac': '心', 'pericardial': '心包', 'myocardial': '心肌', 'endocardial': '心内膜', 'valvular': '瓣', 'ventricular': '室', 'atrial': '房', 'atrioventricular': '房室', 'interatrial': '房间', 'interventricular': '室间', 'intraventricular': '室内', 'septal': '间隔', 'papillary': '乳头', 'pectinate': '梳状', 'trabecular': '小梁', 'sinoatrial': '窦房', 'sinuatrial': '窦房', 'sinoatrial': '窦房', 'conducting': '传导', 'arterial': '动脉', 'venous': '静脉', 'arteriovenous': '动静脉', 'capillary': '毛细血管', 'lymphatic': '淋巴', 'lymph': '淋巴', 'thymic': '胸腺', 'tonsillar': '扁桃体', 'splenic': '脾', 'mucosa': '黏膜', 'serosa': '浆膜', 'adventitia': '外膜', 'adventitial': '外膜', 'intima': '内膜', 'media': '中膜', 'epithelial': '上皮', 'epidermal': '表皮', 'dermal': '真皮', 'hair': '毛', 'hairs': '毛', 'nail': '甲', 'skin': '皮肤', 'mammary': '乳腺', 'placental': '胎盘', 'umbilical': '脐', 'fetal': '胎儿', 'adult': '成人', 'male': '男性', 'female': '女性', 'right-sided': '右侧', 'left-sided': '左侧', 'afferent': '传入', 'efferent': '传出', 'somatic': '躯体', 'autonomic': '自主', 'sympathetic': '交感', 'parasympathetic': '副交感', 'motor': '运动', 'sensory': '感觉', 'mixed': '混合', 'special': '特殊', 'general': '一般', 'skeletal': '骨骼', 'smooth': '平滑', 'striated': '横纹', 'involuntary': '不随意', 'voluntary': '随意', 'origin': '起点', 'insertion': '止点', 'intrinsic': '内在', 'extrinsic': '外来', 'longus': '长肌', 'brevis': '短肌', 'magnus': '大肌', 'maximus': '最大肌', 'medius': '中肌', 'minimus': '最小肌', 'major': '大', 'minor': '小', 'rectus': '直肌', 'obliquus': '斜肌', 'transversus': '横肌', 'transversalis': '横肌', 'quadratus': '方肌', 'multifidus': '多裂肌', 'semispinalis': '半棘肌', 'spinalis': '棘肌', 'longissimus': '最长肌', 'iliocostalis': '髂肋肌', 'rotatores': '回旋肌', 'rotator': '回旋肌', 'interspinalis': '棘间肌', 'interspinales': '棘间肌', 'intertransversarius': '横突间肌', 'intertransversarii': '横突间肌', 'levatores': '提肌', 'levator': '提肌', 'depressor': '降肌', 'constrictor': '缩肌', 'dilator': '开大肌', 'sphincter': '括约肌', 'flexor': '屈肌', 'extensor': '伸肌', 'abductor': '展肌', 'adductor': '收肌', 'pronator': '旋前肌', 'supinator': '旋后肌', 'opponens': '对掌肌', 'lumbrical': '蚓状肌', 'lumbricals': '蚓状肌', 'interosseous': '骨间肌', 'interossei': '骨间肌', 'piriformis': '梨状肌', 'gemellus': '孖肌', 'gastrocnemius': '腓肠肌', 'soleus': '比目鱼肌', 'trapezius': '斜方肌', 'deltoid': '三角肌', 'latissimus': '背阔肌', 'dorsi': '背', 'pectoralis': '胸肌', 'intercostales': '肋间肌', 'subcostales': '肋下肌', 'serratus': '锯肌', 'scaleni': '斜角肌', 'diaphragma': '膈', 'diaphragm': '膈', 'iliopsoas': '髂腰肌', 'psoas': '腰肌', 'iliacus': '髂肌', 'gluteus': '臀肌', 'sartorius': '缝匠肌', 'gracilis': '股薄肌', 'popliteus': '腘肌', 'plantaris': '跖肌', 'tibialis': '胫骨肌', 'fibularis': '腓骨肌', 'peroneus': '腓骨肌', 'puborectalis': '耻骨直肠肌', 'pubococcygeus': '耻骨尾骨肌', 'iliococcygeus': '髂尾骨肌', 'coccygeus': '尾骨肌', 'anconeus': '肘肌', 'palmaris': '掌长肌', 'platysma': '颈阔肌', 'buccinator': '颊肌', 'masseter': '咬肌', 'temporalis': '颞肌', 'frontalis': '额肌', 'occipitalis': '枕肌', 'procerus': '降眉间肌', 'nasalis': '鼻肌', 'risorius': '笑肌', 'mentalis': '颏肌', 'orbicularis': '轮匝肌', 'corrugator': '皱眉肌', 'zygomaticus': '颧肌', 'auricularis': '耳肌', 'stapedius': '镫骨肌', 'tensor': '张肌', 'tympani': '鼓膜张肌', 'mylohyoid': '下颌舌骨肌', 'geniohyoid': '颏舌骨肌', 'stylohyoid': '茎突舌骨肌', 'digastric': '二腹肌', 'omohyoid': '肩胛舌骨肌', 'sternohyoid': '胸骨舌骨肌', 'sternothyroid': '胸骨甲状肌', 'thyrohyoid': '甲状舌骨肌', 'cricothyroid': '环甲肌', 'cricoarytenoid': '环杓肌', 'arytenoid': '杓状肌', 'aryepiglotticus': '杓会厌肌', 'thyroepiglotticus': '甲会厌肌', 'thyroarytenoid': '甲杓肌', 'vocalis': '声带肌', 'cricopharyngeus': '环咽肌', 'stylopharyngeus': '茎突咽肌', 'salpingopharyngeus': '咽鼓管咽肌', 'palatopharyngeus': '腭咽肌', 'palatoglossus': '腭舌肌', 'styloglossus': '茎突舌肌', 'hyoglossus': '舌骨舌肌', 'genioglossus': '颏舌肌', 'superior': '上', 'inferior': '下', 'latissimus': '背阔肌', 'longissimus': '最长肌', 'longus': '长肌', 'colli': '颈', 'capitis': '头', 'cervicis': '颈', 'thoracis': '胸', 'lumborum': '腰', 'costarum': '肋', 'breves': '短肌', 'longi': '长肌', 'brevis': '短肌', 'abdominis': '腹', 'thoracis': '胸', 'dorsum': '背', 'scapulae': '肩胛', 'humeri': '肱', 'femoris': '股', 'tibiae': '胫', 'fibulae': '腓', 'pedis': '足', 'manus': '手', 'digitorum': '指', 'pollicis': '拇', 'hallucis': '踇', 'indicis': '示指', 'medius': '中', 'minimi': '小', 'tertius': '第三', 'secundus': '第二', 'primus': '第一', 'accessorius': '副', 'intermedius': '中间', 'profundus': '深', 'superficialis': '浅', 'externus': '外', 'internus': '内', 'posterior': '后', 'anterior': '前', 'superior': '上', 'inferior': '下', 'transversus': '横', 'obliquus': '斜', 'rectus': '直', 'spinae': '棘', 'erector': '竖', 'splenius': '夹肌', 'semispinalis': '半棘肌', 'multifidus': '多裂肌', 'rotatores': '回旋肌', 'interspinales': '棘间肌', 'intertransversarii': '横突间肌', 'cervicis': '颈肌', 'thoracis': '胸肌', 'lumborum': '腰肌',
};

// 短语级人工/规则翻译（覆盖构词法不擅长的拉丁肌名、复合血管名等）
const EXTRA_PHRASES = {
  // 肌肉
  'semispinalis cervicis': '颈半棘肌', 'semispinalis thoracis': '胸半棘肌', 'semispinalis capitis': '头半棘肌',
  'interspinalis thoracis': '胸棘间肌', 'interspinales cervicis': '颈棘间肌', 'interspinales lumborum': '腰棘间肌',
  'intertransversarii lumborum': '腰横突间肌', 'lumbar intertransversarius': '腰横突间肌', 'lateral lumbar intertransversarius': '腰横突间外侧肌', 'medial lumbar intertransversarius': '腰横突间内侧肌',
  'levatores costarum breves': '肋提短肌', 'levatores costarum longi': '肋提长肌', 'levatores costarum': '肋提肌',
  'scalenus medius': '中斜角肌', 'scalenus anterior': '前斜角肌', 'scalenus posterior': '后斜角肌', 'scalenus minimus': '小斜角肌',
  'rectus capitis posterior major': '头后大直肌', 'rectus capitis posterior minor': '头后小直肌', 'rectus capitis anterior': '头前直肌', 'rectus capitis lateralis': '头外侧直肌',
  'obliquus capitis superior': '头上斜肌', 'obliquus capitis inferior': '头下斜肌',
  'serratus posterior superior': '上后锯肌', 'serratus posterior inferior': '下后锯肌',
  'transversus thoracis': '胸横肌', 'transversus abdominis': '腹横肌', 'rectus abdominis': '腹直肌', 'quadratus lumborum': '腰方肌',
  'longus colli': '颈长肌', 'longus capitis': '头长肌', 'rectus thoracis': '胸直肌',
  'puborectalis': '耻骨直肠肌', 'pubococcygeus': '耻骨尾骨肌', 'iliococcygeus': '髂尾骨肌', 'coccygeus': '尾骨肌', 'levator ani': '肛提肌',
  'platysma': '颈阔肌', 'anconeus': '肘肌', 'palmaris longus': '掌长肌', 'adductor minimus': '小收肌', 'adductor magnus': '大收肌', 'adductor longus': '长收肌', 'adductor brevis': '短收肌',
  'fibularis tertius': '第三腓骨肌', 'fibularis longus': '腓骨长肌', 'fibularis brevis': '腓骨短肌', 'tibialis anterior': '胫骨前肌', 'tibialis posterior': '胫骨后肌',
  'abductor pollicis longus': '拇长展肌', 'abductor pollicis brevis': '拇短展肌', 'extensor pollicis longus': '拇长伸肌', 'extensor pollicis brevis': '拇短伸肌', 'flexor pollicis longus': '拇长屈肌', 'flexor pollicis brevis': '拇短屈肌', 'adductor pollicis': '拇收肌', 'opponens pollicis': '拇对掌肌',
  'abductor hallucis': '踇展肌', 'adductor hallucis': '踇收肌', 'flexor hallucis longus': '踇长屈肌', 'flexor hallucis brevis': '踇短屈肌', 'extensor hallucis longus': '踇长伸肌', 'extensor hallucis brevis': '踇短伸肌', 'abductor digiti minimi': '小趾展肌',
  'palmaris brevis': '掌短肌', 'flexor digitorum superficialis': '指浅屈肌', 'flexor digitorum profundus': '指深屈肌', 'extensor digitorum': '指伸肌', 'extensor indicis': '示指伸肌', 'extensor digiti minimi': '小指伸肌', 'pronator teres': '旋前圆肌', 'pronator quadratus': '旋前方肌', 'brachioradialis': '肱桡肌',
  'biceps brachii': '肱二头肌', 'triceps brachii': '肱三头肌', 'quadriceps femoris': '股四头肌', 'biceps femoris': '股二头肌', 'triceps surae': '小腿三头肌',
  'sternocleidomastoid': '胸锁乳突肌', 'trapezius': '斜方肌', 'latissimus dorsi': '背阔肌', 'levator scapulae': '肩胛提肌', 'rhomboid major': '大菱形肌', 'rhomboid minor': '小菱形肌', 'serratus anterior': '前锯肌',
  'supraspinatus': '冈上肌', 'infraspinatus': '冈下肌', 'teres minor': '小圆肌', 'teres major': '大圆肌', 'subscapularis': '肩胛下肌', 'deltoid': '三角肌', 'coracobrachialis': '喙肱肌', 'brachialis': '肱肌',
  'pectoralis major': '胸大肌', 'pectoralis minor': '胸小肌', 'subclavius': '锁骨下肌', 'intercostalis externus': '肋间外肌', 'intercostalis internus': '肋间内肌', 'intercostalis intimus': '肋间最内肌',
  'iliocostalis cervicis': '颈髂肋肌', 'iliocostalis thoracis': '胸髂肋肌', 'iliocostalis lumborum': '腰髂肋肌', 'longissimus cervicis': '颈最长肌', 'longissimus thoracis': '胸最长肌', 'longissimus capitis': '头最长肌', 'spinalis cervicis': '颈棘肌', 'spinalis thoracis': '胸棘肌', 'splenius capitis': '头夹肌', 'splenius cervicis': '颈夹肌',
  'gluteus maximus': '臀大肌', 'gluteus medius': '臀中肌', 'gluteus minimus': '臀小肌', 'tensor fasciae latae': '阔筋膜张肌', 'sartorius': '缝匠肌', 'gracilis': '股薄肌', 'pectineus': '耻骨肌', 'piriformis': '梨状肌', 'obturator internus': '闭孔内肌', 'obturator externus': '闭孔外肌', 'gemellus superior': '上孖肌', 'gemellus inferior': '下孖肌', 'quadratus femoris': '股方肌',
  'rectus femoris': '股直肌', 'vastus lateralis': '股外侧肌', 'vastus medialis': '股内侧肌', 'vastus intermedius': '股中间肌', 'articularis genus': '膝关节肌', 'gastrocnemius': '腓肠肌', 'soleus': '比目鱼肌', 'plantaris': '跖肌', 'popliteus': '腘肌',
  'diaphragm': '膈', 'external oblique': '腹外斜肌', 'internal oblique': '腹内斜肌', 'transversus abdominis': '腹横肌', 'cremaster': '提睾肌', 'pyramidalis': '锥状肌',
  'masseter': '咬肌', 'temporalis': '颞肌', 'medial pterygoid': '翼内肌', 'lateral pterygoid': '翼外肌', 'buccinator': '颊肌', 'orbicularis oculi': '眼轮匝肌', 'orbicularis oris': '口轮匝肌', 'frontalis': '额肌', 'occipitalis': '枕肌', 'temporoparietalis': '颞顶肌', 'procerus': '降眉间肌', 'nasalis': '鼻肌', 'depressor septi nasi': '降鼻中隔肌', 'depressor supercilii': '降眉肌', 'corrugator supercilii': '皱眉肌', 'levator labii superioris alaeque nasi': '提上唇鼻翼肌', 'levator labii superioris': '提上唇肌', 'zygomaticus major': '颧大肌', 'zygomaticus minor': '颧小肌', 'levator anguli oris': '提口角肌', 'risorius': '笑肌', 'depressor anguli oris': '降口角肌', 'depressor labii inferioris': '降下唇肌', 'mentalis': '颏肌', 'incisivus labii superioris': '上唇切牙肌', 'incisivus labii inferioris': '下唇切牙肌', 'auricularis anterior': '耳前肌', 'auricularis superior': '耳上肌', 'auricularis posterior': '耳后肌',
  // 常用脑、脊髓、感觉器与内脏复合词
  'corona ciliaris': '睫状冠', 'ciliary body': '睫状体', 'ciliary ganglion': '睫状神经节', 'ciliary muscle': '睫状肌', 'common tendinous ring': '总腱环', 'check ligament': '节制韧带', 'tarsal plate': '睑板', 'lacrimal lake': '泪湖', 'lacrimal sac': '泪囊', 'nasolacrimal duct': '鼻泪管', 'lacrimal canaliculus': '泪小管', 'lacrimal gland': '泪腺', 'lacrimal papilla': '泪乳头', 'lacrimal punctum': '泪点', 'lacrimal caruncle': '泪阜', 'levator palpebrae superioris': '上睑提肌', 'orbicularis oculi': '眼轮匝肌', 'superior tarsal muscle': '上睑板肌', 'inferior tarsal muscle': '下睑板肌', 'suspensory ligament of lens': '晶状体悬韧带', 'ciliary zonule': '睫状小带', 'zonular fibers': '睫状小带纤维', 'corneal limbus': '角膜缘', 'scleral venous sinus': '巩膜静脉窦', 'trabecular meshwork': '小梁网', 'iris stroma': '虹膜基质', 'pupillary margin': '瞳孔缘', 'ciliary margin': '睫状缘', 'pupil': '瞳孔', 'anterior chamber': '前房', 'posterior chamber': '后房', 'vitreous chamber': '玻璃体腔', 'aqueous humor': '房水', 'vitreous humor': '玻璃体', 'cornea': '角膜', 'sclera': '巩膜', 'iris': '虹膜', 'lens': '晶状体', 'retina': '视网膜', 'choroid': '脉络膜', 'optic disc': '视神经盘', 'macula lutea': '黄斑', 'fovea centralis': '中央凹', 'ora serrata': '锯齿缘', 'conjunctiva': '结膜', 'eyelid': '眼睑', 'palpebra': '眼睑',
  'tympanic membrane': '鼓膜', 'tympanic cavity': '鼓室', 'auditory tube': '咽鼓管', 'pharyngotympanic tube': '咽鼓管', 'semicircular duct': '半规管', 'semicircular canal': '半规管', 'bony labyrinth': '骨迷路', 'membranous labyrinth': '膜迷路', 'cochlea': '耳蜗', 'cochlear duct': '蜗管', 'vestibule': '前庭', 'utricle': '椭圆囊', 'saccule': '球囊', 'ampulla': '壶腹', 'malleus': '锤骨', 'incus': '砧骨', 'stapes': '镫骨', 'external acoustic meatus': '外耳道', 'auricle': '耳廓', 'pinna': '耳廓', 'lobule of auricle': '耳垂',
  // 骨性标志与中轴骨常用词
  'vertebral body': '椎体', 'vertebral arch': '椎弓', 'vertebral foramen': '椎孔', 'spinous process': '棘突', 'transverse process': '横突', 'articular process': '关节突', 'superior articular process': '上关节突', 'inferior articular process': '下关节突', 'transverse foramen': '横突孔', 'odontoid process': '齿突', 'dens': '齿突', 'intervertebral foramen': '椎间孔', 'intervertebral disk': '椎间盘', 'annulus fibrosus': '纤维环', 'nucleus pulposus': '髓核', 'sacral promontory': '骶岬', 'sacral canal': '骶管', 'sacral hiatus': '骶管裂孔', 'anterior sacral foramina': '骶前孔', 'posterior sacral foramina': '骶后孔', 'median sacral crest': '骶正中嵴', 'auricular surface': '耳状面', 'sternal angle': '胸骨角', 'jugular notch': '颈静脉切迹', 'clavicular notch': '锁骨切迹', 'costal notch': '肋切迹', 'xiphoid process': '剑突', 'manubrium': '胸骨柄', 'body of sternum': '胸骨体', 'true rib': '真肋', 'false rib': '假肋', 'floating rib': '浮肋', 'costal cartilage': '肋软骨', 'costal groove': '肋沟', 'head of rib': '肋头', 'neck of rib': '肋颈', 'tubercle of rib': '肋结节', 'angle of rib': '肋角', 'shaft of rib': '肋体', 'intercostal space': '肋间隙', 'thoracic cage': '胸廓', 'thoracic inlet': '胸廓上口', 'thoracic outlet': '胸廓下口', 'infrasternal angle': '胸骨下角', 'subcostal angle': '肋下角', 'pelvic inlet': '骨盆上口', 'pelvic outlet': '骨盆下口', 'pelvic cavity': '盆腔', 'greater pelvis': '大骨盆', 'lesser pelvis': '小骨盆', 'pelvic brim': '骨盆界线', 'linea terminalis': '界线', 'ischial spine': '坐骨棘', 'ischial tuberosity': '坐骨结节', 'pubic symphysis': '耻骨联合', 'pubic tubercle': '耻骨结节', 'obturator foramen': '闭孔', 'acetabulum': '髋臼', 'iliac crest': '髂嵴', 'anterior superior iliac spine': '髂前上棘', 'anterior inferior iliac spine': '髂前下棘', 'posterior superior iliac spine': '髂后上棘', 'posterior inferior iliac spine': '髂后下棘', 'iliac fossa': '髂窝', 'greater sciatic notch': '坐骨大切迹', 'lesser sciatic notch': '坐骨小切迹', 'gluteal tuberosity': '臀肌粗隆', 'linea aspera': '粗线', 'femoral head': '股骨头', 'femoral neck': '股骨颈', 'greater trochanter': '大转子', 'lesser trochanter': '小转子', 'intertrochanteric crest': '转子间嵴', 'intertrochanteric line': '转子间线', 'intercondylar fossa': '髁间窝', 'patellar surface': '髌面', 'tibial plateau': '胫骨平台', 'tibial tuberosity': '胫骨粗隆', 'medial malleolus': '内踝', 'lateral malleolus': '外踝', 'calcaneal tuberosity': '跟骨结节', 'deltoid tuberosity': '三角肌粗隆', 'radial tuberosity': '桡骨粗隆', 'ulnar tuberosity': '尺骨粗隆', 'olecranon': '鹰嘴', 'coronoid process': '冠突', 'radial head': '桡骨头', 'ulnar head': '尺骨头', 'styloid process': '茎突', 'glenoid cavity': '关节盂', 'acromion': '肩峰', 'coracoid process': '喙突', 'spine of scapula': '肩胛冈', 'supraspinous fossa': '冈上窝', 'infraspinous fossa': '冈下窝', 'subscapular fossa': '肩胛下窝', 'greater tubercle': '大结节', 'lesser tubercle': '小结节', 'intertubercular sulcus': '结节间沟', 'surgical neck': '外科颈', 'anatomical neck': '解剖颈', 'radial groove': '桡神经沟', 'medial epicondyle': '内上髁', 'lateral epicondyle': '外上髁', 'capitulum': '肱骨小头', 'trochlea': '滑车', 'sacroiliac joint': '骶髂关节', 'pubic arch': '耻骨弓', 'arcuate line': '弓状线', 'pectineal line': '耻骨梳', 'obturator groove': '闭孔沟', 'ischial ramus': '坐骨支', 'pubic ramus': '耻骨支', 'inferior pubic ramus': '耻骨下支', 'superior pubic ramus': '耻骨上支', 'body of pubis': '耻骨体', 'body of ischium': '坐骨体', 'body of ilium': '髂骨体', 'ala of ilium': '髂骨翼', 'ala of sacrum': '骶骨翼', 'base of sacrum': '骶骨底', 'apex of sacrum': '骶骨尖', 'sacral cornua': '骶角', 'coccygeal cornua': '尾骨角',
  // 循环系统固定搭配
  'anterior descending branch': '前降支', 'anterior interventricular branch': '前室间支', 'posterior interventricular branch': '后室间支', 'posterior descending branch': '后降支', 'left anterior descending artery': '左冠状动脉前降支', 'right coronary artery': '右冠状动脉', 'left coronary artery': '左冠状动脉', 'circumflex branch': '旋支', 'marginal branch': '边缘支', 'diagonal branch': '对角支', 'septal branch': '间隔支', 'conus branch': '圆锥支', 'sinus node branch': '窦房结支', 'atrioventricular node branch': '房室结支', 'interventricular septal branch': '室间隔支', 'lateral ventricular branch': '心室侧支', 'anterior ventricular branch': '心室前支', 'posterior ventricular branch': '心室后支', 'atrial branch': '心房支', 'sinoatrial nodal branch': '窦房结支', 'anterior cardiac veins': '心前静脉', 'small cardiac vein': '心小静脉', 'middle cardiac vein': '心中静脉', 'great cardiac vein': '心大静脉', 'posterior vein of left ventricle': '左心室后静脉', 'left marginal vein': '左缘静脉', 'right marginal vein': '右缘静脉', 'oblique vein of left atrium': '左心房斜静脉', 'coronary sinus': '冠状窦', 'cardiac vein': '心静脉', 'cardiac veins': '心静脉', 'cardiac plexus': '心丛', 'cardiac ganglion': '心神经节', 'superficial cardiac plexus': '心浅丛', 'deep cardiac plexus': '心深丛', 'pulmonary trunk': '肺动脉干', 'ascending aorta': '升主动脉', 'aortic arch': '主动脉弓', 'descending aorta': '降主动脉', 'thoracic aorta': '胸主动脉', 'abdominal aorta': '腹主动脉', 'aortic body': '主动脉体', 'aortic sinus': '主动脉窦', 'pulmonary sinus': '肺动脉窦', 'aortic bulb': '主动脉球', 'brachiocephalic trunk': '头臂干', 'brachiocephalic artery': '头臂干', 'common carotid artery': '颈总动脉', 'internal carotid artery': '颈内动脉', 'external carotid artery': '颈外动脉', 'carotid sinus': '颈动脉窦', 'carotid body': '颈动脉体', 'carotid bifurcation': '颈动脉分叉', 'subclavian artery': '锁骨下动脉', 'vertebral artery': '椎动脉', 'internal thoracic artery': '胸廓内动脉', 'external iliac artery': '髂外动脉', 'internal iliac artery': '髂内动脉', 'common iliac artery': '髂总动脉', 'superior vena cava': '上腔静脉', 'inferior vena cava': '下腔静脉', 'hepatic portal vein': '肝门静脉', 'azygos vein': '奇静脉', 'hemiazygos vein': '半奇静脉', 'accessory hemiazygos vein': '副半奇静脉', 'brachiocephalic vein': '头臂静脉', 'internal jugular vein': '颈内静脉', 'external jugular vein': '颈外静脉', 'subclavian vein': '锁骨下静脉', 'internal thoracic vein': '胸廓内静脉', 'great saphenous vein': '大隐静脉', 'small saphenous vein': '小隐静脉', 'hepatic vein': '肝静脉', 'portal vein': '门静脉', 'superior mesenteric vein': '肠系膜上静脉', 'inferior mesenteric vein': '肠系膜下静脉', 'splenic vein': '脾静脉', 'renal vein': '肾静脉', 'gonadal vein': '生殖腺静脉', 'testicular vein': '睾丸静脉', 'ovarian vein': '卵巢静脉',
  // 结缔组织、被膜与一般解剖学实体
  'organ component': '器官组成部', 'organ component cluster': '器官组成部群', 'organ part': '器官部', 'organ part cluster': '器官部群', 'organ region': '器官区', 'organ segment': '器官段', 'organ system': '器官系统', 'organ cavity': '器官腔', 'organ with organ cavity': '有腔器官', 'organ with cavitated organ parts': '含腔性器官部的器官', 'cavitated organ': '有腔器官', 'hollow tree organ': '空腔树状器官', 'parenchymatous organ': '实质性器官', 'nonparenchymatous organ': '非实质性器官', 'lobular organ': '分叶器官', 'solid organ': '实质性器官', 'organ component cluster': '器官组成部群', 'anatomical cluster': '解剖群', 'anatomical set': '解剖集合', 'anatomical structure': '解剖结构', 'anatomical entity': '解剖实体', 'material anatomical entity': '物质性解剖实体', 'immaterial anatomical entity': '非物质性解剖实体', 'physical anatomical entity': '物理性解剖实体', 'anatomical boundary entity': '解剖边界实体', 'anatomical line': '解剖线', 'anatomical cavity': '解剖腔', 'anatomical space': '解剖隙', 'portion of connective tissue': '部分结缔组织', 'connective tissue': '结缔组织', 'irregular connective tissue': '不规则结缔组织', 'mucoid tissue': '黏液样组织', 'adipose tissue': '脂肪组织', 'cartilage tissue': '软骨组织', 'bone tissue': '骨组织', 'osseous tissue': '骨组织', 'muscle tissue': '肌肉组织', 'nervous tissue': '神经组织', 'epithelial tissue': '上皮组织', 'epithelium': '上皮', 'endothelium': '内皮', 'mesothelium': '间皮', 'skeletal ligament': '骨骼韧带', 'nonskeletal ligament': '非骨骼韧带', 'ligament organ': '韧带器官', 'tendon organ': '腱器官', 'cartilage organ': '软骨器官', 'mucous membrane': '黏膜', 'serous membrane': '浆膜', 'synovial membrane': '滑膜', 'fibrous membrane': '纤维膜', 'basement membrane': '基膜', 'interosseous membrane': '骨间膜', 'fascia': '筋膜', 'fascia lata': '阔筋膜', 'thoracolumbar fascia': '胸腰筋膜', 'linea alba': '白线', 'tendinous intersection': '腱划', 'aponeurosis': '腱膜', 'raphe': '缝', 'pterygomandibular raphe': '翼下颌缝', 'conus elasticus': '弹性圆锥', 'cricothyroid ligament': '环甲韧带', 'thyrohyoid membrane': '甲状舌骨膜', 'vocal ligament': '声韧带', 'vestibular ligament': '前庭韧带', 'elastic cone': '弹性圆锥', 'cavernous organ': '海绵体器官', 'zone of cavernous organ': '海绵体器官区', 'erectile tissue': '勃起组织', 'zone of continuity': '连续性区', 'surface': '表面', 'internal surface': '内面', 'external surface': '外面', 'anterior surface': '前面', 'posterior surface': '后面', 'superior surface': '上面', 'inferior surface': '下面', 'medial surface': '内侧面', 'lateral surface': '外侧面', 'diaphragmatic surface': '膈面', 'visceral surface': '脏面', 'mediastinal surface': '纵隔面', 'costal surface': '肋面', 'pelvic surface': '盆面', 'dorsal surface': '背侧面', 'ventral surface': '腹侧面', 'base of skull': '颅底', 'cranial cavity': '颅腔', 'vertebral canal': '椎管', 'thoracic cavity': '胸腔', 'abdominal cavity': '腹腔', 'pelvic cavity': '盆腔', 'peritoneal cavity': '腹膜腔', 'pleural cavity': '胸膜腔', 'pericardial cavity': '心包腔', 'mediastinum': '纵隔', 'retroperitoneum': '腹膜后间隙', 'peritoneum': '腹膜', 'mesentery': '肠系膜', 'mesocolon': '结肠系膜', 'transverse mesocolon': '横结肠系膜', 'sigmoid mesocolon': '乙状结肠系膜', 'mesoappendix': '阑尾系膜', 'mesentery of small intestine': '小肠系膜', 'mesentery of large intestine': '大肠系膜', 'greater omentum': '大网膜', 'lesser omentum': '小网膜', 'omental bursa': '网膜囊', 'hepatorenal recess': '肝肾隐窝', 'epiploic foramen': '网膜孔',
  // 第二轮补全：BodyParts3D 中的细分结构、复合概念与集合概念
  'cartilage organ component': '软骨器官组成部', 'neural tree organ': '神经树状器官', 'segment of neural tree organ': '神经树状器官段', 'ileocecal junction': '回盲部',
  'infrahyoid muscle': '舌骨下肌', 'suprahyoid muscle': '舌骨上肌', 'muscle of palate': '腭肌', 'uvular muscle': '腭垂肌', 'extrahepatic bile duct': '肝外胆管',
  'taenia coli': '结肠带', 'taenia mesocolica': '结肠系膜带', 'taenia omentalis': '网膜带', 'taenia libera': '独立带',
  'hepatovenous subsector': '肝静脉亚段', 'hepatovenous segment ii': '肝静脉段Ⅱ', 'hepatovenous segment iii': '肝静脉段Ⅲ', 'hepatovenous segment iv': '肝静脉段Ⅳ', 'hepatovenous segment v': '肝静脉段Ⅴ', 'hepatovenous segment vi': '肝静脉段Ⅵ', 'hepatovenous segment vii': '肝静脉段Ⅶ', 'hepatovenous segment viii': '肝静脉段Ⅷ', 'hepatovenous segment ix': '肝静脉段Ⅸ',
  'iliolumbar vein': '髂腰静脉', 'zone of corpus spongiosum of penis': '阴茎尿道海绵体区', 'peritoneal mesentery': '腹膜系膜',
  'prevertebral muscle': '椎前肌', 'postvertebral muscle': '椎后肌', 'superficial postvertebral muscle': '椎后浅层肌', 'intermediate postvertebral muscle': '椎后中层肌', 'deep postvertebral muscle': '椎后深层肌', 'posterior suboccipital muscle': '枕下后肌', 'anterior suboccipital muscle': '枕下前肌',
  'medial circumflex femoral vein': '旋股内侧静脉', 'lateral circumflex femoral vein': '旋股外侧静脉',
  'branch of anterior choroidal artery to posterior limb of internal capsule': '脉络膜前动脉至内囊后肢支', 'branch of right anterior choroidal artery to posterior limb of right internal capsule': '右脉络膜前动脉至右内囊后肢支', 'branch of left anterior choroidal artery to posterior limb of left internal capsule': '左脉络膜前动脉至左内囊后肢支',
  'medial frontobasal artery': '额底内侧动脉', 'lateral frontobasal artery': '额底外侧动脉', 'intermediomedial branch': '中间内侧支', 'precuneal branch': '楔前支', 'polar temporal artery': '颞极动脉',
  'superior terminal branch': '上终支', 'inferior terminal branch': '下终支', 'terminal branch': '终支', 'prefrontal artery': '额前动脉',
  'branch of middle cerebral artery to angular gyrus': '大脑中动脉至角回支', 'branch of right middle cerebral artery to right angular gyrus': '右大脑中动脉至右角回支', 'branch of left middle cerebral artery to left angular gyrus': '左大脑中动脉至左角回支',
  'precentral sulcus': '中央前沟', 'artery of precentral sulcus': '中央前沟动脉', 'precommunicating part': '交通前部', 'postcommunicating part': '交通后部',
  'thalamoperforating artery': '丘脑穿动脉', 'thalamogeniculate artery': '丘脑膝状体动脉', 'splenial artery': '胼胝体压部动脉',
  'superior vermian branch': '上蚓支', 'medial branch': '内侧支', 'superior cerebellar artery': '小脑上动脉',
  'vascular tree organ': '血管树器官', 'region of vascular tree organ': '血管树器官区', 'laryngopharynx': '喉咽', 'corticomedullary organ': '皮髓质器官',
  'auriculotemporal part of head': '头部耳颞部', 'cardinal segment of brain': '脑基本段', 'tuber cinereum': '灰结节', 'heterogeneous cluster': '异质群', 'set of heterogeneous clusters': '异质群集合',
  'parasympathetic nervous system': '副交感神经系统', 'autonomic nervous system': '自主神经系统', 'subdivisionof autonomic nervous system': '自主神经系统分部',
  'articular disk of symphysis': '联合关节盘', 'leaf of cardiac valve': '心瓣膜瓣叶',
  'accessory subsuperior branch': '副亚上支', 'subsuperior branch': '亚上支', 'laterobasal branch': '外侧底支', 'mediobasal branch': '内侧底支', 'posterior basal segmental artery': '后底段动脉',
  'epidermis': '表皮', 'facial hairs': '面部毛发', 'hairs': '毛发', 'set of facial hairs': '面部毛发', 'set of hairs': '毛发', 'perforating arteries': '穿动脉',
  'thoracodorsal vein': '胸背静脉', 'interspinales lumborum': '腰棘间肌', 'interspinales cervicis': '颈棘间肌', 'anterior cervical intertransversarii': '颈前横突间肌', 'posterior cervical intertransversarii': '颈后横突间肌',
  'oesophageal branches': '食管支', 'calcaneal branches': '跟支', 'posterior tibial artery': '胫后动脉', 'membrane organ component': '膜性器官组成部',
  'intracranial branch': '颅内支', 'circumflex scapular vein': '旋肩胛静脉', 'anterior circumflex humeral vein': '旋肱前静脉',
  'cardinal organ part': '器官主要部', 'lobular organ component': '分叶器官组成部', 'organ component layer': '器官组成部层', 'lobular segment': '小叶段',
  'cell part cluster': '细胞部群', 'neuraxis': '神经轴', 'subarachnoid incisure': '蛛网膜下切迹', 'interpeduncular fossa': '脚间窝', 'anatomical compartment space': '解剖隔室',
  'ligament organ component': '韧带器官组成部', 'internal gray matter component': '灰质内部组成部', 'vascular layer': '血管膜', 'region of vascular layer of eyeball': '眼球血管膜区',
  'cranial dura mater': '硬脑膜', 'apicoposterior bronchopulmonary segment': '尖后支气管肺段', 'axial skeletal system': '中轴骨骼系统', 'axial skeleton': '中轴骨骼', 'apicoposterior segmental vein': '尖后段静脉',
  'subaortic curtain of left ventricle': '左心室主动脉下幕', 'outflow part': '流出部', 'inflow part': '流入部', 'outflow tract': '流出道', 'inflow tract': '流入道',
  'peritoneal sac': '腹膜囊', 'hemiliver': '半肝', 'back of neck': '颈后部', 'back of thorax': '胸后部', 'hip': '髋', 'pulmonary vascular system': '肺血管系统',
  'gastrointestinal tract': '消化道', 'upper gastrointestinal tract': '上消化道', 'lower gastrointestinal tract': '下消化道', 'orbit': '眶', 'cheek': '颊', 'viscerocranium': '面颅',
  'vascular layer of eyeball': '眼球血管膜', 'faucial part of mouth': '口腔咽部', 'intrahepatic biliary tree': '肝内胆管树', 'inferomedial': '内下', 'bronchial tree': '支气管树',
  'inferomedial branch': '内下支', 'apicoposterior division': '尖后支', 'upper lobar artery': '上叶动脉', 'cervical vertebrae': '颈椎', 'thoracic vertebrae': '胸椎', 'lumbar vertebrae': '腰椎', 'cervical vertebra': '颈椎', 'thoracic vertebra': '胸椎', 'lumbar vertebra': '腰椎',
  'limbic lobe': '边缘叶', 'deep fascial system': '深筋膜系统', 'patellar part': '髌部', 'knee': '膝', 'subendocardial layer': '心内膜下层', 'myocardium': '心肌', 'pulmopleural compartment': '肺胸膜隔室', 'subcortex': '皮质下', 'archicortex': '原皮质', 'prefrontal cortex': '前额叶皮质', 'hippocampal formation': '海马结构', 'pancreaticobiliary system': '胰胆系统', 'basicranial part of head proper': '头部固有颅底部',
  'superior vena caval tree': '上腔静脉树', 'inferior vena caval tree': '下腔静脉树', 'subarachnoid space': '蛛网膜下隙',
  'subdivision of auriculotemporal part of head': '头部耳颞部分部', 'subdivision of cardinal body part': '基本身体部分部', 'cardinal tissue part': '基本组织部', 'heterogeneous clusters': '异质群',
};

// 第三轮人工校对：修正自动构词中的语序、错别字与不规范术语，并覆盖实际可点选但无参考标签的部件。
const OVERRIDES = {
  // 实际网格名（1674 个部件中参考表未收录者）
  'external anal sphincter': '肛门外括约肌', 'thoracic rotator': '胸回旋肌', 'spinalis': '棘肌',
  'central canal of spinal cord': '脊髓中央管', 'choroid plexus of cerebral hemisphere': '大脑半球脉络丛', 'mammillary body': '乳头体', 'stria terminalis': '终纹', 'tentorium cerebelli': '小脑幕', 'celiac artery': '腹腔干',
  'tributary of middle hepatic vein': '肝中静脉属支', 'marginal colic artery': '结肠边缘动脉', 'deep dorsal vein of penis': '阴茎背深静脉', 'superficial dorsal vein of penis': '阴茎背浅静脉',
  'dorsal digital artery of foot': '趾背动脉', 'plantar metatarsal artery': '跖底动脉', 'dorsal metacarpal vein': '掌背静脉', 'plantar metatarsal vein': '跖底静脉', 'common palmar digital vein': '指掌侧总静脉', 'middle hepatic vein': '肝中静脉',
  'marginal branch of right coronary artery': '右冠状动脉右缘支', 'anterior cardiac vein': '心前静脉', 'septal branch of anterior interventricular artery': '前室间动脉间隔支', 'transverse arytenoid': '杓横肌', 'oblique arytenoid': '杓斜肌',
  'intervertebral disk of axis': '枢椎间盘', 'trunk of gastroduodenal artery': '胃十二指肠动脉干', 'hepatic artery proper': '肝固有动脉', 'anterior inferior pancreaticoduodenal artery': '胰十二指肠前下动脉', 'posterior inferior pancreaticoduodenal artery': '胰十二指肠后下动脉', 'anterior superior pancreaticoduodenal artery': '胰十二指肠前上动脉', 'posterior superior pancreaticoduodenal artery': '胰十二指肠后上动脉',
  'anterior cecal artery': '盲肠前动脉', 'posterior cecal artery': '盲肠后动脉', 'caudal pancreatic artery': '胰尾动脉', 'dorsal pancreatic artery': '胰背动脉', 'inferior pancreatic artery': '胰下动脉', 'great pancreatic artery': '胰大动脉',
  'inferior phrenic vein': '膈下静脉', 'superior phrenic vein': '膈上静脉', 'marginal artery of colon': '结肠边缘动脉', 'median sacral vein': '骶正中静脉', 'median sacral artery': '骶正中动脉', 'ascending lumbar vein': '腰升静脉', 'superior rectal artery': '直肠上动脉', 'superior rectal vein': '直肠上静脉', 'inferior rectal artery': '直肠下动脉', 'inferior rectal vein': '直肠下静脉', 'middle rectal artery': '直肠中动脉', 'middle rectal vein': '直肠中静脉',
  'lateral lumbar intertransversarius': '腰外侧横突间肌', 'medial lumbar intertransversarius': '腰内侧横突间肌',
  // 其余概念（用于搜索、提示与亚结构描述）
  'cavity of cardiac chamber': '心腔', 'cephalic vein': '头静脉', 'trunk of branch of coeliac artery': '腹腔干分支主干', 'trunk of branch of hepatic portal vein': '肝门静脉分支主干', 'trunk of branch of middle cerebral artery': '大脑中动脉分支主干', 'trunk of inferior terminal branch of middle cerebral artery': '大脑中动脉下终支主干', 'trunk of inferior terminal branch of right middle cerebral artery': '右大脑中动脉下终支主干', 'trunk of inferior terminal branch of left middle cerebral artery': '左大脑中动脉下终支主干', 'trunk of right middle cerebral artery': '右大脑中动脉主干', 'trunk of left middle cerebral artery': '左大脑中动脉主干', 'musculature of subdivision of trunk': '躯干肌群', 'skeletal system of trunk': '躯干骨骼系统', 'branch of medial branch of superior cerebellar artery': '小脑上动脉内侧支分支', 'branch of cerebral arterial circle': '大脑动脉环分支', 'cerebral arterial circle': '大脑动脉环',
  'descending thoracic aorta': '胸主动脉', 'habenula': '缰', 'septum of telencephalon': '端脑隔',
  'common iliac vein': '髂总静脉', 'common iliac artery': '髂总动脉', 'inferior thyroid artery': '甲状腺下动脉', 'superior thyroid artery': '甲状腺上动脉', 'thyrocervical trunk': '甲状颈干',
  'lateral rectus': '外侧直肌', 'medial rectus': '内侧直肌', 'superior rectus': '上直肌', 'inferior rectus': '下直肌', 'superior oblique': '上斜肌', 'inferior oblique': '下斜肌',
  'medial geniculate body': '内侧膝状体', 'lateral geniculate body': '外侧膝状体', 'lobe of cerebral hemisphere': '大脑半球脑叶', 'skeleton (in vivo)': '活体骨骼',
  'left foot': '左足', 'right foot': '右足', 'left leg': '左小腿', 'right leg': '右小腿', 'left thigh': '左大腿', 'right thigh': '右大腿',
  'pectoral part of chest': '胸肌部', 'right pectoral part of chest': '右胸肌部', 'left pectoral part of chest': '左胸肌部', 'dorsal venous network of hand': '手背静脉网',
  'long plantar ligament': '足底长韧带', 'thyrohyoid ligament': '甲状舌骨韧带', 'lateral thyrohyoid ligament': '甲状舌骨外侧韧带', 'median thyrohyoid ligament': '甲状舌骨正中韧带',
  'posterior crico-arytenoid': '环杓后肌', 'lateral crico-arytenoid': '环杓侧肌', 'posterior cricoarytenoid': '环杓后肌', 'lateral cricoarytenoid': '环杓侧肌',
  'superior pharyngeal constrictor': '咽上缩肌', 'middle pharyngeal constrictor': '咽中缩肌', 'inferior pharyngeal constrictor': '咽下缩肌', 'zone of longus colli': '颈长肌区', 'anterior cardiac venous tree': '心前静脉树',
  'investing fascia of thigh': '大腿固有筋膜', 'right investing fascia of thigh': '右大腿固有筋膜', 'left investing fascia of thigh': '左大腿固有筋膜',
  'incisor tooth': '切牙', 'canine tooth': '尖牙', 'premolar tooth': '前磨牙', 'molar tooth': '磨牙', 'incisor': '切牙', 'canine': '尖牙', 'premolar': '前磨牙', 'molar': '磨牙',
  'anterior superior alveolar artery': '上牙槽前动脉', 'posterior superior alveolar artery': '上牙槽后动脉', 'middle superior alveolar artery': '上牙槽中动脉', 'anterior superior alveolar nerve': '上牙槽前神经', 'posterior superior alveolar nerve': '上牙槽后神经', 'middle superior alveolar nerve': '上牙槽中神经',
  'lateral superior cerebellar artery': '小脑上动脉外侧支',
};
Object.assign(EXTRA_PHRASES, OVERRIDES);
// 女性参考模型（HuBMAP HRA v1.10）特有/新增结构的规范中文名。带 (left)/(right) 后缀的条目由生成器自动加“左/右”。
const FEMALE_OVERRIDES = {
  'abdominal ostium of uterine tube': '输卵管腹腔口', 'ampulla of uterine tube': '输卵管壶腹', 'amygdalohippocampal area': '杏仁海马区',
  'anterior amygdaloid area': '杏仁体前区', 'anterior cortical nucleus': '杏仁体皮质前核', 'anterior olfactory nucleus': '前嗅核',
  'anteroinferior segment': '前下段', 'anterosuperior segment': '前上段', 'areolar tubercles': '乳晕结节', 'bare area of liver': '肝裸区',
  'basilar part of pons': '脑桥基底部', 'basolateral nucleus basal nucleus': '基底外侧核', 'basomedial nucleus accessory basal nucleus': '基底内侧核',
  'bed nucleus of stria terminalis': '终纹床核', 'body of caudate': '尾状核体', 'body of pancreas': '胰体', 'capsule of the liver': '肝被膜',
  'cardinal ligament of uterus': '子宫主韧带', 'caudate lobe': '肝尾状叶', 'central nuclear group': '杏仁体中央核群',
  'centromedian nucleus of thalamus': '丘脑中央中核', 'cerebral peduncle crus cerebri': '大脑脚底', 'cervicovaginal junction': '宫颈阴道交界',
  'ciliary muscle': '睫状肌', 'ciliary processes': '睫状突', 'cingulate gyrus caudal posterior part': '扣带回尾侧后部', 'cingulate gyrus rostral anterior part': '扣带回嘴侧前部',
  'colic impression of liver': '肝结肠压迹', 'corneo scleral junction': '角膜巩膜缘', 'cornua': '子宫角', 'cuneus': '楔叶', 'digestive system': '消化系统',
  'ducts of gallbladder': '胆囊管', 'ducts of pancreas': '胰管', 'duodenal ampulla': '十二指肠壶腹', 'duodenal impression of liver': '肝十二指肠压迹',
  'duodenum horizontal': '十二指肠水平部', 'epiploic appendage': '肠脂垂', 'epiploic appendage of transverse colon': '横结肠肠脂垂',
  'esophageal impression of liver': '肝食管压迹', 'external cervical os': '子宫颈外口', 'falciform ligament': '镰状韧带', 'fat': '乳房脂肪', 'suspensory ligaments': '乳房悬韧带', 'integumentary system': '皮肤系统', 'lower uterine segment': '子宫下段',
  'frenulum of lower lip': '下唇系带', 'frenulum of upper lip': '上唇系带',
  'frontal agranular insular cortex area fl': '额叶无颗粒岛叶皮质外侧区', 'temporal agranular insular cortex area tl': '颞叶无颗粒岛叶皮质外侧区',
  'frontal operculum': '额盖', 'frontal pole': '额极', 'frontomarginal gyrus': '额缘回', 'fundus of uterus': '子宫底', 'gastric impression of liver': '肝胃压迹',
  'ginviva of upper jaw': '上颌牙龈', 'gyrus ambiens': '环状回', 'gyrus rectus straight gyrus': '直回', 'habenular nuclei': '缰核',
  'head of caudate': '尾状核头', 'head of pancreas': '胰头', 'hepatic flexure of colon': '结肠肝曲', 'hepatoduodenal ligament': '肝十二指肠韧带',
  'hepatopancreatic ampulla': '肝胰壶腹', 'ileocecal valve': '回盲瓣', 'ileum terminal': '回肠末端', 'inferior frontal gyrus opercular part': '额下回岛盖部',
  'inferior frontal gyrus triangular part': '额下回三角部', 'inferior oblique extraocular muscle': '下斜肌', 'inferior olive': '下橄榄核', 'inferomedial segment': '内下段',
  'ingulo parahippocampal isthmus': '岛叶海马旁回峡', 'internal cervical os': '子宫颈内口', 'isthmus of fallopian tube': '输卵管峡',
  'lateral occipitotemporal fusiform gyrus occipital part': '枕颞外侧梭状回枕部', 'lateral olfactory gyrus': '外侧嗅回', 'ligamentum venosum': '静脉韧带',
  'limen insula': '岛阈', 'lingual gyrus medial occipitotemporal gyrus': '舌回', 'long insular gyri': '岛长回', 'main lactiferous sinuses': '输乳管窦',
  'mammillary region of hth': '下丘脑乳头体区', 'mammillothalamic tract': '乳头丘脑束', 'mediodorsal nucleus of thalamus': '丘脑背内侧核',
  'midbrain tegmentum': '中脑被盖', 'midline nuclear complex': '中线核群', 'mucosa of soft palate': '软腭黏膜', 'neck of pancreas': '胰颈',
  'nucleus accumbens': '伏隔核', 'occipital pole': '枕极', 'occipitotemporal fusiform gyrus temporal part': '枕颞梭状回颞部', 'ovary': '卵巢',
  'paracentral lobule caudal part': '中央旁小叶尾侧部', 'paracingulate gyrus': '副扣带回', 'parafascicular nucleus of thalamus': '丘脑束旁核',
  'paravermis of cerebellum': '小脑蚓旁部', 'parietal operculum': '顶叶岛盖', 'perirhinal gyrus rostral part of fugt': '鼻周回嘴侧部', 'piriform region': '梨状区',
  'placenta vessels': '胎盘血管', 'planum polare': '极平面', 'planum temporale': '颞平面', 'pontine tegmentum': '脑桥被盖', 'porta hepatis': '肝门',
  'posterior cortical nucleus': '杏仁体皮质后核', 'posteroinferior segment': '后下段', 'posterosuperior segment': '后上段', 'posteroventral putamen': '壳核后腹侧部',
  'precuneus': '楔前叶', 'preoptic region of hth': '下丘脑视前区', 'pretectal region': '顶盖前区', 'primary motor cortex': '初级运动皮质',
  'pulvinar of thalamus': '丘脑枕', 'pyramidal part of medulla oblongata': '延髓锥体部', 'quadrate lobe': '肝方叶', 'red nucleus': '红核',
  'renal impression of liver': '肝肾压迹', 'renal papilla d': '肾乳头（第4）', 'renal papilla e': '肾乳头（第5）', 'renal papilla f': '肾乳头（第6）',
  'renal papilla g': '肾乳头（第7）', 'renal papilla h': '肾乳头（第8）', 'renal papilla i': '肾乳头（第9）', 'reproductive system': '生殖系统',
  'reuniens nucleus medioventral nucleus of thalamus': '丘脑连合核', 'round ligament of liver': '肝圆韧带', 'round ligament of uterus': '子宫圆韧带',
  'secondary palate': '继发腭', 'septal nuclei': '隔核', 'set of lower jaw teeth': '下颌牙组', 'set of upper jaw teeth': '上颌牙组', 'short insular gyri': '岛短回',
  'sphincter of hepatopancreatic ampulla': '肝胰壶腹括约肌', 'splenic flexure of colon': '结肠脾曲', 'subcallosal gyrus parolfactory gyrus': '胼胝体下回',
  'subcutaneous abdominal adipose tissue luq area': '左上腹象限皮下脂肪组织区', 'subcutaneous abdominal adipose tissue ruq area': '右上腹象限皮下脂肪组织区',
  'subcutaneous abdominal adipose tissue umbilicus area': '脐区皮下脂肪组织区', 'subthalamic nucleus': '底丘脑核', 'superior cerebellar peduncle brachium conjunctivum': '小脑上脚',
  'superior oblique extraocular muscle': '上斜肌', 'superomedial segment': '上内侧段', 'superomedial segment 1': '上内侧段1', 'supraoptic region of hth': '下丘脑视上区',
  'supraparietal lobule': '顶上小叶', 'suprarenal impression of liver': '肝肾上腺压迹', 'tail of caudate': '尾状核尾', 'tail of hippocampus': '海马尾',
  'tail of pancreas': '胰尾', 'tegmentum of medulla oblongata': '延髓被盖', 'temporal pole': '颞极', 'tendon of quadriceps femoris': '股四头肌腱',
  'transverse temporal gyrus heschls gyrus': '颞横回', 'triangular ligament of liver': '肝三角韧带', 'tuberal region of hth': '下丘脑结节区',
  'uncinate process 1': '胰钩突', 'uterine tube infundibulum': '输卵管漏斗', 'uterosacral ligament': '子宫骶骨韧带', 'uterovesical pouch': '膀胱子宫陷凹',
  'white matter of hindbrain': '后脑白质', 'zona incerta': '未定带',
  // 女性模型里带别名/缩写的补充
  'mammary lobes': '乳腺叶', 'main lactiferous ducts': '输乳管', 'olfactory bulb': '嗅球', 'posterior part of tongue': '舌后部', 'dorsal tongue': '舌背', 'ventral tongue': '舌腹',
  'kidney capsule': '肾纤维囊', 'hilum of kidney': '肾门', 'outer cortex of kidney': '肾皮质外层', 'cortex of kidney': '肾皮质', 'kidney calyx': '肾盏',
  'left lungs (left)': '左肺', 'lungs (right)': '右肺', 'lung upper lobe': '肺上叶', 'lung lower lobe': '肺下叶', 'lung middle lobe': '肺中叶', 'hilum upper': '肺门上份', 'hilum lower': '肺门下份', 'hilum': '肺门',
  'fimbriae of uterine tube': '输卵管伞', 'suspensory ligament of ovary': '卵巢悬韧带', 'broad ligament of uterus': '子宫阔韧带', 'cardinal ligament of uterus': '子宫主韧带',
  'ovarian ligament': '卵巢固有韧带', 'ligaments of uterus and ovaries': '子宫与卵巢韧带', 'blood vasculature of uterus': '子宫血管', 'blood vasculature of heart': '心脏血管', 'blood vasculature of kidney': '肾血管', 'blood vasculature of spleen': '脾血管',
  'gut': '肠', 'midgut': '中肠', 'foregut': '前肠', 'hindgut': '后肠', 'fetus': '胎儿', 'adult': '成人', 'corpus luteum': '黄体', 'graafian follicle': '成熟卵泡', 'ovarian follicle': '卵泡',
  'dome': '穹窿', 'urinary bladder neck smooth muscle': '膀胱颈平滑肌', 'fundus of urinary bladder dome': '膀胱底穹窿部', 'fundus of urinary bladder base': '膀胱底',
  'renal pelvis ureter': '肾盂输尿管连接部', 'marginal artery of drummond': '结肠边缘动脉', 'vena cava': '腔静脉', 'left circumflex artery': '左冠状动脉旋支', 'circulatory system': '循环系统',
  'lingula superior bronchopulmonary segment': '上舌段支气管肺段', 'lingula inferior bronchopulmonary segment': '下舌段支气管肺段', 'main bronchi': '主支气管', 'cartilage of tertiary bronchus': '三级支气管软骨',
  'left superior lobar bronchus': '左上叶支气管', 'left inferior lobar bronchus': '左下叶支气管', 'right middle lobar bronchus': '右中叶支气管', 'right superior lobar bronchus': '右上叶支气管', 'right inferior lobar bronchus': '右下叶支气管',
  'left anterior basal bronchus': '左前底段支气管', 'left lingula superior bronchus': '左上舌段支气管', 'left apical bronchus': '左尖段支气管', 'left posterior basal bronchus': '左后底段支气管', 'left medial basal bronchus': '左内侧底段支气管', 'left superior bronchus': '左上段支气管', 'left anterior bronchus': '左前段支气管', 'left posterior bronchus': '左后段支气管', 'left lateral basal bronchus': '左外侧底段支气管', 'left lingula inferior bronchi': '左下舌段支气管', 'left lingula inferior bronchus': '左下舌段支气管',
  'right anterior bronchus': '右前段支气管', 'right lateral basal bronchus': '右外侧底段支气管', 'right lateral bronchus': '右外侧段支气管', 'right medial bronchus': '右内侧段支气管', 'right medial basal bronchus': '右内侧底段支气管', 'right posterior basal bronchus': '右后底段支气管', 'right posterior bronchus': '右后段支气管', 'right superior bronchus': '右上段支气管', 'right apical bronchus': '右尖段支气管', 'right anterior basal bronchus': '右前底段支气管',
  'tertiary bronchi': '三级支气管', 'ilium compact bone': '髂骨密质', 'ilium spongy bone': '髂骨松质', 'pubis compact bone': '耻骨密质', 'pubis spongy bone': '耻骨松质', 'ischium compact bone': '坐骨密质', 'ischium spongy bone': '坐骨松质',
  'medial perichondular surface': '内侧软骨周面', 'lateral perichondular surface': '外侧软骨周面', 'distal most point of medial condyle': '内侧髁最远点', 'lateral epicondylar enthesis': '外上髁附着点', 'medial epicondylar enthesis': '内上髁附着点', 'whole body': '全身',
  'skull and face (male-derived)': '颅与面部（男性来源）', 'ribs and costal cartilage (male-derived)': '肋骨与肋软骨（男性来源）', 'shoulder, arm and hand (male-derived)': '肩、臂与手（男性来源）', 'left foot and ankle (male-derived)': '左足与踝（男性来源）', 'right foot and ankle (male-derived)': '右足与踝（男性来源）',
  'biceps femoris long head': '股二头肌长头', 'biceps femoris short head': '股二头肌短头', 'muscles of the thigh (donor)': '大腿肌（供体）', 'muscles of the lower leg (donor)': '小腿肌（供体）', 'muscles of the hip (donor)': '髋部肌（供体）',
  'veins of heart': '心脏静脉', 'arteries of heart': '心脏动脉', 'long posterior ciliary artery': '睫状后长动脉', 'middle hepatic artery branch of left hepatic artery': '肝左动脉肝中动脉支', 'posterior segmental right hepatic artery': '肝右动脉后段支', 'anterior segmental right hepatic artery': '肝右动脉前段支', 'posterior left ventricular branch': '左心室后支', 'right hepatic artery': '肝右动脉', 'left hepatic artery': '肝左动脉',
};
Object.assign(EXTRA_PHRASES, OVERRIDES, FEMALE_OVERRIDES);
const words = { ...UP_WORDS, ...EXTRA_PHRASES, ...EXTRA_WORDS };
const phrase = { ...stems, ...UP_BUILTIN, ...EXTRA_PHRASES };
// 本项目扩充的规范短语优先于第三方自动标签（不覆盖人工精选表）。
for (const [k, v] of Object.entries(EXTRA_PHRASES)) {
  const key = k.toLowerCase().trim();
  if (v && typeof v === 'string' && !/[A-Za-z]{2,}/.test(v)) exact.set(key, v);
}
for (const [k, v] of Object.entries(ZH_BY_EN)) exact.set(k.toLowerCase().trim(), v);

// 地名/专名（如人名）与希腊字母等少量特殊词
const SPECIAL = {
  'willis': 'Willis', 'sylvius': 'Sylvius', 'eustachian': '咽鼓管', 'fallopian': '输卵管', 'wirsung': '胰管', 'santorini': '副胰管', 'gimbernat': '腔隙韧带', 'poupart': '腹股沟韧带', 'monro': '室间孔', 'magendie': '正中孔', 'luschka': '外侧孔', 'corti': 'Corti', 'schlemm': 'Schlemm', 'ranvier': 'Ranvier', 'meissner': 'Meissner', 'pacinian': 'Pacinian', 'merkel': 'Merkel', 'krause': 'Krause', 'ruffin': 'Ruffini', 'golgi': 'Golgi', 'muller': 'Müller', 'müller': 'Müller', 'bartholin': '前庭大腺', 'skene': '尿道旁腺', 'montgomery': '乳晕腺', 'houston': '直肠横襞', 'winslow': '网膜孔', 'valentin': '鼓室神经', 'arnold': '耳支', 'jacobson': '鼓室神经', 'vidian': '翼管神经', 'clarke': 'Clarke', 'lissauer': 'Lissauer', 'schwalbe': 'Schwalbe', 'retzius': 'Retzius', 'bogros': 'Bogros', 'denonvilliers': 'Denonvilliers', 'colles': 'Colles', 'camper': 'Camper', 'scarpa': 'Scarpa', 'riolan': 'Riolan', 'haller': 'Haller', 'gruber': 'Gruber', 'becquerel': 'Becquerel',
};

const ORDINAL = { first: '第1', second: '第2', third: '第3', fourth: '第4', fifth: '第5', sixth: '第6', seventh: '第7', eighth: '第8', ninth: '第9', tenth: '第10', eleventh: '第11', twelfth: '第12', '1st': '第1', '2nd': '第2', '3rd': '第3', '4th': '第4', '5th': '第5', '6th': '第6', '7th': '第7', '8th': '第8', '9th': '第9', '10th': '第10', '11th': '第11', '12th': '第12' };
const SIDE = { left: '左', right: '右' };
const memo = new Map();

function translateSegment(seed, depth) {
  if (depth > 8) return null;
  let rest = seed.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!rest) return null;
  if (exact.has(rest)) return exact.get(rest);
  if (phrase[rest]) return cleanZh(phrase[rest]);
  let side = '';
  let m = rest.match(/^(left|right)\s+/);
  if (m) {
    side = SIDE[m[1]];
    rest = rest.slice(m[0].length).trim();
    if (exact.has(rest)) return side + exact.get(rest).replace(/^(左侧|右侧|左|右)/, '');
    if (phrase[rest]) return side + cleanZh(phrase[rest]).replace(/^(左侧|右侧|左|右)/, '');
  }
  // 序数词：把 first/second 等译为“第1/第2”，后接部位名
  let ord = '';
  m = rest.match(/^(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|[1-9](?:st|nd|rd|th))\s+/);
  if (m) {
    ord = ORDINAL[m[1]];
    rest = rest.slice(m[0].length).trim();
    if (exact.has(rest)) return side + ord + exact.get(rest);
    if (phrase[rest]) return side + ord + cleanZh(phrase[rest]);
  }
  // 属格组合：A of B → B的A（中文省略“的”）
  if (/\sof\s/.test(rest)) {
    const segs = rest.split(/\s+of\s+/).map(s => s.trim()).filter(Boolean);
    const zhSegs = [];
    for (const seg of segs) {
      const z = translateSegment(seg, depth + 1);
      if (!z) return null;
      zhSegs.push(z);
    }
    let zh = zhSegs.reverse().join('');
    if (ord) zh = ord + zh;
    if (side) zh = side + zh.replace(/^(左侧|右侧|左|右)/, '');
    return zh;
  }
  // 并列形容词/名词短语：尝试“与/和”结构（如 nasociliary nerve with ciliary ganglion）
  if (/\bwith\b/.test(rest)) {
    const idx = rest.indexOf(' with ');
    const left = translateSegment(rest.slice(0, idx), depth + 1);
    const right = translateSegment(rest.slice(idx + 6), depth + 1);
    if (left && right) return (side ? side : '') + (ord ? ord : '') + left + '与' + right;
  }
  // 逐词合成：词干词典 + 短语表 + 单复数/连字符回退
  const tokens = rest.split(/\s+/).filter(Boolean);
  const out = [];
  for (const rawTok of tokens) {
    let tok = rawTok.replace(/[(),;:]/g, '').trim();
    if (!tok) continue;
    if (/^\d+$/.test(tok)) { out.push(tok); continue; }
    let val = words[tok] ?? phrase[tok];
    if (val === undefined) {
      const hy = tok.replace(/-/g, ' ').trim();
      if (hy !== tok && words[hy] !== undefined) val = words[hy];
    }
    if (val === undefined) {
      // 去所有格 's 与复数
      const base = tok.replace(/'s$/, '');
      if (base !== tok) val = words[base] ?? phrase[base];
      if (val === undefined && base.endsWith('ies')) val = words[base.slice(0, -3) + 'y'];
      if (val === undefined && base.endsWith('es')) val = words[base.slice(0, -2)] ?? words[base.slice(0, -1)];
      if (val === undefined && base.endsWith('s')) val = words[base.slice(0, -1)] ?? phrase[base.slice(0, -1)];
      if (val === undefined && base.endsWith('a')) val = words[base.slice(0, -1) + 'um'];
      if (val === undefined && /^(left|right)$/.test(base)) val = SIDE[base];
    }
    if (val === undefined) return null;
    out.push(val);
  }
  if (!out.length) return null;
  let zh = out.join('');
  if (ord) zh = ord + zh;
  if (side) zh = side + zh.replace(/^(左侧|右侧|左|右)/, '');
  return zh;
}

function translate(name, depth = 0) {
  const original = name.toLowerCase().replace(/\s+/g, ' ').trim();
  if (memo.has(original)) return memo.get(original);
  let key = original;
  let side = '';
  let m = key.match(/^(left|right)\s+/);
  if (m) { side = SIDE[m[1]]; key = key.slice(m[0].length).trim(); }
  let group = false;
  if (key.startsWith('set of ')) { group = true; key = key.slice(7).trim(); }
  let zh = null;
  // 直接命中
  if (!side && !group && exact.has(key)) zh = exact.get(key);
  // 仅单侧存在时，先去掉侧别再查
  if (!zh && side) {
    if (exact.has(key)) zh = exact.get(key).replace(/^(左侧|右侧|左|右)/, '');
    else if (phrase[key]) zh = cleanZh(phrase[key]).replace(/^(左侧|右侧|左|右)/, '');
  }
  // 只有 left/right 变体时，去掉“左/右”还原通称
  if (!zh && !side && !group && !/^(left|right)\b/.test(key)) {
    const r = exact.get('right ' + key), l = exact.get('left ' + key);
    const rr = r?.replace(/^(右侧|右)/, ''), ll = l?.replace(/^(左侧|左)/, '');
    if (rr && ll && rr === ll) zh = rr;
    else if (rr && !ll) zh = rr;
    else if (ll && !rr) zh = ll;
  }
  // 含 of 的递归组合（必须放在最前的直接命中之后）
  if (!zh) zh = translateSegment((side ? (side === '右' ? 'right ' : 'left ') : '') + key, depth);
  if (zh && side) zh = side + zh.replace(/^(左侧|右侧|左|右)/, '');
  if (zh && group) {
    // “set of X”作为集合概念时按中文习惯处理：多数直接沿用复数通称，不硬加“群”。
    // 对需要区分的肌群等由短语表处理。
  }
  memo.set(original, zh);
  return zh;
}

const all = new Map();
const unresolved = [];
const source = { curated: 0, ha: 0, composed: 0 };
for (const c of atlas.concepts) {
  const key = c.name.toLowerCase().trim();
  const rawZh = ZH_BY_EN[key] ?? exact.get(key) ?? translate(c.name);
  let zh = rawZh ? (ZH_BY_EN[key] ?? polishZh(rawZh)) : null;
  if (zh) {
    // 第四轮：统一纠正第三方词表中系统性的语序问题。
    zh = zh
      .replace(/前下小脑动脉/g, '小脑前下动脉').replace(/后下小脑动脉/g, '小脑后下动脉').replace(/前上小脑动脉/g, '小脑前上动脉').replace(/后上小脑动脉/g, '小脑后上动脉')
      .replace(/中大脑动脉/g, '大脑中动脉').replace(/后大脑动脉/g, '大脑后动脉').replace(/前大脑动脉/g, '大脑前动脉')
      .replace(/上小脑动脉/g, '小脑上动脉').replace(/下小脑动脉/g, '小脑下动脉')
      .replace(/下甲状腺动脉/g, '甲状腺下动脉').replace(/上甲状腺动脉/g, '甲状腺上动脉').replace(/甲状腺颈动脉干/g, '甲状颈干')
      .replace(/内髂/g, '髂内').replace(/外髂/g, '髂外').replace(/肠骨的静脉/g, '髂总静脉')
      .replace(/前心静脉/g, '心前静脉').replace(/上直肠/g, '直肠上').replace(/下直肠/g, '直肠下').replace(/中直肠/g, '直肠中')
      .replace(/上甲状旁腺/g, '甲状旁腺上').replace(/下甲状旁腺/g, '甲状旁腺下');
    if (/tooth/i.test(c.name)) {
      zh = zh.replace(/副/g, '恒').replace(/^上(?!颌)/, '上颌').replace(/^下(?!颌)/, '下颌').replace(/中央/g, '中')
        .replace(/大?臼齿/g, '磨牙').replace(/门齿/g, '切牙').replace(/犬齿/g, '尖牙');
    }
  }
  if (zh) {
    all.set(key, zh);
    if (ZH_BY_EN[key]) source.curated++;
    else if (haRaw[c.name] || Object.keys(haRaw).some(k => k.toLowerCase() === key)) source.ha++;
    else source.composed++;
  } else unresolved.push(c.name);
}

// ── 女性参考模型（HuBMAP HRA v1.10）：1440 个概念，含 (left)/(right) 后缀与 HRA 专用名称 ──────────────
const femaleAll = new Map();
const unresolvedFemale = [];
const SIDE_ZH = { left: '左', right: '右' };
function stripSideZh(zh) { return zh.replace(/^(左侧|右侧|左|右)/, ''); }
function femaleTranslate(name) {
  const raw = name.toLowerCase().replace(/\s+/g, ' ').trim();
  // 带字母编号的成组结构（如 renal papilla d (left)、 thoracic vertebra 1）：按“序号”转成中文
  let sideMark = '', markedBase = raw, mm = raw.match(/^(.*?)\s+\((left|right)\)$/);
  if (mm) { markedBase = mm[1].trim(); sideMark = mm[2]; }
  else { mm = raw.match(/^(.*?)\s+(left|right)$/); if (mm) { markedBase = mm[1].trim(); sideMark = mm[2]; } }
  const vMatch = markedBase.match(/^(thoracic|cervical|lumbar) vertebra (\d+)$/);
  if (vMatch && !sideMark) return `第${vMatch[2]}${ { thoracic: '胸椎', cervical: '颈椎', lumbar: '腰椎' }[vMatch[1]] }`;
  const lMatch = markedBase.match(/^(.*?)\s+([a-k])$/);
  if (lMatch) {
    const base = lMatch[1].trim();
    const bz = ZH_BY_EN[base] ?? exact.get(base) ?? phrase[base] ?? translate(base);
    if (bz) return (sideMark ? SIDE_ZH[sideMark] : '') + stripSideZh(polishZh(bz)) + `（第${lMatch[2].charCodeAt(0) - 96}）`;
  }
  let m = raw.match(/^(.*?)\s*\((left|right)\)$/);
  let side = null, base = raw;
  if (m) { base = m[1].trim(); side = m[2]; }
  else {
    m = raw.match(/^(.*?)\s+(left|right)$/);
    if (m) { base = m[1].trim(); side = m[2]; }
  }
  if (side) {
    // 带左右标记的名称优先翻译“无侧别通称”，再把“左/右”放到整个中文名最前面，避免“丘脑左腹外侧核”这类半中半英式语序。
    const b = ZH_BY_EN[base] ?? all.get(base) ?? exact.get(base) ?? phrase[base] ?? translate(base);
    if (b) return SIDE_ZH[side] + stripSideZh(polishZh(b));
    const prefix = side + ' ' + base;
    const pref = ZH_BY_EN[prefix] ?? all.get(prefix) ?? exact.get(prefix);
    if (pref) return SIDE_ZH[side] + stripSideZh(polishZh(pref));
    const rawDirect = exact.get(raw);
    if (rawDirect) return polishZh(rawDirect);
    return null;
  }
  const direct = ZH_BY_EN[raw] ?? femaleAll.get(raw) ?? all.get(raw) ?? exact.get(raw);
  if (direct) return polishZh(direct);
  // 男性参考模型已有的通称/同义转写
  return translate(name);
}
for (const c of atlasFemale.concepts) {
  const key = c.name.toLowerCase().trim();
  let zh = femaleTranslate(c.name);
  if (zh) {
    zh = polishZh(zh
      .replace(/中大脑动脉/g, '大脑中动脉').replace(/后大脑动脉/g, '大脑后动脉').replace(/前大脑动脉/g, '大脑前动脉'));
    femaleAll.set(key, zh);
  } else unresolvedFemale.push(c.name);
}

if (process.argv.includes('--report')) {
  fs.writeFileSync(path.join(root, 'scripts/.zh-unresolved.txt'), unresolved.join('\n'));
  fs.writeFileSync(path.join(root, 'scripts/.zh-unresolved-female.txt'), unresolvedFemale.join('\n'));
  console.log('unresolved male', unresolved.length, 'female', unresolvedFemale.length, unresolvedFemale.slice(0, 120).join('\n'));
}

if (unresolved.length || unresolvedFemale.length) {
  console.log(`男性覆盖 ${all.size}/${atlas.concepts.length}，未解决 ${unresolved.length} 条；女性覆盖 ${femaleAll.size}/${atlasFemale.concepts.length}，未解决 ${unresolvedFemale.length} 条。`);
  if (!process.argv.includes('--report')) process.exitCode = 1;
} else {
  // 为便于运行时直接按键取用，输出小写键 → 简体中文。
  const ordered = {};
  for (const c of atlas.concepts) ordered[c.name.toLowerCase().trim()] = all.get(c.name.toLowerCase().trim());
  const outPath = path.join(root, 'src/data/zh-all.json');
  fs.writeFileSync(outPath, JSON.stringify(ordered, null, 0) + '\n');
  console.log(`✓ 已生成 ${outPath}：${Object.keys(ordered).length} 个概念`);
  const orderedFemale = {};
  for (const c of atlasFemale.concepts) orderedFemale[c.name.toLowerCase().trim()] = femaleAll.get(c.name.toLowerCase().trim());
  const outFemale = path.join(root, 'src/data/zh-female-all.json');
  fs.writeFileSync(outFemale, JSON.stringify(orderedFemale, null, 0) + '\n');
  console.log(`✓ 已生成 ${outFemale}：${Object.keys(orderedFemale).length} 个概念`);
  console.log('  人工精选覆盖:', source.curated, '| 社区词表覆盖:', source.ha, '| 规则补全:', source.composed);
}
