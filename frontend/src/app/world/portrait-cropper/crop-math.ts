/** the portrait's arch, width to height (see entity-portrait.css) */
export const ARCH = 17 / 22;
export const MAX_ZOOM = 4;

export interface View {
  /** 1 = the picture just covers the frame */
  zoom: number;
  /** where the picture's top left corner is, in frame pixels (zero or less) */
  x: number;
  y: number;
}

/** how many frame pixels one picture pixel takes at this zoom */
export function scaleOf(zoom: number, img: { w: number; h: number }, frame: { w: number; h: number }): number {
  return Math.max(frame.w / img.w, frame.h / img.h) * zoom;
}

/** keeps the picture over the whole frame: no empty strip may show at any side */
export function clampView(v: View, img: { w: number; h: number }, frame: { w: number; h: number }): View {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, v.zoom));
  const s = scaleOf(zoom, img, frame);
  const x = Math.min(0, Math.max(frame.w - img.w * s, v.x));
  const y = Math.min(0, Math.max(frame.h - img.h * s, v.y));
  return { zoom, x, y };
}

/** zooms keeping the point (px, py) of the frame over the same spot of the picture */
export function zoomAt(v: View, zoom: number, px: number, py: number, img: { w: number; h: number }, frame: { w: number; h: number }): View {
  const before = scaleOf(v.zoom, img, frame);
  const next = clampView({ ...v, zoom }, img, frame);
  const after = scaleOf(next.zoom, img, frame);
  const k = after / before;
  return clampView({ zoom: next.zoom, x: px - (px - v.x) * k, y: py - (py - v.y) * k }, img, frame);
}

/** the part of the picture, in its own pixels, that the frame shows */
export function sourceRect(v: View, img: { w: number; h: number }, frame: { w: number; h: number }) {
  const s = scaleOf(v.zoom, img, frame);
  return { sx: -v.x / s, sy: -v.y / s, sw: frame.w / s, sh: frame.h / s };
}
