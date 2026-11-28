/** Анимация «полёта» миниатюры товара в корзину внутри экрана киоска (учитывает масштаб/3D-проекцию). */
export function flyToCart(fromEl: HTMLElement | null) {
  if (!fromEl) return;
  const root = fromEl.closest<HTMLElement>("[data-kiosk-root]");
  const target = root?.querySelector<HTMLElement>("[data-cart-target]");
  if (!root || !target) return;

  const rr = root.getBoundingClientRect();
  const k = root.offsetWidth / rr.width; // экранные px → локальные px
  const a = fromEl.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  const local = (r: DOMRect) => ({ x: (r.left - rr.left) * k, y: (r.top - rr.top) * k, w: r.width * k, h: r.height * k });
  const A = local(a);
  const B = local(b);

  const img = fromEl.querySelector("img");
  const ghost = document.createElement("div");
  ghost.style.cssText = `position:absolute;left:${A.x}px;top:${A.y}px;width:${A.w}px;height:${A.h}px;z-index:9000;pointer-events:none;border-radius:28px;overflow:hidden;box-shadow:0 20px 40px rgba(43,29,22,.35);background:#efe5d6 center/cover no-repeat;${
    img?.src ? `background-image:url("${img.src}")` : ""
  }`;
  root.appendChild(ghost);

  const dx = B.x + B.w / 2 - (A.x + A.w / 2);
  const dy = B.y + B.h / 2 - (A.y + A.h / 2);
  const s = Math.max(0.12, Math.min(B.w, B.h) / Math.max(A.w, A.h));
  const anim = ghost.animate(
    [
      { transform: "translate(0,0) scale(1)", opacity: 1, borderRadius: "28px" },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.25 - 120}px) scale(${0.55})`, opacity: 1, borderRadius: "50%", offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0.2, borderRadius: "50%" },
    ],
    { duration: 720, easing: "cubic-bezier(.5,0,.2,1)" },
  );
  anim.onfinish = () => {
    ghost.remove();
    target.animate([{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }], {
      duration: 380,
      easing: "cubic-bezier(.3,.7,.4,1.4)",
    });
  };
}
