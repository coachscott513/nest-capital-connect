import { describe, expect, it } from 'vitest';
import { canRunScrollStages, stageIndex, stageProgress } from './scrollStages';

describe('scroll stages', () => {
  // A 3,000px section with a 1,000px scene pinned 48px below the top: 2,000px of travel.
  const at = (top: number) => stageProgress(top, 3000, 1000, 48);

  it('starts at the first topic until the scene pins and ends on the last once it has passed', () => {
    expect(at(900)).toBe(0);
    expect(at(48)).toBe(0);
    expect(at(-952)).toBeCloseTo(0.5);
    expect(at(-1952)).toBe(1);
    expect(at(-5000)).toBe(1);
  });

  it('shows one topic at a time, in order, and the same topics in reverse', () => {
    const tops = [48, -351, -352, -752, -1152, -1551, -1552, -1952];
    const forward = tops.map(t => stageIndex(at(t), 5));
    expect(forward).toEqual([0, 0, 1, 2, 3, 3, 4, 4]);
    expect([...tops].reverse().map(t => stageIndex(at(t), 5))).toEqual([...forward].reverse());
  });

  it('never leaves the list of topics', () => {
    expect(stageIndex(-1, 5)).toBe(0);
    expect(stageIndex(1, 5)).toBe(4);
    expect(stageIndex(7, 5)).toBe(4);
    expect(stageIndex(Number.NaN, 5)).toBe(0);
    expect(stageIndex(0.5, 0)).toBe(0);
  });

  it('stays on the first topic when the section has no travel', () => {
    expect(stageProgress(-400, 800, 800, 48)).toBe(0);
    expect(stageProgress(-400, 600, 800, 48)).toBe(0);
  });

  it('falls back to static text for reduced motion, short screens and build-time rendering', () => {
    expect(canRunScrollStages({ reducedMotion: false, viewportHeight: 844 })).toBe(true);
    expect(canRunScrollStages({ reducedMotion: true, viewportHeight: 844 })).toBe(false);
    expect(canRunScrollStages({ reducedMotion: false, viewportHeight: 559 })).toBe(false);
    expect(canRunScrollStages({ reducedMotion: false, viewportHeight: 560 })).toBe(true);
    expect(canRunScrollStages({ reducedMotion: false, viewportHeight: 844, automated: true })).toBe(false);
  });
});
