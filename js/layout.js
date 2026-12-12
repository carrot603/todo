import { SIZES, LAYOUT } from "./config.js";

// 回傳 { positions: Map(id → {x, y}), labels: [...] }，只計算座標，不寫回資料庫
export function layoutByType(items, types) {
  const positions = new Map();
  const labels = [];
  const laneW = SIZES[5].w;

  types.forEach((t, i) => {
    const laneX = LAYOUT.left + i * (laneW + LAYOUT.laneGap);
    labels.push({ text: t.name, x: laneX, y: LAYOUT.top, width: laneW, color: t.color });

    const lane = items
      .filter((it) => it.type === t.id)
      .sort((a, b) => b.importance - a.importance || a.createdAt - b.createdAt);

    let y = LAYOUT.top + LAYOUT.titleHeight;
    for (const it of lane) {
      const { w, h } = SIZES[it.importance] ?? SIZES[3];
      positions.set(it.id, { x: laneX + (laneW - w) / 2, y });   // 在欄內置中
      y += h + LAYOUT.rowGap;
    }
  });

  return { positions, labels };
}

function groupBy(list, keyFn) {
  const map = new Map();
  for (const it of list) {
    const k = keyFn(it);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(it);
  }
  return map;
}

// "sv-SE" 的日期格式剛好是 YYYY-MM-DD，而且用本地時區
const dayOf = (ms) => new Date(ms).toLocaleDateString("sv-SE");

export function layoutByTimeline(items) {
  const positions = new Map();
  const colW = SIZES[5].w;
  const byImportance = (a, b) => b.importance - a.importance || a.createdAt - b.createdAt;

  // 排序用的日期：有到期日就用到期日，沒有就用建立日期，全部一起排
  const groups = groupBy(items, (it) => it.dueDate || dayOf(it.createdAt));
  [...groups.keys()].sort().forEach((day, col) => {
    const x = LAYOUT.left + col * (colW + LAYOUT.laneGap);
    let y = LAYOUT.top;
    for (const it of groups.get(day).sort(byImportance)) {
      const { w, h } = SIZES[it.importance] ?? SIZES[3];
      positions.set(it.id, { x: x + (colW - w) / 2, y });
      y += h + LAYOUT.rowGap;
    }
  });

  return { positions, labels: [], dividers: [] };
}

const GAP = 16;          // 移動後方塊之間至少留的空隙
const STEP = 20;         // 搜尋空位的步距（px）
const MAX_RADIUS = 3000; // 最遠找到多遠

const rectOf = (it, x = it.x, y = it.y) => {
  const { w, h } = SIZES[it.importance] ?? SIZES[3];
  return { x, y, w, h };
};

const collides = (a, b, gap) =>
  a.x < b.x + b.w + gap && b.x < a.x + a.w + gap &&
  a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

// 由近到遠，依序列出以原點為中心、半徑 r 的正方形外框上的點
function* ring(r) {
  for (let d = -r; d <= r; d += STEP) {
    yield [d, -r];
    yield [d, r];
  }
  for (let d = -r + STEP; d <= r - STEP; d += STEP) {
    yield [-r, d];
    yield [r, d];
  }
}

function findSpot(it, taken, maxBottom) {
  const { w, h } = SIZES[it.importance] ?? SIZES[3];
  for (let r = STEP; r <= MAX_RADIUS; r += STEP) {
    let best = null;
    for (const [dx, dy] of ring(r)) {
      const x = it.x + dx;
      const y = it.y + dy;
      if (x < 0 || y < 0 || y + h > maxBottom) continue;
      if (taken.some((p) => collides({ x, y, w, h }, p, GAP))) continue;
      const dist = dx * dx + dy * dy;
      if (!best || dist < best.dist) best = { x, y, dist };
    }
    if (best) return { x: best.x, y: best.y };
  }
  return { x: it.x, y: it.y };   // 找不到空位就不動
}

// 回傳 Map(id → {x, y})，只包含需要移動的方塊
export function resolveOverlaps(items, maxBottom) {
  const order = [...items].sort(
    (a, b) => b.importance - a.importance || a.createdAt - b.createdAt
  );

  // 第一輪：決定誰留下、誰要移動
  const taken = [];
  const movers = [];
  for (const it of order) {
    const r = rectOf(it);
    if (taken.some((p) => collides(r, p, 0))) movers.push(it);
    else taken.push(r);
  }

  // 第二輪：替要移動的方塊找最近的空位（也要避開已經移好的）
  const moved = new Map();
  for (const it of movers) {
    const spot = findSpot(it, taken, maxBottom);
    taken.push(rectOf(it, spot.x, spot.y));
    moved.set(it.id, spot);
  }
  return moved;
}
