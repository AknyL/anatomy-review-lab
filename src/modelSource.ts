/**
 * 模型文件地址解析：
 * - 本地服务、自建服务器、其他静态托管：跟随 Vite BASE_URL 从本站 models/ 相对加载；
 * - 可选的 VITE_MODEL_BASE：构建时指定独立 CDN 目录（末尾带 /）；
 * - 官方 GitHub Pages 站点：页面与脚本来自 GitHub Pages，较大的模型分块改由 jsDelivr 读取同一公开仓库的 models/，避免 GitHub Pages 对约 70 MB 静态二进制的低速传输。
 */
const OFFICIAL_PAGES_HOST = 'aknyl.github.io';
const OFFICIAL_PAGES_PATH = '/anatomy-review-lab/';
// gh-pages 分支是 GitHub Pages 发布产物；main 分支保存可读源码与 public/models 原始资源。
const OFFICIAL_CDN_BASE = 'https://cdn.jsdelivr.net/gh/AknyL/anatomy-review-lab@gh-pages/models/';

export function modelUrl(path: string): string {
  const clean = path.replace(/^\/+/, '').replace(/^models\//, '');
  const configured = import.meta.env.VITE_MODEL_BASE as string | undefined;
  if (configured) return `${configured.replace(/\/+$/, '')}/${clean}`;
  if (typeof location !== 'undefined' && location.hostname === OFFICIAL_PAGES_HOST && location.pathname.startsWith(OFFICIAL_PAGES_PATH)) return `${OFFICIAL_CDN_BASE}${clean}`;
  return `${import.meta.env.BASE_URL}models/${clean}`;
}
