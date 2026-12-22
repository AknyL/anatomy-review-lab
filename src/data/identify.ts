/**
 * 识图自测题库种子。en 必须与 BodyParts3D/FMA 概念名一致（不区分大小写），
 * zh 由 translations.ts 的高频名词表提供。group 用于从相近结构里抽取干扰项。
 */
export interface IdentifySeed {
  en: string;
  group: string;
}

export const IDENTIFY_SEEDS: IdentifySeed[] = [
  // 心脏
  { en: 'heart', group: '心脏' },
  { en: 'right atrium', group: '心脏' },
  { en: 'left atrium', group: '心脏' },
  { en: 'right ventricle', group: '心脏' },
  { en: 'left ventricle', group: '心脏' },
  { en: 'tricuspid valve', group: '心脏' },
  { en: 'mitral valve', group: '心脏' },
  { en: 'aortic valve', group: '心脏' },
  { en: 'pulmonary valve', group: '心脏' },
  { en: 'right coronary artery', group: '心脏' },
  { en: 'left coronary artery', group: '心脏' },
  { en: 'anterior interventricular branch of left coronary artery', group: '心脏' },
  { en: 'circumflex branch of left coronary artery', group: '心脏' },
  { en: 'coronary sinus', group: '心脏' },

  // 呼吸系统。说明：该开源模型中的肺仅含支气管树与肺血管，没有肺实质外形，
  // 因此不把“右肺/左肺/肺叶”用于识图题，只用于探索图谱与理论题配图。
  { en: 'trachea', group: '呼吸系统' },
  { en: 'right main bronchus', group: '呼吸系统' },
  { en: 'left main bronchus', group: '呼吸系统' },
  { en: 'epiglottis', group: '呼吸系统' },
  { en: 'thyroid cartilage', group: '呼吸系统' },
  { en: 'cricoid cartilage', group: '呼吸系统' },

  // 消化系统
  { en: 'esophagus', group: '消化系统' },
  { en: 'stomach', group: '消化系统' },
  { en: 'duodenum', group: '消化系统' },
  { en: 'cecum', group: '消化系统' },
  { en: 'appendix', group: '消化系统' },
  { en: 'ascending colon', group: '消化系统' },
  { en: 'transverse colon', group: '消化系统' },
  { en: 'descending colon', group: '消化系统' },
  { en: 'rectum', group: '消化系统' },
  { en: 'liver', group: '消化系统' },
  { en: 'gallbladder', group: '消化系统' },
  { en: 'pancreas', group: '消化系统' },
  { en: 'spleen', group: '消化系统' },

  // 泌尿系统
  { en: 'right kidney', group: '泌尿系统' },
  { en: 'left kidney', group: '泌尿系统' },
  { en: 'right ureter', group: '泌尿系统' },
  { en: 'left ureter', group: '泌尿系统' },
  { en: 'urinary bladder', group: '泌尿系统' },
  { en: 'urethra', group: '泌尿系统' },

  // 男性生殖与内分泌
  { en: 'right testis', group: '生殖与内分泌' },
  { en: 'left testis', group: '生殖与内分泌' },
  { en: 'epididymis', group: '生殖与内分泌' },
  { en: 'deferent duct', group: '生殖与内分泌' },
  { en: 'seminal vesicle', group: '生殖与内分泌' },
  { en: 'prostate', group: '生殖与内分泌' },
  { en: 'right adrenal gland', group: '生殖与内分泌' },
  { en: 'left adrenal gland', group: '生殖与内分泌' },
  { en: 'pituitary gland', group: '生殖与内分泌' },
  { en: 'pineal body', group: '生殖与内分泌' },

  // 颅骨
  { en: 'frontal bone', group: '颅骨' },
  { en: 'parietal bone', group: '颅骨' },
  { en: 'occipital bone', group: '颅骨' },
  { en: 'temporal bone', group: '颅骨' },
  { en: 'sphenoid bone', group: '颅骨' },
  { en: 'ethmoid', group: '颅骨' },
  { en: 'maxilla', group: '颅骨' },
  { en: 'zygomatic bone', group: '颅骨' },
  { en: 'mandible', group: '颅骨' },
  { en: 'hyoid bone', group: '颅骨' },

  // 椎骨
  { en: 'cervical vertebra', group: '椎骨' },
  { en: 'thoracic vertebra', group: '椎骨' },
  { en: 'lumbar vertebra', group: '椎骨' },
  { en: 'sacrum', group: '椎骨' },
  { en: 'atlas', group: '椎骨' },
  { en: 'axis', group: '椎骨' },

  // 胸廓
  { en: 'true rib', group: '胸廓' },
  { en: 'false rib', group: '胸廓' },
  { en: 'floating rib', group: '胸廓' },
  { en: 'sternum', group: '胸廓' },
  { en: 'manubrium', group: '胸廓' },
  { en: 'body of sternum', group: '胸廓' },
  { en: 'xiphoid process', group: '胸廓' },

  // 上肢骨（统一取右侧，避免左右同名）
  { en: 'right clavicle', group: '上肢骨' },
  { en: 'right scapula', group: '上肢骨' },
  { en: 'right humerus', group: '上肢骨' },
  { en: 'right radius', group: '上肢骨' },
  { en: 'right ulna', group: '上肢骨' },

  // 下肢骨与骨盆
  { en: 'hip bone', group: '下肢骨' },
  { en: 'right femur', group: '下肢骨' },
  { en: 'right patella', group: '下肢骨' },
  { en: 'right tibia', group: '下肢骨' },
  { en: 'right fibula', group: '下肢骨' },
  { en: 'calcaneus', group: '下肢骨' },
  { en: 'talus', group: '下肢骨' },

  // 肌学：按部位分组，干扰项来自同一部位的协同肌或拮抗肌，更贴近标本识读。
  { en: 'diaphragm', group: '颈与躯干肌' },
  { en: 'sternocleidomastoid', group: '颈与躯干肌' },
  { en: 'external oblique', group: '颈与躯干肌' },
  { en: 'serratus anterior', group: '颈与躯干肌' },
  { en: 'psoas major', group: '颈与躯干肌' },
  { en: 'iliacus', group: '颈与躯干肌' },
  { en: 'supraspinatus', group: '上肢肌' },
  { en: 'infraspinatus', group: '上肢肌' },
  { en: 'subscapularis', group: '上肢肌' },
  { en: 'teres major', group: '上肢肌' },
  { en: 'gluteus maximus', group: '臀肌与大腿肌' },
  { en: 'gluteus medius', group: '臀肌与大腿肌' },
  { en: 'gluteus minimus', group: '臀肌与大腿肌' },
  { en: 'tensor fasciae latae', group: '臀肌与大腿肌' },
  { en: 'sartorius', group: '臀肌与大腿肌' },
  { en: 'rectus femoris', group: '臀肌与大腿肌' },
  { en: 'vastus lateralis', group: '臀肌与大腿肌' },
  { en: 'adductor longus', group: '臀肌与大腿肌' },
  { en: 'gracilis', group: '臀肌与大腿肌' },
  { en: 'tibialis anterior', group: '小腿肌' },
  { en: 'tibialis posterior', group: '小腿肌' },
  { en: 'fibularis longus', group: '小腿肌' },
  { en: 'fibularis brevis', group: '小腿肌' },
  { en: 'soleus', group: '小腿肌' },
];
