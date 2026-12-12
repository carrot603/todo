const THRESHOLD = 6;   // 移動超過這個距離（px）才算拖曳

export function enableDrag(board, { onTap, onMove, canDrag = () => true }) {
  let drag = null;

  board.addEventListener("pointerdown", (e) => {
    const card = e.target.closest(".card");
    if (!card || e.button > 0 || e.target.closest(".check")) return;
    drag = {
      card,
      id: card.dataset.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: parseFloat(card.style.left),
      origY: parseFloat(card.style.top),
      moved: false,
    };
    card.setPointerCapture(e.pointerId);
  });

  board.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < THRESHOLD) return;
    if (!canDrag()) { drag.far = true; return; }   // 排列模式：不移動，也不當成點擊
    drag.moved = true;
    drag.card.classList.add("dragging");
    const maxY = board.clientHeight - drag.card.offsetHeight;
    drag.card.style.left = Math.max(0, drag.origX + dx) + "px";
    drag.card.style.top = Math.min(Math.max(0, drag.origY + dy), maxY) + "px";
  });

  board.addEventListener("pointerup", () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    d.card.classList.remove("dragging");
    if (d.moved) {
      onMove(d.id, parseFloat(d.card.style.left), parseFloat(d.card.style.top));
    } else if (!d.far) {
      onTap(d.id);
    }
  });

  board.addEventListener("pointercancel", () => {
    if (!drag) return;
    drag.card.style.left = drag.origX + "px";   // 被系統打斷就放回原位
    drag.card.style.top = drag.origY + "px";
    drag.card.classList.remove("dragging");
    drag = null;
  });
}
