const dlg = document.getElementById("editor");
const form = document.getElementById("editor-form");

export function openEditor(item, types, { canDelete = false, others = [] } = {}) {
  const f = form.elements;
  f.type.replaceChildren(...types.map((t) => new Option(t.name, t.id)));

  f.title.value = item.title;
  f.type.value = item.type;
  f.importance.value = item.importance;
  f.dueDate.value = item.dueDate ?? "";
  f.url.value = item.url;
  f.note.value = item.note;

  document.getElementById("delete-btn").hidden = !canDelete;

  const box = document.getElementById("related-list");
  box.parentElement.hidden = others.length === 0;
  box.replaceChildren(
    ...[...others]
      .sort((a, b) => b.createdAt - a.createdAt)   // 新的在上
      .map((o) => {
        const label = document.createElement("label");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.value = o.id;
        // 無向關係：任一端記錄了對方就算已關聯
        cb.checked = (item.related ?? []).includes(o.id) || (o.related ?? []).includes(item.id);
        label.append(cb, " " + o.title);   // 用文字節點，標題裡有 < > 也不會壞
        return label;
      })
  );

  dlg.returnValue = "";   // 避免按 Esc 時沿用上一次的 "save"

  return new Promise((resolve) => {
    dlg.addEventListener(
      "close",
      () => {
        if (dlg.returnValue === "delete") return resolve("delete");
        if (dlg.returnValue !== "save") return resolve(null);
        resolve({
          ...item,
          title: f.title.value.trim(),
          type: f.type.value,
          importance: Number(f.importance.value),
          dueDate: f.dueDate.value || null,
          url: f.url.value.trim(),
          note: f.note.value.trim(),
          related: [...box.querySelectorAll("input:checked")].map((c) => c.value),
        });
      },
      { once: true }
    );
    dlg.showModal();
  });
}
