"use client";
/** Guided Auto-Demo: анимированный «палец» сам проходит весь сценарий заказа. */
import { useKioskStore } from "@/store/useKioskStore";
import { useSceneStore } from "@/store/useSceneStore";
import { categories } from "@/lib/catalog";

let token = 0;
/** Индекс категории в рейле по английскому названию (порядок категорий берётся с сайта). */
const catIndex = (re: RegExp) => Math.max(0, categories.findIndex((c) => re.test(c.name.en.trim())));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

class Aborted extends Error {}

function cursorEl() {
  let el = document.getElementById("demo-cursor");
  if (!el) {
    el = document.createElement("div");
    el.id = "demo-cursor";
    el.innerHTML = `<svg width="54" height="54" viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="rgba(224,194,140,.35)" stroke="#e0c28c" stroke-width="2"/><circle cx="24" cy="24" r="7" fill="#fff"/></svg>`;
    el.style.cssText =
      "position:fixed;left:0;top:0;z-index:99999;pointer-events:none;transform:translate(-50%,-50%);transition:left .7s cubic-bezier(.4,0,.2,1),top .7s cubic-bezier(.4,0,.2,1),transform .15s;filter:drop-shadow(0 6px 14px rgba(0,0,0,.45));";
    document.body.appendChild(el);
  }
  el.style.display = "block";
  return el;
}

function hideCursor() {
  const el = document.getElementById("demo-cursor");
  if (el) el.style.display = "none";
}

async function find(selector: string, my: number, timeout = 6000): Promise<HTMLElement> {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (my !== token) throw new Aborted();
    const root = document.querySelector("[data-kiosk-root]");
    const el = root?.querySelector<HTMLElement>(selector);
    if (el && !(el as HTMLButtonElement).disabled) return el;
    await sleep(120);
  }
  throw new Error(`demo: ${selector} not found`);
}

async function tap(selector: string, my: number, pause = 650) {
  const el = await find(selector, my);
  // Прокручиваем только внутренние контейнеры киоска (не страницу — иначе собьётся scroll-сцена)
  let moved = false;
  for (let sc = el.parentElement?.closest<HTMLElement>(".kiosk-scroll"); sc; sc = sc.parentElement?.closest<HTMLElement>(".kiosk-scroll")) {
    const sr = sc.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    const k = sc.offsetWidth / sr.width;
    if (er.top < sr.top || er.bottom > sr.bottom) {
      sc.scrollTo({ top: sc.scrollTop + (er.top - sr.top) * k - sc.clientHeight / 3, behavior: "smooth" });
      moved = true;
    }
    if (er.left < sr.left || er.right > sr.right) {
      sc.scrollTo({ left: sc.scrollLeft + (er.left - sr.left) * k - 20, behavior: "smooth" });
      moved = true;
    }
  }
  await sleep(moved ? 600 : 150);
  const r = el.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const c = cursorEl();
  c.style.left = `${x}px`;
  c.style.top = `${y}px`;
  await sleep(760);
  if (my !== token) throw new Aborted();
  c.style.transform = "translate(-50%,-50%) scale(.75)";
  el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: x, clientY: y }));
  el.click();
  await sleep(150);
  c.style.transform = "translate(-50%,-50%) scale(1)";
  await sleep(pause);
}

async function waitFor(cond: () => boolean, my: number, timeout = 10000) {
  const t0 = Date.now();
  while (!cond()) {
    if (my !== token) throw new Aborted();
    if (Date.now() - t0 > timeout) return;
    await sleep(150);
  }
}

export async function runDemo() {
  const my = ++token;
  const scene = useSceneStore.getState();
  scene.setDemoRunning(true);
  const k = useKioskStore.getState;
  try {
    k().reset();
    await sleep(900);
    await tap(`[data-demo="lang-${k().lang}"]`, my, 500);
    await tap('[data-demo="dine-in"]', my, 900);
    // кофе с модификаторами
    await tap(`[data-demo="cat-${catIndex(/^coffee$/i)}"]`, my, 900);
    await tap('[data-demo="product-0"]', my, 1200);
    await tap('[data-demo="mod-size-m"]', my, 600);
    await tap('[data-demo="mod-milk-oat"]', my, 600);
    await tap('[data-demo="mod-syrup-caramel"]', my, 700);
    await tap('[data-demo="modal-add"]', my, 1000);
    // выпечка в один тап
    await tap(`[data-demo="cat-${catIndex(/macaroon/i)}"]`, my, 900);
    await tap('[data-demo="add-0"]', my, 900);
    await tap('[data-demo="add-1"]', my, 900);
    await tap('[data-demo="open-cart"]', my, 1200);
    await tap('[data-demo="upsell-0"]', my, 1000);
    await tap('[data-demo="to-loyalty"]', my, 900);
    await tap('[data-demo="scan-qr"]', my, 300);
    // Если касание потерялось (например, при смене режима 3D/экран) — досинхронизируем состояние
    if (k().loyalty !== "scanning" && k().loyalty !== "member") k().startScan();
    await waitFor(() => k().loyalty === "member", my);
    if (k().loyalty !== "member") k().loginMember();
    await sleep(1800);
    await tap('[data-demo="to-payment"]', my, 900);
    await tap('[data-demo="pay-card"]', my, 1600);
    if (k().payStatus === "idle") k().choosePay("card");
    await tap('[data-demo="tap-card"]', my, 300);
    if (k().payStatus === "waiting") k().payProcessing();
    await waitFor(() => k().step === "receipt", my);
    await sleep(6500);
    await tap('[data-demo="new-order"]', my, 400);
  } catch (e) {
    if (!(e instanceof Aborted)) console.warn(e);
  } finally {
    if (my === token) {
      hideCursor();
      useSceneStore.getState().setDemoRunning(false);
    }
  }
}

export function stopDemo() {
  token++;
  hideCursor();
  useSceneStore.getState().setDemoRunning(false);
}
