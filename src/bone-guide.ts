/**
 * 骨面指引锚点：把“骨学卡”里的文字标志映射到三维骨模型表面。
 *
 * 坐标是相对该骨包围盒的示意值（不是影像测量坐标）：
 *   u：对右侧骨，0=外侧/世界 x 最小，1=内侧/世界 x 最大；左侧骨渲染时自动按 1-u 镜像；中线骨直接使用。
 *   v：0=下/足侧，1=上/头侧。
 *   w：0=后（背侧），1=前（腹侧）。
 * 运行时在所选骨的网格顶点中找离目标最近的表面点，并用该点法线判断是否朝向镜头；
 * 因而背面标志会随旋转出现/隐藏。点位用于学习时建立空间印象，不用于测量或手术定位。
 */
export interface BoneAnchor {
  /** 对应 BoneInfo.landmarks 的下标 */
  landmark: number;
  u: number;
  v: number;
  w: number;
  /** 复合骨/按序列命名的骨，只把该锚点用在匹配的部件上 */
  part?: RegExp;
}

export const BONE_ANCHORS: Record<string, BoneAnchor[]> = {
  'frontal-bone': [{ landmark: 0, u: 0.5, v: 0.74, w: 0.93 }, { landmark: 1, u: 0.25, v: 0.4, w: 0.95 }, { landmark: 3, u: 0.5, v: 0.24, w: 0.98 }],
  'parietal-bone': [{ landmark: 0, u: 0.2, v: 0.68, w: 0.42 }, { landmark: 1, u: 0.08, v: 0.5, w: 0.62 }],
  'occipital-bone': [{ landmark: 1, u: 0.31, v: 0.08, w: 0.32 }, { landmark: 3, u: 0.5, v: 0.7, w: 0.04 }],
  'temporal-bone': [{ landmark: 0, u: 0.18, v: 0.7, w: 0.58 }, { landmark: 1, u: 0.22, v: 0.46, w: 0.72 }, { landmark: 2, u: 0.36, v: 0.17, w: 0.15 }],
  'sphenoid-bone': [{ landmark: 4, u: 0.48, v: 0.08, w: 0.62 }],
  'ethmoid-bone': [{ landmark: 4, u: 0.72, v: 0.35, w: 0.82 }, { landmark: 0, u: 0.5, v: 0.86, w: 0.42 }],
  'nasal-bone': [{ landmark: 0, u: 0.5, v: 0.92, w: 0.58 }, { landmark: 1, u: 0.5, v: 0.09, w: 0.88 }],
  maxilla: [{ landmark: 0, u: 0.46, v: 0.57, w: 0.94 }, { landmark: 1, u: 0.5, v: 0.09, w: 0.74 }, { landmark: 2, u: 0.34, v: 0.69, w: 0.95 }, { landmark: 4, u: 0.82, v: 0.56, w: 0.12 }],
  'zygomatic-bone': [{ landmark: 0, u: 0.2, v: 0.68, w: 0.58 }, { landmark: 1, u: 0.13, v: 0.48, w: 0.24 }, { landmark: 2, u: 0.32, v: 0.5, w: 0.9 }],
  'palatine-bone': [{ landmark: 0, u: 0.5, v: 0.07, w: 0.44 }, { landmark: 3, u: 0.58, v: 0.09, w: 0.24 }],
  mandible: [{ landmark: 0, u: 0.38, v: 0.22, w: 0.95 }, { landmark: 1, u: 0.08, v: 0.27, w: 0.28 }, { landmark: 2, u: 0.23, v: 0.97, w: 0.2 }],
  vomer: [{ landmark: 2, u: 0.5, v: 0.06, w: 0.55 }, { landmark: 1, u: 0.5, v: 0.47, w: 0.05 }],
  'hyoid-bone': [{ landmark: 0, u: 0.5, v: 0.46, w: 0.94 }, { landmark: 1, u: 0.13, v: 0.66, w: 0.22 }, { landmark: 2, u: 0.3, v: 0.82, w: 0.58 }],

  atlas: [{ landmark: 0, u: 0.5, v: 0.5, w: 0.94 }, { landmark: 1, u: 0.16, v: 0.67, w: 0.48 }, { landmark: 2, u: 0.5, v: 0.5, w: 0.05 }],
  axis: [{ landmark: 0, u: 0.5, v: 0.97, w: 0.7 }, { landmark: 1, u: 0.2, v: 0.7, w: 0.45 }, { landmark: 2, u: 0.5, v: 0.34, w: 0.05 }],
  cervical: [{ landmark: 0, u: 0.5, v: 0.47, w: 0.9 }, { landmark: 1, u: 0.1, v: 0.55, w: 0.52 }, { landmark: 2, u: 0.5, v: 0.55, w: 0.05 }, { landmark: 3, u: 0.16, v: 0.7, w: 0.26 }],
  'thoracic-vertebra': [{ landmark: 0, u: 0.5, v: 0.42, w: 0.88 }, { landmark: 1, u: 0.1, v: 0.67, w: 0.2 }, { landmark: 2, u: 0.5, v: 0.58, w: 0.04 }, { landmark: 3, u: 0.24, v: 0.54, w: 0.28 }],
  'lumbar-vertebra': [{ landmark: 0, u: 0.5, v: 0.4, w: 0.93 }, { landmark: 1, u: 0.14, v: 0.58, w: 0.36 }, { landmark: 2, u: 0.22, v: 0.7, w: 0.14 }, { landmark: 3, u: 0.5, v: 0.5, w: 0.05 }],
  sacrum: [{ landmark: 0, u: 0.5, v: 0.95, w: 0.88 }, { landmark: 1, u: 0.33, v: 0.58, w: 0.84 }, { landmark: 2, u: 0.5, v: 0.07, w: 0.05 }, { landmark: 3, u: 0.5, v: 0.5, w: 0.06 }, { landmark: 4, u: 0.1, v: 0.64, w: 0.3 }],
  coccyx: [{ landmark: 0, u: 0.5, v: 0.95, w: 0.55 }, { landmark: 1, u: 0.3, v: 0.76, w: 0.25 }, { landmark: 2, u: 0.5, v: 0.08, w: 0.25 }],

  'rib-1': [{ landmark: 0, u: 0.24, v: 0.6, w: 0.62 }, { landmark: 1, u: 0.64, v: 0.77, w: 0.68 }, { landmark: 2, u: 0.06, v: 0.58, w: 0.1 }, { landmark: 3, u: 0.9, v: 0.54, w: 0.72 }],
  'rib-2': [{ landmark: 0, u: 0.08, v: 0.61, w: 0.52 }, { landmark: 1, u: 0.54, v: 0.54, w: 0.06 }, { landmark: 2, u: 0.94, v: 0.46, w: 0.82 }],
  'rib-typical': [{ landmark: 0, u: 0.55, v: 0.56, w: 0.04 }, { landmark: 1, u: 0.03, v: 0.46, w: 0.22 }, { landmark: 2, u: 0.09, v: 0.35, w: 0.48 }, { landmark: 3, u: 0.95, v: 0.45, w: 0.86 }],
  'rib-11': [{ landmark: 0, u: 0.56, v: 0.66, w: 0.08 }, { landmark: 1, u: 0.09, v: 0.4, w: 0.42 }, { landmark: 2, u: 0.26, v: 0.31, w: 0.55 }],
  'rib-12': [{ landmark: 0, u: 0.56, v: 0.7, w: 0.08 }, { landmark: 1, u: 0.1, v: 0.42, w: 0.54 }, { landmark: 2, u: 0.3, v: 0.16, w: 0.42 }],
  sternum: [{ landmark: 0, u: 0.5, v: 0.54, w: 0.88, part: /manubrium/i }, { landmark: 1, u: 0.5, v: 0.08, w: 0.85, part: /manubrium/i }, { landmark: 2, u: 0.5, v: 0.5, w: 0.86, part: /body of sternum/i }, { landmark: 3, u: 0.5, v: 0.48, w: 0.78, part: /xiphoid/i }],

  clavicle: [{ landmark: 0, u: 0.97, v: 0.5, w: 0.56 }, { landmark: 1, u: 0.03, v: 0.5, w: 0.46 }, { landmark: 2, u: 0.34, v: 0.5, w: 0.54 }, { landmark: 3, u: 0.24, v: 0.24, w: 0.3 }],
  scapula: [{ landmark: 0, u: 0.06, v: 0.77, w: 0.14 }, { landmark: 1, u: 0.03, v: 0.55, w: 0.4 }, { landmark: 2, u: 0.13, v: 0.82, w: 0.78 }, { landmark: 3, u: 0.48, v: 0.42, w: 0.92 }, { landmark: 4, u: 0.3, v: 0.9, w: 0.55 }, { landmark: 5, u: 0.35, v: 0.05, w: 0.48 }],
  humerus: [{ landmark: 0, u: 0.71, v: 0.935, w: 0.58 }, { landmark: 1, u: 0.42, v: 0.86, w: 0.99 }, { landmark: 2, u: 0.58, v: 0.75, w: 0.95 }, { landmark: 3, u: 0.08, v: 0.55, w: 0.9 }, { landmark: 4, u: 0.5, v: 0.52, w: 0.05 }, { landmark: 5, u: 0.9, v: 0.09, w: 0.5 }, { landmark: 6, u: 0.55, v: 0.06, w: 0.9 }],
  radius: [{ landmark: 0, u: 0.84, v: 0.96, w: 0.54 }, { landmark: 1, u: 0.76, v: 0.855, w: 0.82 }, { landmark: 2, u: 0.95, v: 0.52, w: 0.36 }, { landmark: 3, u: 0.08, v: 0.06, w: 0.54 }, { landmark: 4, u: 0.4, v: 0.15, w: 0.06 }],
  ulna: [{ landmark: 0, u: 0.55, v: 0.98, w: 0.09 }, { landmark: 1, u: 0.55, v: 0.82, w: 0.9 }, { landmark: 2, u: 0.08, v: 0.86, w: 0.54 }, { landmark: 3, u: 0.05, v: 0.5, w: 0.36 }, { landmark: 4, u: 0.84, v: 0.06, w: 0.26 }],

  scaphoid: [{ landmark: 0, u: 0.2, v: 0.35, w: 0.95 }, { landmark: 1, u: 0.5, v: 0.5, w: 0.54 }, { landmark: 2, u: 0.45, v: 0.9, w: 0.5 }, { landmark: 3, u: 0.55, v: 0.1, w: 0.55 }],
  lunate: [{ landmark: 0, u: 0.45, v: 0.9, w: 0.5 }, { landmark: 1, u: 0.5, v: 0.1, w: 0.5 }, { landmark: 2, u: 0.5, v: 0.5, w: 0.94 }, { landmark: 3, u: 0.06, v: 0.5, w: 0.5 }],
  triquetral: [{ landmark: 0, u: 0.5, v: 0.45, w: 0.95 }, { landmark: 1, u: 0.45, v: 0.9, w: 0.45 }, { landmark: 2, u: 0.5, v: 0.15, w: 0.42 }],
  pisiform: [{ landmark: 0, u: 0.5, v: 0.5, w: 0.98 }, { landmark: 1, u: 0.5, v: 0.5, w: 0.05 }],
  trapezium: [{ landmark: 0, u: 0.15, v: 0.1, w: 0.55 }, { landmark: 1, u: 0.2, v: 0.65, w: 0.95 }, { landmark: 2, u: 0.6, v: 0.9, w: 0.45 }],
  trapezoid: [{ landmark: 0, u: 0.55, v: 0.1, w: 0.55 }, { landmark: 1, u: 0.4, v: 0.9, w: 0.45 }],
  capitate: [{ landmark: 0, u: 0.45, v: 0.92, w: 0.45 }, { landmark: 1, u: 0.5, v: 0.15, w: 0.55 }, { landmark: 2, u: 0.5, v: 0.5, w: 0.95 }],
  hamate: [{ landmark: 0, u: 0.35, v: 0.4, w: 0.97 }, { landmark: 1, u: 0.55, v: 0.15, w: 0.5 }, { landmark: 2, u: 0.45, v: 0.9, w: 0.45 }],
  metacarpal: [{ landmark: 0, u: 0.5, v: 0.95, w: 0.5 }, { landmark: 1, u: 0.5, v: 0.5, w: 0.62 }, { landmark: 2, u: 0.5, v: 0.06, w: 0.55 }],
  'hand-phalanx': [{ landmark: 0, u: 0.5, v: 0.9, w: 0.55 }, { landmark: 1, u: 0.5, v: 0.5, w: 0.68 }, { landmark: 2, u: 0.5, v: 0.08, w: 0.56, part: /distal phalanx/i }, { landmark: 3, u: 0.55, v: 0.74, w: 0.5, part: /proximal phalanx/i }],

  'hip-bone': [{ landmark: 0, u: 0.25, v: 0.95, w: 0.4 }, { landmark: 1, u: 0.8, v: 0.78, w: 0.03 }, { landmark: 2, u: 0.03, v: 0.42, w: 0.45 }, { landmark: 3, u: 0.22, v: 0.2, w: 0.08 }, { landmark: 4, u: 0.5, v: 0.2, w: 0.35 }, { landmark: 5, u: 0.9, v: 0.22, w: 0.85 }],
  femur: [{ landmark: 0, u: 0.92, v: 0.97, w: 0.58 }, { landmark: 1, u: 0.75, v: 0.9, w: 0.55 }, { landmark: 2, u: 0.08, v: 0.86, w: 0.92 }, { landmark: 3, u: 0.5, v: 0.82, w: 0.9 }, { landmark: 4, u: 0.78, v: 0.055, w: 0.7 }, { landmark: 5, u: 0.55, v: 0.1, w: 0.98 }],
  patella: [{ landmark: 0, u: 0.5, v: 0.95, w: 0.65 }, { landmark: 1, u: 0.5, v: 0.06, w: 0.65 }, { landmark: 2, u: 0.5, v: 0.55, w: 0.05 }, { landmark: 3, u: 0.5, v: 0.5, w: 0.98 }],
  tibia: [{ landmark: 0, u: 0.45, v: 0.995, w: 0.55 }, { landmark: 1, u: 0.55, v: 0.82, w: 0.96 }, { landmark: 2, u: 0.5, v: 0.49, w: 1.0 }, { landmark: 3, u: 0.03, v: 0.6, w: 0.55 }, { landmark: 4, u: 0.88, v: 0.06, w: 0.55 }],
  fibula: [{ landmark: 0, u: 0.55, v: 0.96, w: 0.65 }, { landmark: 1, u: 0.55, v: 0.84, w: 0.55 }, { landmark: 2, u: 0.95, v: 0.5, w: 0.45 }, { landmark: 3, u: 0.55, v: 0.06, w: 0.55 }],

  talus: [{ landmark: 0, u: 0.5, v: 0.9, w: 0.35 }, { landmark: 1, u: 0.55, v: 0.45, w: 0.97 }, { landmark: 2, u: 0.5, v: 0.55, w: 0.68 }, { landmark: 3, u: 0.5, v: 0.35, w: 0.05 }, { landmark: 4, u: 0.5, v: 0.15, w: 0.05 }],
  calcaneus: [{ landmark: 0, u: 0.45, v: 0.15, w: 0.04 }, { landmark: 1, u: 0.88, v: 0.45, w: 0.45 }, { landmark: 2, u: 0.5, v: 0.9, w: 0.4 }, { landmark: 3, u: 0.5, v: 0.45, w: 0.96 }, { landmark: 4, u: 0.55, v: 0.67, w: 0.52 }],
  navicular: [{ landmark: 0, u: 0.88, v: 0.3, w: 0.5 }, { landmark: 1, u: 0.5, v: 0.5, w: 0.05 }, { landmark: 2, u: 0.5, v: 0.5, w: 0.95 }, { landmark: 3, u: 0.45, v: 0.9, w: 0.45 }],
  cuboid: [{ landmark: 0, u: 0.5, v: 0.5, w: 0.05 }, { landmark: 1, u: 0.55, v: 0.5, w: 0.95 }, { landmark: 2, u: 0.4, v: 0.08, w: 0.55 }],
  cuneiform: [{ landmark: 0, u: 0.6, v: 0.38, w: 0.6, part: /medial cuneiform/i }, { landmark: 1, u: 0.5, v: 0.5, w: 0.6, part: /intermediate cuneiform/i }, { landmark: 2, u: 0.5, v: 0.5, w: 0.6, part: /lateral cuneiform/i }, { landmark: 3, u: 0.5, v: 0.6, w: 0.1, part: /intermediate cuneiform/i }],
  metatarsal: [{ landmark: 0, u: 0.5, v: 0.5, w: 0.05 }, { landmark: 1, u: 0.5, v: 0.08, w: 0.88, part: /first metatarsal/i }, { landmark: 2, u: 0.1, v: 0.4, w: 0.1, part: /fifth metatarsal/i }, { landmark: 3, u: 0.5, v: 0.45, w: 0.9 }],
  'foot-phalanx': [{ landmark: 0, u: 0.5, v: 0.5, w: 0.08 }, { landmark: 1, u: 0.5, v: 0.55, w: 0.5 }, { landmark: 2, u: 0.5, v: 0.55, w: 0.8, part: /big toe/i }, { landmark: 3, u: 0.5, v: 0.45, w: 0.9, part: /distal phalanx/i }],
  sesamoid: [{ landmark: 0, u: 0.5, v: 0.5, w: 0.94 }, { landmark: 1, u: 0.5, v: 0.9, w: 0.5 }, { landmark: 2, u: 0.5, v: 0.08, w: 0.5 }],
};

export function anchorsForBone(id: string | undefined): BoneAnchor[] {
  return id ? (BONE_ANCHORS[id] ?? []) : [];
}

/** 传给三维场景、等待投影到骨表面的标注。 */
export interface SceneAnnotation {
  id: string;
  landmark: number;
  number: number;
  label: string;
  detail: string;
  u: number;
  v: number;
  w: number;
  part?: RegExp;
}
