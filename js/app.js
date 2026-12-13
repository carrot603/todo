import { getTypes, getAllItems, putItem, removeItem, saveItemWithLinks, newItem } from "./db.js";
import { enableDrag } from "./drag.js";
import { render } from "./render.js";
import { openEditor } from "./editor.js";
import { layoutByType, layoutByTimeline, resolveOverlaps } from "./layout.js";
import { openSettings } from "./settings.js";

let types = await getTypes();
let items = [];
let mode = "free";

function draw() {
  const LAYOUTS = { type: layoutByType, timeline: layoutByTimeline };
  const view = LAYOUTS[mode]?.(items, types) ?? {};
  render(items, types, view);
  document.body.classList.toggle("auto-layout", mode !== "free");
  document.getElementById("tidy-btn").hidden = mode !== "free";
  document.querySelectorAll("#mode-bar button").forEach((b) =>
    b.classList.toggle("active", b.dataset.mode === mode)
  );
}

async function refresh() {
  items = await getAllItems();
  draw();
}
await refresh();

document.getElementById("add-btn").addEventListener("click", async () => {
  const draft = newItem({ x: Math.round(document.getElementById("scroller").scrollLeft + 40), y: 40 });
  const result = await openEditor(draft, types, { others: items });
  if (result && result !== "delete") {
    await saveItemWithLinks(result);
    await refresh();
  }
});

async function editItem(id) {
  const item = items.find((i) => i.id === id);
    const result = await openEditor(item, types, {
    canDelete: true,
    others: items.filter((i) => i.id !== item.id),
  });
  if (result === "delete") {
    if (confirm(`刪除「${item.title}」？`)) {
      await removeItem(item.id);
      await refresh();
    }
  } else if (result) {
    await saveItemWithLinks(result);
    await refresh();
  }
}

async function moveItem(id, x, y) {
  const item = items.find((i) => i.id === id);
  await putItem({ ...item, x: Math.round(x), y: Math.round(y) });
  await refresh();
}

enableDrag(document.getElementById("board"), {
  onTap: editItem,
  onMove: moveItem,
  canDrag: () => mode === "free",
});

async function toggleDone(id) {
  const item = items.find((i) => i.id === id);
  const done = !item.done;
  await putItem({ ...item, done, doneAt: done ? Date.now() : null });
  await refresh();
}

document.getElementById("board").addEventListener("click", (e) => {
  const btn = e.target.closest(".check");
  if (btn) toggleDone(btn.closest(".card").dataset.id);
});

document.getElementById("mode-bar").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn?.dataset.mode) return;
  mode = btn.dataset.mode;
  document.getElementById("scroller").scrollTo(0, 0);
  draw();
});

document.getElementById("settings-btn").addEventListener("click", () =>
  openSettings(async () => {
    types = await getTypes();
    await refresh();
  })
);

async function tidyOverlaps() {
  const moved = resolveOverlaps(items, document.getElementById("board").clientHeight);
  if (moved.size === 0) {
    alert("沒有重疊的方塊");
    return;
  }
  for (const [id, pos] of moved) {
    const item = items.find((i) => i.id === id);
    await putItem({ ...item, x: pos.x, y: pos.y });
  }
  await refresh();
}

document.getElementById("tidy-btn").addEventListener("click", tidyOverlaps);
