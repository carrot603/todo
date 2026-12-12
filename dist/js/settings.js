import { getTypes, putType, deleteType } from "./db.js";
import { exportData, importFile } from "./backup.js";

const dlg = document.getElementById("settings");
const list = document.getElementById("type-list");
const PALETTE = ["#e76f51", "#2a9d8f", "#9b5de5", "#e9c46a", "#4cc9f0", "#ef8fa4"];
let notify = async () => {};   // 每次變更後通知 app.js 重新載入並重畫

async function renderList() {
  const types = await getTypes();
  list.replaceChildren(
    ...types.map((t) => {
      const row = document.createElement("div");
      row.className = "type-row";
      row.dataset.id = t.id;

      const color = document.createElement("input");
      color.type = "color";
      color.value = t.color;
      color.dataset.field = "color";

      const name = document.createElement("input");
      name.type = "text";
      name.value = t.name;
      name.maxLength = 20;
      name.dataset.field = "name";

      const del = document.createElement("button");
      del.type = "button";
      del.textContent = "刪除";
      del.dataset.action = "delete";

      row.append(color, name, del);
      return row;
    })
  );
}

// 改名或改色：離開欄位（change）時儲存
list.addEventListener("change", async (e) => {
  const row = e.target.closest(".type-row");
  const field = e.target.dataset.field;
  if (!row || !field) return;
  const t = (await getTypes()).find((x) => x.id === row.dataset.id);
  const value = e.target.value.trim();
  if (field === "name" && !value) {
    e.target.value = t.name;   // 名稱不能空白，改回原本的
    return;
  }
  await putType({ ...t, [field]: value });
  await notify();
});

// 刪除：仍有項目使用、或只剩一個時，deleteType 會丟錯，這裡顯示訊息
list.addEventListener("click", async (e) => {
  if (e.target.dataset.action !== "delete") return;
  const row = e.target.closest(".type-row");
  try {
    await deleteType(row.dataset.id);
  } catch (err) {
    alert(err.message);
    return;
  }
  await renderList();
  await notify();
});

document.getElementById("add-type").addEventListener("click", async () => {
  const count = (await getTypes()).length;
  await putType({
    id: crypto.randomUUID(),
    name: "新種類",
    color: PALETTE[count % PALETTE.length],
    order: Date.now(),   // 永遠排在最後
  });
  await renderList();
  await notify();
});

document.getElementById("export-btn").addEventListener("click", () => exportData());

const fileInput = document.getElementById("import-file");
document.getElementById("import-btn").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  fileInput.value = "";   // 清掉選擇，同一個檔案才能再選一次
  if (!file) return;
  try {
    if (await importFile(file)) {
      await renderList();
      await notify();
      alert("匯入完成");
    }
  } catch (err) {
    alert("匯入失敗：" + err.message);
  }
});

export async function openSettings(onChange) {
  notify = onChange;
  await renderList();
  dlg.showModal();
}
