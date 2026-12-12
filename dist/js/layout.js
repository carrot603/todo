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

const NEUTRAL = "#999";
const OVERDUE = "#c0392b";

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
  const labels = [];
  const dividers = [];
  const colW = SIZES[5].w;
  const today = dayOf(Date.now());
  const byImportance = (a, b) => b.importance - a.importance || a.createdAt - b.createdAt;
  let col = 0;

  const placeColumn = (group, text, color) => {
    const x = LAYOUT.left + col * (colW + LAYOUT.laneGap);
    labels.push({ text, x, y: LAYOUT.top, width: colW, color });
    let y = LAYOUT.top + LAYOUT.titleHeight;
    for (const it of group.sort(byImportance)) {
      const { w, h } = SIZES[it.importance] ?? SIZES[3];
      positions.set(it.id, { x: x + (colW - w) / 2, y });
      y += h + LAYOUT.rowGap;
    }
    col++;
  };

  const dated = items.filter((it) => it.dueDate);
  const undated = items.filter((it) => !it.dueDate);

  // 有到期日：同一天一欄，由近到遠
  const byDue = groupBy(dated, (it) => it.dueDate);
  for (const day of [...byDue.keys()].sort()) {
    const group = byDue.get(day);
    const overdue = day < today && group.some((it) => !it.done);
    placeColumn(group, day, overdue ? OVERDUE : NEUTRAL);
  }

  // 兩區都有項目才畫分隔線
  if (dated.length && undated.length) {
    dividers.push({ x: LAYOUT.left + col * (colW + LAYOUT.laneGap) - LAYOUT.laneGap / 2 });
  }

  // 無期限：依建立日期，同一天一欄，舊到新
  const byCreated = groupBy(undated, (it) => dayOf(it.createdAt));
  for (const day of [...byCreated.keys()].sort()) {
    placeColumn(byCreated.get(day), "建立 " + day, NEUTRAL);
  }

  return { positions, labels, dividers };
}
