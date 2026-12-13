import { SIZES, CANVAS_MIN_WIDTH, CANVAS_PADDING } from "./config.js";

const SVG_NS = "http://www.w3.org/2000/svg";

// view.positions：Map(id → {x, y})，沒給就用項目自己存的 x,y
// view.labels：[{ text, x, y, width, color }]，排列模式用來畫欄標題
export function render(items, types, view = {}) {
  const { positions = null, labels = [], dividers = [] } = view;
  const today = new Date().toLocaleDateString("sv-SE");   // 本地時區的 YYYY-MM-DD
  const board = document.getElementById("board");
  const colorOf = new Map(types.map((t) => [t.id, t.color]));
  board.replaceChildren();
  let maxRight = 0;
  let maxBottom = 0;
  const centers = new Map();   // id → 方塊中心座標，畫虛線用

  for (const item of items) {
    const { w, h } = SIZES[item.importance] ?? SIZES[3];
    const pos = positions?.get(item.id);
    const x = pos?.x ?? item.x;
    const y = pos?.y ?? item.y;

    const el = document.createElement("div");
    const overdue = !item.done && item.dueDate && item.dueDate < today;
    el.className = "card" + (item.done ? " done" : "") + (overdue ? " overdue" : "");
    el.dataset.id = item.id;
    el.style.left = x + "px";
    el.style.top = y + "px";
    el.style.width = w + "px";
    el.style.height = h + "px";
    el.style.background = colorOf.get(item.type) ?? "#999";
    el.textContent = item.title;

    if (item.dueDate) {
      const d = document.createElement("small");
      d.className = "due";
      d.textContent = item.dueDate;
      el.append(d);
    }

    const check = document.createElement("button");
    check.type = "button";
    check.className = "check";
    check.textContent = item.done ? "✓" : "";
    check.setAttribute("aria-label", item.done ? "標為未完成" : "標為完成");
    check.addEventListener("pointerdown", (e) => e.stopPropagation());  // 不讓拖曳/點擊邏輯接到
    el.append(check);

    board.append(el);
    maxRight = Math.max(maxRight, x + w);
    maxBottom = Math.max(maxBottom, y + h);
    centers.set(item.id, { x: x + w / 2, y: y + h / 2 });
  }

  for (const l of labels) {
    const el = document.createElement("div");
    el.className = "lane-title";
    el.textContent = l.text;
    el.style.left = l.x + "px";
    el.style.top = l.y + "px";
    el.style.width = l.width + "px";
    el.style.borderBottomColor = l.color;
    board.append(el);
    maxRight = Math.max(maxRight, l.x + l.width);
  }

  for (const d of dividers) {
    const el = document.createElement("div");
    el.className = "divider";
    el.style.left = d.x + "px";
    board.append(el);
  }

  // 關聯虛線：兩端都存在才畫，一對只畫一條；prepend 讓它排在所有方塊後面
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.id = "links";
  const drawn = new Set();
  for (const item of items) {
    for (const otherId of item.related ?? []) {
      const a = centers.get(item.id);
      const b = centers.get(otherId);
      if (!a || !b) continue;
      const key = item.id < otherId ? `${item.id}|${otherId}` : `${otherId}|${item.id}`;
      if (drawn.has(key)) continue;
      drawn.add(key);
      const line = document.createElementNS(SVG_NS, "line");
      line.setAttribute("x1", a.x);
      line.setAttribute("y1", a.y);
      line.setAttribute("x2", b.x);
      line.setAttribute("y2", b.y);
      svg.append(line);
    }
  }
  board.prepend(svg);


  board.style.width = Math.max(CANVAS_MIN_WIDTH, maxRight + CANVAS_PADDING) + "px";

  // 內容比螢幕高時才允許上下捲動
  const scroller = document.getElementById("scroller");
  const contentH = maxBottom + 100;
  const tall = contentH > scroller.clientHeight;
  board.style.height = tall ? contentH + "px" : "";
  scroller.style.overflowY = tall ? "auto" : "hidden";
