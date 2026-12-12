import { getAllItems, getTypes, replaceAll } from "./db.js";

const SCHEMA_VERSION = 1;

export async function exportData() {
  const data = {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: Date.now(),
    types: await getTypes(),
    items: await getAllItems(),
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `todo-backup-${new Date().toLocaleDateString("sv-SE")}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// 驗證並整理備份檔；有問題就丟出說明原因的 Error
function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("這不是有效的 JSON 檔");
  }
  if (data?.schemaVersion !== SCHEMA_VERSION) throw new Error("不是這個 App 的備份檔，或版本不符");
  if (!Array.isArray(data.types) || !Array.isArray(data.items)) throw new Error("備份檔缺少 types 或 items");
  if (data.types.length === 0) throw new Error("備份檔裡至少要有一個種類");

  const typeIds = new Set();
  const types = data.types.map((t, n) => {
    if (typeof t?.id !== "string" || typeof t?.name !== "string") {
      throw new Error(`第 ${n + 1} 個種類缺少 id 或 name`);
    }
    if (typeIds.has(t.id)) throw new Error(`種類 id 重複：${t.id}`);
    typeIds.add(t.id);
    const clean = {
      id: t.id,
      name: t.name,
      color: /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : "#999999",
    };
    if (Number.isFinite(t.order)) clean.order = t.order;
    return clean;
  });

  // 第一輪：檢查必要欄位
  const itemIds = new Set();
  data.items.forEach((i, n) => {
    const no = `第 ${n + 1} 個項目`;
    if (typeof i?.id !== "string" || typeof i?.title !== "string") throw new Error(`${no}缺少 id 或 title`);
    if (itemIds.has(i.id)) throw new Error(`${no}的 id 重複`);
    itemIds.add(i.id);
    if (!typeIds.has(i.type)) throw new Error(`${no}「${i.title}」的種類不存在`);
    if (!Number.isInteger(i.importance) || i.importance < 1 || i.importance > 5) {
      throw new Error(`${no}「${i.title}」的重要度必須是 1 到 5`);
    }
  });

  // 第二輪：整理成標準格式，缺少的欄位補預設值，並移除指向不存在項目的關聯
  const now = Date.now();
  const items = data.items.map((i) => {
    const done = !!i.done;
    return {
      id: i.id,
      title: i.title,
      type: i.type,
      importance: i.importance,
      x: Number.isFinite(i.x) ? i.x : 0,
      y: Number.isFinite(i.y) ? i.y : 0,
      done,
      doneAt: done && Number.isFinite(i.doneAt) ? i.doneAt : null,
      url: typeof i.url === "string" ? i.url : "",
      note: typeof i.note === "string" ? i.note : "",
      dueDate: /^\d{4}-\d{2}-\d{2}$/.test(i.dueDate) ? i.dueDate : null,
      related: Array.isArray(i.related) ? i.related.filter((r) => r !== i.id && itemIds.has(r)) : [],
      createdAt: Number.isFinite(i.createdAt) ? i.createdAt : now,
      updatedAt: Number.isFinite(i.updatedAt) ? i.updatedAt : now,
    };
  });

  return { types, items };
}

// 回傳 true 表示已匯入，false 表示使用者取消
export async function importFile(file) {
  const { types, items } = parseBackup(await file.text());
  const ok = confirm(`匯入會覆蓋目前所有資料（${types.length} 個種類、${items.length} 個項目）。確定嗎？`);
  if (!ok) return false;
  await replaceAll({ types, items });
  return true;
}
