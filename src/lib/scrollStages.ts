/** Pure rules for a sticky scene whose topics change with ordinary page scrolling. */
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Shortest viewport that still fits one topic, its line and the action inside the pinned scene. */
export const MIN_STAGE_VIEWPORT = 560;

/**
 * How far the visitor has scrolled through the section, 0 to 1.
 * `top` is the section's distance from the viewport top; `pinOffset` is where the scene pins (below the site bar).
 */
export function stageProgress(top: number, sectionHeight: number, sceneHeight: number, pinOffset = 0): number {
  const span = sectionHeight - sceneHeight;
  if (!(span > 0) || !Number.isFinite(top)) return 0;
  return clamp01((pinOffset - top) / span);
}

/** The one topic shown for a given progress; the first before the section pins and the last once it has passed. */
export function stageIndex(progress: number, count: number): number {
  if (!(count > 0) || !Number.isFinite(progress)) return 0;
  return Math.min(count - 1, Math.max(0, Math.floor(clamp01(progress) * count)));
}

/** The sequence runs only where it helps; everyone else gets every topic as plain, static text. */
export function canRunScrollStages(env: { reducedMotion: boolean; viewportHeight: number; automated?: boolean }): boolean {
  return !env.reducedMotion && !env.automated && env.viewportHeight >= MIN_STAGE_VIEWPORT;
}
