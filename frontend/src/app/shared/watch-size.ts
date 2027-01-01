import { Signal, effect, signal } from '@angular/core';

/**
 * The size of an element on screen, kept current while the window changes. Its transform is left
 * out, so a map brought closer in the viewer still reports its size as first opened.
 */
export function watchSize(target: () => HTMLElement | undefined): Signal<{ w: number; h: number }> {
  const size = signal({ w: 0, h: 0 });
  effect((onCleanup) => {
    const el = target();
    // tests run without a layout engine
    if (!el || typeof ResizeObserver === 'undefined') {
      return;
    }
    const watcher = new ResizeObserver(([e]) => size.set({ w: e.contentRect.width, h: e.contentRect.height }));
    watcher.observe(el);
    onCleanup(() => watcher.disconnect());
  });
  return size.asReadonly();
}
