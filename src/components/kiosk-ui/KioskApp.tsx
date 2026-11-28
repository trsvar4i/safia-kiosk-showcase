"use client";
import { useEffect, useRef, useState } from "react";
import { useKioskStore } from "@/store/useKioskStore";
import { useSceneStore } from "@/store/useSceneStore";
import { play } from "@/lib/sound";
import { WelcomeScreen } from "./WelcomeScreen";
import { CatalogScreen } from "./CatalogScreen";
import { ProductModal } from "./ProductModal";
import { CartDrawer } from "./CartDrawer";
import { LoyaltyScreen } from "./LoyaltyScreen";
import { PaymentScreen } from "./PaymentScreen";
import { ReceiptScreen } from "./ReceiptScreen";
import { Button } from "@/components/ui/button";
import { useT } from "./ui";

/** Логическое разрешение экрана киоска (портрет 9:16, как 1080×1920 при 1.5x). */
export const KIOSK_W = 720;
export const KIOSK_H = 1280;

const IDLE_MS = 60_000;
const IDLE_COUNTDOWN = 15;

function IdleGuard() {
  const { tr } = useT();
  const step = useKioskStore((s) => s.step);
  const last = useKioskStore((s) => s.lastActivity);
  const demo = useSceneStore((s) => s.demoRunning);
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    setLeft(null);
    if (demo || step === "welcome" || step === "receipt") return;
    const id = setTimeout(() => setLeft(IDLE_COUNTDOWN), IDLE_MS);
    return () => clearTimeout(id);
  }, [last, step, demo]);

  useEffect(() => {
    if (left === null) return;
    if (left <= 0) {
      useKioskStore.getState().reset();
      return;
    }
    const id = setTimeout(() => setLeft((l) => (l === null ? null : l - 1)), 1000);
    return () => clearTimeout(id);
  }, [left]);

  if (left === null) return null;
  return (
    <div className="anim-fade-up absolute inset-0 z-[60] flex items-center justify-center bg-cocoa/60 p-12 backdrop-blur-sm">
      <div className="w-full rounded-[40px] bg-paper p-12 text-center">
        <p className="font-serif text-[44px] leading-none text-cocoa">{tr("stillThere")}</p>
        <p className="mt-4 text-[20px] text-cocoa-3">
          {tr("stillThereSub")} <b className="tabular-nums text-cocoa">{left}</b> {tr("sec")}
        </p>
        <Button size="lg" onClick={() => useKioskStore.getState().touch()} className="mt-8 w-full">
          {tr("imHere")}
        </Button>
      </div>
    </div>
  );
}

export function KioskApp({ interactive = true }: { interactive?: boolean }) {
  const step = useKioskStore((s) => s.step);
  const cartOpen = useKioskStore((s) => s.cartOpen);
  const openProductId = useKioskStore((s) => s.openProductId);
  const rootRef = useRef<HTMLDivElement>(null);

  // Золотой ripple + щелчок на каждое касание
  const onPointerDown = (e: React.PointerEvent) => {
    const root = rootRef.current;
    if (!root) return;
    const r = root.getBoundingClientRect();
    const k = root.offsetWidth / r.width;
    const x = (e.clientX - r.left) * k;
    const y = (e.clientY - r.top) * k;
    const span = document.createElement("span");
    span.className = "tap-ripple";
    span.style.cssText = `left:${x}px;top:${y}px;width:220px;height:220px`;
    root.appendChild(span);
    setTimeout(() => span.remove(), 700);
    if ((e.target as HTMLElement).closest("[data-tap]")) play("click");
    useKioskStore.getState().touch();
  };

  const Screen = { welcome: WelcomeScreen, catalog: CatalogScreen, loyalty: LoyaltyScreen, payment: PaymentScreen, receipt: ReceiptScreen }[step];

  return (
    <div
      ref={rootRef}
      data-kiosk-root
      data-lenis-prevent
      onPointerDown={interactive ? onPointerDown : undefined}
      className="relative select-none overflow-hidden bg-cream font-sans text-cocoa"
      style={{ width: KIOSK_W, height: KIOSK_H, pointerEvents: interactive ? "auto" : "none" }}
    >
      <div key={step} className="anim-fade-up absolute inset-0" style={{ animationDuration: "520ms" }}>
        <Screen />
      </div>
      {step === "catalog" && cartOpen && <CartDrawer />}
      {step === "catalog" && openProductId && <ProductModal />}
      <IdleGuard />
    </div>
  );
}
