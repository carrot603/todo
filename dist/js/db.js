const DB_NAME = "whiteboard";
const DB_VERSION = 1;

export const DEFAULT_TYPES = [
  { id: "todo", name: "待辦", color: "#f4a261" },
  { id: "read", name: "閱讀", color: "#4d8fd1" },
];

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      d.createObjectStore("items", { keyPath: "id" });
      d.createObjectStore("types", { keyPath: "id" });
      d.createObjectStore("meta", { keyPath: "key" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let dbPromise;
const db = () => (dbPromise ??= openDB());

async function run(storeName, mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(storeName, mode);
    const req = fn(tx.objectStore(storeName));
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// ---- Items ----
export function newItem(fields = {}) {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    title: "", type: "todo", importance: 3,
    x: 0, y: 0,
    done: false, doneAt: null,
    url: "", note: "",
    dueDate: null, related: [], 
    createdAt: now, updatedAt: now,
    ...fields,
  };
}
export const getAllItems = () => run("items", "readonly", (s) => s.getAll());
export const putItem = (item) =>
  run("items", "readwrite", (s) => s.put({ ...item, updatedAt: Date.now() }));
export const deleteItem = (id) => run("items", "readwrite", (s) => s.delete(id));

// ---- Types ----
export const putType = (t) => run("types", "readwrite", (s) => s.put(t));

const DEFAULT_ORDER = { todo: 0, read: 1 };                       // 舊資料沒有 order 時用
const orderOf = (t) => t.order ?? DEFAULT_ORDER[t.id] ?? 1e15;

export async function getTypes() {
  let types = await run("types", "readonly", (s) => s.getAll());
  if (types.length === 0) {
    await Promise.all(DEFAULT_TYPES.map(putType));
    types = [...DEFAULT_TYPES];
  }
  return types.sort((a, b) => orderOf(a) - orderOf(b));
}

export async function deleteType(id) {
  const items = await getAllItems();
  if (items.some((i) => i.type === id)) throw new Error("仍有項目使用這個種類");
  const types = await getTypes();
  if (types.length <= 1) throw new Error("至少要保留一個種類");
  return run("types", "readwrite", (s) => s.delete(id));
}

export async function removeItem(id) {
  const items = await getAllItems();
  for (const it of items) {
    if (it.related?.includes(id)) {
      await putItem({ ...it, related: it.related.filter((r) => r !== id) });
    }
  }
  return deleteItem(id);
}
// 儲存項目，並讓對方的 related 與它保持一致（雙向）
export async function saveItemWithLinks(item) {
  const all = await getAllItems();
  const want = new Set(item.related ?? []);
  for (const o of all) {
    if (o.id === item.id) continue;
    const mine = o.related ?? [];
    const has = mine.includes(item.id);
    if (want.has(o.id) && !has) {
      await putItem({ ...o, related: [...mine, item.id] });
    } else if (!want.has(o.id) && has) {
      await putItem({ ...o, related: mine.filter((r) => r !== item.id) });
    }
  }
  return putItem(item);
}

export async function replaceAll({ types, items }) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(["items", "types"], "readwrite");
    const itemStore = tx.objectStore("items");
    const typeStore = tx.objectStore("types");
    itemStore.clear();
    typeStore.clear();
    types.forEach((t) => typeStore.put(t));
    items.forEach((i) => itemStore.put(i));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
