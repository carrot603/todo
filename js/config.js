const BASE_WIDTH = { 1: 120, 2: 150, 3: 190, 4: 240, 5: 300 };
const RATIO = 0.4;
const MIN_HEIGHT = 56;

export const SIZES = Object.fromEntries(
  Object.entries(BASE_WIDTH).map(([level, w]) => [
    Number(level),
    { w, h: Math.max(MIN_HEIGHT, Math.round(w * RATIO)) },
  ])
);

export const CANVAS_MIN_WIDTH = 3000;
export const CANVAS_PADDING = 500;

export const LAYOUT = { left: 40, top: 40, titleHeight: 40, laneGap: 40, rowGap: 16 };
