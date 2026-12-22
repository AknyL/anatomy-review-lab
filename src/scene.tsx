/**
 * 三维场景核心基于 MIT 许可的 ashemag/human-atlas（见 LICENSE-upstream-human-atlas.txt），
 * 在本项目中改写了深色视觉主题、中文标签、自测锁定模式和镜头取景。
 */
import { useEffect, useRef } from 'react';
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createExplosionLayout } from './explosion-layout';
import { decodeModelResponse } from './model-download';
import { modelUrl } from './modelSource';
import { PointerTap } from './pointer-tap';
import { labelFor, primarySystem, SYSTEMS, type Atlas, type SceneState } from './anatomy';
import type { SceneAnnotation } from './bone-guide';

interface Props {
  atlas: Atlas;
  state: SceneState;
  /** 识图自测时锁定点选和悬停名称，只保留旋转、缩放。 */
  quiet?: boolean;
  /** 自测时不高亮目标结构，保留真实的系统配色。 */
  highlightSelected?: boolean;
  onSelect: (id: string) => void;
  onProgress: (n: number) => void;
  onError: (s: string) => void;
  /** 当前选中骨型的骨面标志锚点；空数组表示不显示骨面指引。 */
  annotations?: SceneAnnotation[];
  activeAnnotation?: number | null;
  onAnnotationSelect?: (landmark: number) => void;
}

export default function AnatomyScene({
  atlas, state, quiet = false, highlightSelected = true, onSelect, onProgress, onError, annotations = [], activeAnnotation = null, onAnnotationSelect,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(state);
  const select = useRef(onSelect);
  const quietRef = useRef(quiet);
  const highlightRef = useRef(highlightSelected);
  const annotationsRef = useRef(annotations);
  const activeAnnotationRef = useRef(activeAnnotation);
  const selectAnnotationRef = useRef(onAnnotationSelect);
  latest.current = state;
  select.current = onSelect;
  quietRef.current = quiet;
  highlightRef.current = highlightSelected;
  annotationsRef.current = annotations;
  activeAnnotationRef.current = activeAnnotation;
  selectAnnotationRef.current = onAnnotationSelect;

  useEffect(() => {
    const el = host.current!;
    let disposed = false, frame = 0, dirty = true, ready = false;
    let lastView = '', lastReset = -1, lastIsolate = '', layoutKey = '', amount = 0, lastVisibleKey = '';
    let lastState: SceneState | null = null;
    let lastHighlight = highlightRef.current;
    const abort = new AbortController();
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      onError('当前浏览器无法启动 3D 渲染。请使用开启硬件加速的 Chrome 或 Edge 浏览器。');
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth <= 1180 ? 1.5 : 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('aria-label', '交互式三维人体解剖模型。拖动旋转，滚轮或双指缩放，点击结构可查看名称与讲解。');
    renderer.domElement.style.touchAction = 'none';

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(34, 1, 0.005, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    camera.position.set(1.4, 1.05, 3.6);
    controls.target.set(0, 0.85, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.085;
    controls.minDistance = 0.07;
    controls.maxDistance = 40;
    controls.maxPolarAngle = Math.PI * 0.96;
    controls.addEventListener('change', () => { dirty = true; });

    const pmrem = new T.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04);
    scene.environment = env.texture;
    room.dispose();
    pmrem.dispose();
    scene.add(new T.HemisphereLight(0xdff5ff, 0x0a1216, 0.58));
    const key = new T.DirectionalLight(0xfff0df, 1.85);
    key.position.set(-2.4, 4, 3.4);
    scene.add(key);
    const rim = new T.DirectionalLight(0x73ecd9, 1.85);
    rim.position.set(2.2, 2.3, -3.2);
    scene.add(rim);
    const fill = new T.DirectionalLight(0xff9b8a, 0.48);
    fill.position.set(2.4, -0.4, 2);
    scene.add(fill);

    const ground = new T.Mesh(new T.CircleGeometry(30, 96), new T.MeshStandardMaterial({ color: 0x071013, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.019;
    scene.add(ground);
    const platform = new T.Mesh(new T.CylinderGeometry(0.68, 0.7, 0.028, 100), new T.MeshStandardMaterial({ color: 0x0b191c, metalness: 0.35, roughness: 0.52 }));
    platform.position.y = -0.016;
    scene.add(platform);
    const ring = new T.Mesh(new T.RingGeometry(0.63, 0.632, 128), new T.MeshBasicMaterial({ color: 0x65e2cf, transparent: true, opacity: 0.42, side: T.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.001;
    scene.add(ring);
    const innerRing = new T.Mesh(new T.RingGeometry(0.55, 0.551, 128), new T.MeshBasicMaterial({ color: 0x65e2cf, transparent: true, opacity: 0.16, side: T.DoubleSide }));
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.001;
    scene.add(innerRing);

    const width = T.MathUtils.ceilPowerOfTwo(atlas.parts.length);
    const data = new Float32Array(width * 4);
    const partTexture = new T.DataTexture(data, width, 1, T.RGBAFormat, T.FloatType);
    partTexture.needsUpdate = true;
    const selectedData = new Uint8Array(width * 4);
    const selectionTexture = new T.DataTexture(selectedData, width, 1);
    selectionTexture.needsUpdate = true;
    const focusUniform = { value: new T.Color('#74ead6') };
    const focusMix = { value: 0.78 };
    const partIdMap = new Map(atlas.parts.map(p => [p.id, p]));

    const materials: T.Material[] = [];
    const geometries: T.BufferGeometry[] = [];
    const pickers: (T.Mesh | undefined)[] = [];
    const centers = atlas.parts.map(p => new T.Vector3().fromArray(p.bounds[0]).add(new T.Vector3().fromArray(p.bounds[1])).multiplyScalar(0.5));
    const offsets: T.Vector3[] = [];
    const bounds = atlas.parts.map(p => new T.Box3(new T.Vector3().fromArray(p.bounds[0]), new T.Vector3().fromArray(p.bounds[1])));
    let packingWidth = 1, packingHeight = 1;

    const markerPositions = new Float32Array(atlas.parts.length * 3);
    const markerGeometry = new T.BufferGeometry();
    markerGeometry.setAttribute('position', new T.BufferAttribute(markerPositions, 3));
    const markerMaterial = new T.PointsMaterial({ color: 0x7fe8d8, size: 5, sizeAttenuation: false, transparent: true, opacity: 0.8, depthTest: false });
    markerMaterial.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (distance(gl_PointCoord, vec2(0.5)) > 0.5) discard;');
    };
    const markers = new T.Points(markerGeometry, markerMaterial);
    markers.frustumCulled = false;
    markers.renderOrder = 10;
    markers.visible = false;
    scene.add(markers);

    const hover = document.createElement('div');
    hover.className = 'part-hover';
    hover.setAttribute('role', 'tooltip');
    hover.hidden = true;
    el.appendChild(hover);

    // 骨面指引：编号金属点按骨网格真实表面点投影，背向镜头的点自动隐藏；不参与 WebGL 拾取。
    const annotationLayer = document.createElement('div');
    annotationLayer.className = 'bone-annotations';
    annotationLayer.hidden = true;
    el.appendChild(annotationLayer);
    type ResolvedAnnotation = { annotation: SceneAnnotation; partIndex: number; point: T.Vector3; normal: T.Vector3; el: HTMLButtonElement; line: SVGLineElement; dot: SVGCircleElement };
    let resolvedAnnotations: ResolvedAnnotation[] = [];
    let lastAnnotationKey = '';
    const targetAnchor = new T.Vector3(), worldAnchor = new T.Vector3(), cameraToAnchor = new T.Vector3();
    const svgNS = 'http://www.w3.org/2000/svg';
    const resolveAnnotations = () => {
      annotationLayer.replaceChildren();
      resolvedAnnotations = [];
      const list = annotationsRef.current ?? [];
      if (!list.length) { annotationLayer.hidden = true; return; }
      const svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('class', 'bone-pin-lines');
      svg.setAttribute('aria-hidden', 'true');
      annotationLayer.appendChild(svg);
      const selected = new Set(latest.current.selected);
      atlas.parts.forEach((p, i) => {
        if (!selected.has(p.id)) return;
        const geometry = pickers[i]?.geometry;
        const positions = geometry?.getAttribute('position'), normals = geometry?.getAttribute('normal');
        if (!geometry || !positions || !normals) return;
        const min = bounds[i].min, size = bounds[i].max.clone().sub(min);
        const isLeft = /(^|\s)left(\s|$)/i.test(p.name) || /\(left\)/i.test(p.name);
        for (const annotation of list) {
          if (annotation.part && !annotation.part.test(p.name)) continue;
          const u = isLeft ? 1 - annotation.u : annotation.u;
          targetAnchor.set(min.x + u * size.x, min.y + annotation.v * size.y, min.z + annotation.w * size.z);
          let best = -1, bestDistance = Infinity;
          for (let vi = 0; vi < positions.count; vi++) {
            const dx = positions.getX(vi) - targetAnchor.x, dy = positions.getY(vi) - targetAnchor.y, dz = positions.getZ(vi) - targetAnchor.z;
            const distance = dx * dx + dy * dy + dz * dz;
            if (distance < bestDistance) { bestDistance = distance; best = vi; }
          }
          if (best < 0) continue;
          const point = new T.Vector3().fromBufferAttribute(positions as T.BufferAttribute, best);
          const normal = new T.Vector3().fromBufferAttribute(normals as T.BufferAttribute, best);
          if (normal.lengthSq() < 0.001) normal.copy(point).sub(centers[i]);
          normal.normalize();
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'bone-pin';
          button.dataset.landmark = String(annotation.landmark);
          button.setAttribute('aria-label', `骨面标注 ${annotation.number}：${annotation.label}`);
          const no = document.createElement('span');
          no.className = 'bone-pin-no';
          no.textContent = String(annotation.number);
          const tip = document.createElement('span');
          tip.className = 'bone-pin-tip';
          const title = document.createElement('strong');
          title.textContent = annotation.label;
          const detail = document.createElement('em');
          detail.textContent = annotation.detail;
          tip.append(title, detail);
          button.append(no, tip);
          const line = document.createElementNS(svgNS, 'line');
          const dot = document.createElementNS(svgNS, 'circle');
          dot.setAttribute('r', '2.6');
          line.style.display = 'none';
          dot.style.display = 'none';
          svg.append(line, dot);
          button.addEventListener('pointerdown', event => event.stopPropagation());
          button.addEventListener('click', event => { event.stopPropagation(); selectAnnotationRef.current?.(annotation.landmark); });
          annotationLayer.appendChild(button);
          resolvedAnnotations.push({ annotation, partIndex: i, point, normal: normal.clone(), el: button, line, dot });
        }
      });
      annotationLayer.hidden = resolvedAnnotations.length === 0;
    };
    const updateAnnotations = () => {
      if (!resolvedAnnotations.length) return;
      const w = el.clientWidth, h = el.clientHeight, active = activeAnnotationRef.current;
      const items = resolvedAnnotations.map(item => {
        const i = item.partIndex;
        worldAnchor.copy(item.point).add(targetAnchor.set(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]));
        cameraToAnchor.copy(camera.position).sub(worldAnchor).normalize();
        const frontFacing = item.normal.dot(cameraToAnchor) > 0.045;
        projected.copy(worldAnchor).project(camera);
        const baseX = (projected.x + 1) * w / 2, baseY = (1 - projected.y) * h / 2;
        const visible = frontFacing && projected.z > -1 && projected.z < 1 && baseX > -18 && baseX < w + 18 && baseY > -18 && baseY < h + 18;
        return { item, x: baseX, y: baseY, baseX, baseY, visible };
      });
      // 小屏或骨端多个骨性标志挤在一起时，圆点沿径向外展，并用金线连回真实骨面锚点，避免编号互相遮挡。
      const minGap = w <= 1180 ? 34 : 30;
      const minY = w <= 1180 ? 116 : 26, maxY = h - 24;
      for (let iteration = 0; iteration < 28; iteration++) {
        let moved = false;
        for (let a = 0; a < items.length; a++) {
          if (!items[a].visible) continue;
          for (let b = a + 1; b < items.length; b++) {
            if (!items[b].visible) continue;
            let dx = items[b].x - items[a].x, dy = items[b].y - items[a].y;
            let distance = Math.hypot(dx, dy);
            if (distance >= minGap) continue;
            if (distance < 0.01) {
              const angle = a * 2.399963 + b * 0.91 + 0.35;
              dx = Math.cos(angle); dy = Math.sin(angle); distance = 1;
            }
            const push = (minGap - distance) * 0.28 + 0.08, nx = dx / distance, ny = dy / distance;
            items[a].x = Math.min(w - 18, Math.max(18, items[a].x - nx * push));
            items[a].y = Math.min(maxY, Math.max(minY, items[a].y - ny * push));
            items[b].x = Math.min(w - 18, Math.max(18, items[b].x + nx * push));
            items[b].y = Math.min(maxY, Math.max(minY, items[b].y + ny * push));
            moved = true;
          }
        }
        if (!moved) break;
      }
      for (const { item, x, y, baseX, baseY, visible } of items) {
        const displaced = visible && Math.hypot(x - baseX, y - baseY) > 1.2;
        item.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        item.el.classList.toggle('backface', !visible);
        item.el.classList.toggle('active', item.annotation.landmark === active);
        item.el.classList.toggle('tip-left', x < 170);
        item.el.classList.toggle('tip-right', x > w - 170);
        item.el.classList.toggle('tip-bottom', y < 260);
        item.el.classList.toggle('has-leader', displaced);
        item.line.style.display = displaced ? '' : 'none';
        item.dot.style.display = displaced ? '' : 'none';
        if (displaced) {
          item.line.setAttribute('x1', baseX.toFixed(1)); item.line.setAttribute('y1', baseY.toFixed(1));
          item.line.setAttribute('x2', x.toFixed(1)); item.line.setAttribute('y2', y.toFixed(1));
          item.dot.setAttribute('cx', baseX.toFixed(1)); item.dot.setAttribute('cy', baseY.toFixed(1));
        }
      }
    };

    type Target = { index: number; x: number; y: number; left: number; right: number; top: number; bottom: number };
    let targets: Target[] = [];
    const projected = new T.Vector3();
    const findTarget = (x: number, y: number, radius: number) => {
      let best = -1, score = Infinity;
      for (const t of targets) {
        const dx = Math.max(t.left - x, 0, x - t.right), dy = Math.max(t.top - y, 0, y - t.bottom), distance = Math.hypot(dx, dy);
        if (distance > radius) continue;
        const candidate = distance + Math.hypot(t.x - x, t.y - y) * 0.025;
        if (candidate < score) { score = candidate; best = t.index; }
      }
      return best;
    };

    const materialFor = (system: string) => {
      const skin = system === 'integumentary';
      const femaleSkin = skin && atlas.sex === 'female';
      const color = femaleSkin ? '#d9af9c' : (SYSTEMS.find(s => s.id === system)?.color ?? '#aebbb8');
      const m = new T.MeshStandardMaterial({
        color, metalness: 0.1, roughness: femaleSkin ? 0.58 : 0.52, envMapIntensity: 0.5, side: T.DoubleSide,
        transparent: skin, opacity: skin ? (femaleSkin ? 0.94 : 0.085) : 1, depthWrite: !skin || femaleSkin,
      });
      m.onBeforeCompile = shader => {
        shader.uniforms.partState = { value: partTexture };
        shader.uniforms.selectionState = { value: selectionTexture };
        shader.uniforms.stateWidth = { value: width };
        shader.uniforms.focusColor = focusUniform;
        shader.uniforms.focusMix = focusMix;
        shader.vertexShader = 'attribute float partIndex; uniform sampler2D partState; uniform sampler2D selectionState; uniform float stateWidth; varying float partVisible; varying float partSelected;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec2 stateUv = vec2((partIndex + 0.5) / stateWidth, 0.5); vec4 state = texture2D(partState, stateUv); transformed += state.xyz; partVisible = state.w; partSelected = texture2D(selectionState, stateUv).r;');
        shader.fragmentShader = 'uniform vec3 focusColor; uniform float focusMix; varying float partVisible; varying float partSelected;\n' + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (partVisible < 0.5) discard;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, focusColor, partSelected * focusMix);');
      };
      materials.push(m);
      return m;
    };
    const mats = new Map(SYSTEMS.map(s => [s.id, materialFor(s.id)]));

    let loaded = 0;
    const loadChunk = async (ci: number) => {
      const chunk = atlas.chunks[ci];
      const compressed = !!chunk.gzip && typeof DecompressionStream !== 'undefined';
      // GitHub Pages 等子路径部署：模型清单中的 /models/... 是站点根相对路径，须拼接 Vite base 后再请求。
      const chunkPath = (compressed ? chunk.gzip! : chunk.url).replace(/^\/+/, '');
      const response = await fetch(modelUrl(chunkPath), { signal: abort.signal });
      const buffer = await decodeModelResponse(response, chunk.bytes, compressed);
      if (disposed) return;
      const groups = new Map<string, T.BufferGeometry[]>();
      atlas.parts.forEach((p, i) => {
        if (p.chunk !== ci) return;
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(new Float32Array(buffer, p.positions, p.vertexCount * 3), 3));
        g.setAttribute('normal', new T.BufferAttribute(new Int16Array(buffer, p.normals, p.vertexCount * 3), 3, true));
        g.setIndex(new T.BufferAttribute(new Uint32Array(buffer, p.indices, p.indexCount), 1));
        g.boundingBox = bounds[i].clone();
        g.computeBoundingSphere();
        const pick = new T.Mesh(g);
        pick.matrixAutoUpdate = false;
        pickers[i] = pick;
        geometries.push(g);
        g.setAttribute('partIndex', new T.BufferAttribute(new Float32Array(p.vertexCount).fill(i), 1));
        const list = groups.get(p.system) ?? [];
        list.push(g);
        groups.set(p.system, list);
      });
      groups.forEach((gs, system) => {
        const geometry = mergeGeometries(gs, false);
        if (!geometry) throw new Error('解剖模型拼装失败，请刷新页面重试。');
        geometries.push(geometry);
        const mesh = new T.Mesh(geometry, mats.get(system as never));
        mesh.frustumCulled = false;
        scene.add(mesh);
      });
      lastState = null;
      loaded++;
      onProgress(Math.round(loaded / atlas.chunks.length * 100));
      dirty = true;
    };
    (async () => {
      try {
        let cursor = 0;
        await Promise.all(Array.from({ length: 3 }, async () => {
          while (cursor < atlas.chunks.length) { const i = cursor++; await loadChunk(i); }
        }));
        if (!disposed) { ready = true; dirty = true; }
      } catch (e) {
        if (!disposed && (e as Error).name !== 'AbortError') {
          onError(e instanceof Error ? e.message : '解剖模型加载失败。');
        }
      }
    })();

    const viewDirection = (view: string) => view === 'front'
      ? new T.Vector3(0, 0.02, 1)
      : view === 'back'
        ? new T.Vector3(0, 0.02, -1)
        : view === 'side'
          ? new T.Vector3(1, 0.02, 0)
          : new T.Vector3(0.35, 0.06, 1).normalize();
    const fit = (view: string, extent = 0) => {
      // 镜头自动适配当前可见的解剖结构：只显示内脏/脑/眼时自动拉近，显示全身骨架时保留边距。
      const w = el.clientWidth, h = el.clientHeight, mobile = w <= 1180, s = latest.current;
      const tanHalf = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
      let left = mobile ? 10 : 320, right = mobile ? w - 10 : w - 28, top = mobile ? 116 : 86, bottom = mobile ? h - 108 : h - 124;
      const tabletLandscape = mobile && w >= 768 && w > h;
      if (s.inspectorOpen && !s.isolate) {
        if (tabletLandscape) { left = 24; right = w - 488; top = 122; bottom = h - 100; }
        else if (!mobile) right = w - 456;
        else bottom = Math.min(bottom, h * 0.46);
      }
      const regionW = Math.max(120, right - left), regionH = Math.max(120, bottom - top);
      const box = new T.Box3();
      let hasVisible = false;
      const cornerMin = new T.Vector3(), cornerMax = new T.Vector3();
      atlas.parts.forEach((p, i) => {
        if (data[i * 4 + 3] > 0.5) {
          // 用当前实际位移后的包围盒取景，这样拆解到任意比例都能完整落在可视区域。
          cornerMin.set(bounds[i].min.x + data[i * 4], bounds[i].min.y + data[i * 4 + 1], bounds[i].min.z + data[i * 4 + 2]);
          cornerMax.set(bounds[i].max.x + data[i * 4], bounds[i].max.y + data[i * 4 + 1], bounds[i].max.z + data[i * 4 + 2]);
          box.expandByPoint(cornerMin);
          box.expandByPoint(cornerMax);
          hasVisible = true;
        }
      });
      const center = hasVisible ? box.getCenter(new T.Vector3()) : new T.Vector3(0, 0.86, 0);
      const half = hasVisible ? box.getSize(new T.Vector3()).multiplyScalar(0.5) : new T.Vector3(0.28, 0.9, 0.17);
      const baseDir = viewDirection(view);
      const rightVec = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), baseDir).normalize();
      const upVec = new T.Vector3().crossVectors(baseDir, rightVec).normalize();
      const halfW = Math.abs(rightVec.x) * half.x + Math.abs(rightVec.y) * half.y + Math.abs(rightVec.z) * half.z;
      const halfH = Math.abs(upVec.x) * half.x + Math.abs(upVec.y) * half.y + Math.abs(upVec.z) * half.z;
      const margin = mobile ? 1.07 : 1.075;
      const distance = Math.max(0.35, Math.max(halfH * h / (tanHalf * regionH), halfW * h / (tanHalf * regionW)) * margin);
      if (extent > 0.8) view = 'front';
      const direction = viewDirection(view);
      controls.target.copy(center);
      camera.position.copy(controls.target).addScaledVector(direction, distance);
      camera.setViewOffset(w, h, w / 2 - (left + right) / 2, h / 2 - (top + bottom) / 2, w, h);
      controls.update();
      dirty = true;
    };
    const resize = () => {
      layoutKey = '';
      lastState = null;
      renderer.setPixelRatio(Math.min(devicePixelRatio, el.clientWidth <= 1180 || el.clientHeight < 600 ? 1.5 : 2));
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
      fit(latest.current.view, amount);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);

    const raycaster = new T.Raycaster(), pointer = new T.Vector2(), tap = new PointerTap(), worldBox = new T.Box3(), hitPoint = new T.Vector3();
    const down = (e: PointerEvent) => {
      hover.hidden = true;
      tap.down(e.pointerId, e.clientX, e.clientY, e.pointerType === 'touch' ? 12 : 5);
    };
    const move = (e: PointerEvent) => {
      tap.move(e.pointerId, e.clientX, e.clientY);
      if (quietRef.current) { hover.hidden = true; renderer.domElement.style.cursor = 'grab'; return; }
      if (e.buttons || amount < 0.5 || e.pointerType === 'touch') { hover.hidden = true; return; }
      const rect = el.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top, index = findTarget(x, y, 12);
      hover.hidden = index < 0;
      renderer.domElement.style.cursor = index < 0 ? 'grab' : 'pointer';
      if (index >= 0) {
        hover.textContent = labelFor(atlas.parts[index].name);
        hover.style.left = `${Math.max(8, Math.min(x + 14, el.clientWidth - 280))}px`;
        hover.style.top = `${Math.max(8, Math.min(y + 18, el.clientHeight - 55))}px`;
      }
    };
    const cancel = (e: PointerEvent) => tap.cancel(e.pointerId);
    const up = (e: PointerEvent) => {
      const validTap = tap.up(e.pointerId, e.clientX, e.clientY);
      if (!validTap || !ready || quietRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set((e.clientX - rect.left) / rect.width * 2 - 1, -(e.clientY - rect.top) / rect.height * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      let nearest = Infinity, found = -1;
      const hasSolid = atlas.parts.some((p, i) => p.system !== 'integumentary' && data[i * 4 + 3] > 0.5);
      pickers.forEach((mesh, i) => {
        if (!mesh || data[i * 4 + 3] < 0.5 || (hasSolid && atlas.parts[i].system === 'integumentary')) return;
        worldBox.copy(bounds[i]).translate(mesh.position);
        if (!raycaster.ray.intersectBox(worldBox, hitPoint)) return;
        const hits = raycaster.intersectObject(mesh, false);
        if (hits[0] && hits[0].distance < nearest) { nearest = hits[0].distance; found = i; }
      });
      if (found < 0 && amount > 0.45) found = findTarget(e.clientX - rect.left, e.clientY - rect.top, e.pointerType === 'touch' ? 24 : 16);
      if (found >= 0) { hover.hidden = true; select.current(atlas.parts[found].id); }
    };
    renderer.domElement.addEventListener('pointerdown', down);
    renderer.domElement.addEventListener('pointermove', move);
    renderer.domElement.addEventListener('pointerup', up);
    renderer.domElement.addEventListener('pointercancel', cancel);

    const clock = new T.Clock();
    let lastExtent = -1;
    const animate = () => {
      if (disposed) return;
      frame = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05), s = latest.current;
      const changed = lastState?.visible !== s.visible || lastState?.selected !== s.selected || lastState?.isolate !== s.isolate;
      const moving = Math.abs(amount - s.explode) > 0.0001;
      if (moving) { amount = T.MathUtils.damp(amount, s.explode, 8, dt); dirty = true; }
      if (changed || moving || lastExtent < 0 || lastHighlight !== highlightRef.current) {
        const visible = new Set(s.visible), selection = new Set(s.selected);
        const visibleParts = atlas.parts.filter(p => s.isolate ? selection.has(p.id) : visible.has(p.system) || selection.has(p.id));
        const nextLayoutKey = visibleParts.map(p => p.id).join(',') + ':' + camera.aspect.toFixed(3);
        if (nextLayoutKey !== layoutKey) {
          const layout = createExplosionLayout(visibleParts, camera.aspect);
          packingWidth = layout.width;
          packingHeight = layout.height;
          atlas.parts.forEach((p, i) => {
            const cell = layout.cells.get(p.id);
            offsets[i] = cell ? new T.Vector3(cell.x, cell.y + 0.85, 0) : centers[i].clone();
          });
          layoutKey = nextLayoutKey;
          if (amount > 0.05 && !s.isolate) fit(s.view, Math.max(0, (amount - 0.3) / 0.7));
        }
        const highlight = highlightRef.current;
        if (s.isolate && s.selected.length) {
          // 单独观察某个器官时，用其所属主系统的颜色统一着色（如肝的血管铸型也统一为暖棕色）。
          const primary = primarySystem(s.selected, partIdMap);
          const color = SYSTEMS.find(x => x.id === primary)?.color ?? '#74ead6';
          focusUniform.value.set(color);
          focusMix.value = 0.84;
        } else {
          focusUniform.value.set('#74ead6');
          focusMix.value = 0.78;
        }
        atlas.parts.forEach((p, i) => {
          const c = centers[i], destination = offsets[i];
          let dx = 0, dy = 0, dz = 0;
          if (amount <= 0.45) {
            const t = amount / 0.45, group = SYSTEMS.findIndex(sys => sys.id === p.system), angle = group / SYSTEMS.length * Math.PI * 2;
            dx = Math.sin(angle) * t * 0.48;
            dy = (c.y - 0.85) * t * 0.28;
            dz = Math.cos(angle) * t * 0.48;
          } else {
            const t = (amount - 0.45) / 0.55, group = SYSTEMS.findIndex(sys => sys.id === p.system), angle = group / SYSTEMS.length * Math.PI * 2;
            dx = T.MathUtils.lerp(Math.sin(angle) * 0.48, destination.x - c.x, t);
            dy = T.MathUtils.lerp((c.y - 0.85) * 0.28, destination.y - c.y, t);
            dz = T.MathUtils.lerp(Math.cos(angle) * 0.48, -c.z, t);
          }
          const selected = selection.has(p.id);
          data.set([dx, dy, dz, (s.isolate ? selected : visible.has(p.system) || selected) ? 1 : 0], i * 4);
          // 探索模式下：未隔离时选中结构叠加薄荷色高亮；隔离时统一为主系统色。
          // 自测模式 highlightSelected=false，保留模型原始配色作为题目。
          selectedData[i * 4] = selected && highlight ? 255 : 0;
          markerPositions.set(data[i * 4 + 3] > 0.5 ? [c.x + dx, c.y + dy, c.z + dz] : [10000, 10000, 10000], i * 3);
          const mesh = pickers[i];
          if (mesh) { mesh.position.set(dx, dy, dz); mesh.updateMatrix(); mesh.updateMatrixWorld(true); }
        });
        partTexture.needsUpdate = true;
        selectionTexture.needsUpdate = true;
        markerGeometry.attributes.position.needsUpdate = true;
        lastState = s;
        lastExtent = amount;
        lastHighlight = highlight;
        dirty = true;
      }
      const visibleKey = s.visible.join(',');
      if (visibleKey !== lastVisibleKey) {
        lastVisibleKey = visibleKey;
        if (!s.isolate) {
          // 切换图层/预设后按当前可见范围重新取景。
          fit(s.view, amount);
          lastView = s.view;
          lastReset = s.reset;
        }
      }
      if (s.view !== lastView || s.reset !== lastReset) {
        fit(s.view, amount);
        lastView = s.view;
        lastReset = s.reset;
      }
      if (moving && !s.isolate) fit(amount > 0.5 ? 'front' : s.view, Math.max(0, (amount - 0.3) / 0.7));
      const isolateKey = s.isolate ? s.selected.join(',') + ':' + s.reset + ':' + s.inspectorOpen + ':' + camera.aspect : '';
      if (isolateKey !== lastIsolate || (s.isolate && moving)) {
        if (s.isolate) {
          const box = new T.Box3();
          atlas.parts.forEach((p, i) => {
            if (s.selected.includes(p.id)) box.union(bounds[i].clone().translate(new T.Vector3(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])));
          });
          if (!box.isEmpty()) {
            const center = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3());
            const w = el.clientWidth, h = el.clientHeight, mobile = w <= 1180, tabletLandscape = mobile && w >= 768 && w > h, landscape = w > h && h <= 600;
            let left = 20, right = w - 20, top = mobile ? 175 : 110, bottom = h - 170;
            if (s.inspectorOpen) {
              if (tabletLandscape) { left = 24; right = w - 488; top = 122; bottom = h - 100; }
              else if (landscape) { right = w - 400; top = 84; bottom = h - 96; }
              else if (mobile) {
                const sheet = document.querySelector('.right-card')?.getBoundingClientRect(), header = document.querySelector('.identity')?.getBoundingClientRect(), modes = document.querySelector('.mode-switch')?.getBoundingClientRect();
                top = Math.max(header?.bottom ?? 96, modes?.bottom ?? 0) + 10;
                bottom = (sheet?.top ?? h * 0.5) - 12;
              } else {
                right = w - 456; left = w > 1100 ? 304 : 24; top = 94; bottom = h - 118;
              }
            }
            const availableWidth = Math.max(150, right - left), availableHeight = Math.max(40, bottom - top);
            camera.setViewOffset(w, h, w / 2 - (left + right) / 2, h / 2 - (top + bottom) / 2, w, h);
            const distance = Math.max(0.07, Math.max(size.y * h / availableHeight, size.x * w / availableWidth / camera.aspect, size.z) / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2))) * 1.35);
            controls.maxDistance = Math.max(40, distance * 2);
            controls.target.copy(center);
            camera.position.copy(center).add(new T.Vector3(0.3, 0.12, 1).normalize().multiplyScalar(distance));
            controls.update();
            dirty = true;
          }
        } else if (lastIsolate) { camera.clearViewOffset(); fit(s.view, amount); }
        lastIsolate = isolateKey;
      }
      controls.enableRotate = amount < 0.8;
      controls.mouseButtons.LEFT = amount < 0.8 ? T.MOUSE.ROTATE : T.MOUSE.PAN;
      controls.touches.ONE = amount < 0.8 ? T.TOUCH.ROTATE : T.TOUCH.PAN;
      ground.visible = false;
      platform.visible = ring.visible = innerRing.visible = amount < 0.5 && !s.isolate;
      markers.visible = amount > 0.75;
      controls.autoRotate = s.rotate && amount < 0.4;
      controls.autoRotateSpeed = 0.7;
      if (ready) {
        const nextAnnotationKey = (annotationsRef.current ?? []).map(a => a.id).join('|') + '::' + s.selected.join(',');
        if (nextAnnotationKey !== lastAnnotationKey) {
          lastAnnotationKey = nextAnnotationKey;
          resolveAnnotations();
          dirty = true;
        }
      }
      controls.update();
      if (controls.autoRotate) dirty = true;
      if (atlas.sex === 'female') {
        // 女性参考模型：只显示“体表”时呈接近不透明的成年女性外形；与内脏/骨骼叠加时自动变为半透明参照层。
        const skinMat = mats.get('integumentary') as T.MeshStandardMaterial | undefined;
        if (skinMat) {
          let hasOtherVisible = false;
          for (let i = 0; i < atlas.parts.length; i++) {
            if (atlas.parts[i].system !== 'integumentary' && data[i * 4 + 3] > 0.5) { hasOtherVisible = true; break; }
          }
          const nextOpacity = hasOtherVisible ? 0.14 : 0.94;
          if (Math.abs(skinMat.opacity - nextOpacity) > 0.005) {
            skinMat.opacity = nextOpacity;
            skinMat.depthWrite = !hasOtherVisible;
            dirty = true;
          }
        }
      }
      if (dirty) {
        renderer.render(scene, camera);
        targets = [];
        if (amount > 0.45) {
          const hasSolid = atlas.parts.some((p, i) => p.system !== 'integumentary' && data[i * 4 + 3] > 0.5);
          atlas.parts.forEach((p, i) => {
            if (data[i * 4 + 3] < 0.5 || (hasSolid && p.system === 'integumentary')) return;
            let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
            for (let corner = 0; corner < 8; corner++) {
              projected.set(p.bounds[(corner & 1) ? 1 : 0][0] + data[i * 4], p.bounds[(corner & 2) ? 1 : 0][1] + data[i * 4 + 1], p.bounds[(corner & 4) ? 1 : 0][2] + data[i * 4 + 2]).project(camera);
              const x = (projected.x + 1) * el.clientWidth / 2, y = (1 - projected.y) * el.clientHeight / 2;
              left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
            }
            projected.copy(centers[i]).add(new T.Vector3(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])).project(camera);
            if (projected.z < -1 || projected.z > 1) return;
            targets.push({ index: i, x: (projected.x + 1) * el.clientWidth / 2, y: (1 - projected.y) * el.clientHeight / 2, left, right, top, bottom });
          });
        }
        dirty = false;
      }
      updateAnnotations();
    };
    animate();

    const contextLost = (e: Event) => { e.preventDefault(); onError('3D 渲染被设备中断，请刷新页面恢复。'); };
    renderer.domElement.addEventListener('webglcontextlost', contextLost);
    return () => {
      disposed = true;
      abort.abort();
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      geometries.forEach(g => g.dispose());
      materials.forEach(m => m.dispose());
      scene.traverse(o => {
        if (o instanceof T.Mesh && !geometries.includes(o.geometry)) {
          o.geometry.dispose();
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach(m => m.dispose());
        }
      });
      env.dispose();
      partTexture.dispose();
      selectionTexture.dispose();
      markerGeometry.dispose();
      markerMaterial.dispose();
      hover.remove();
      annotationLayer.remove();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [atlas]);

  return <div className="scene" ref={host} />;
}
