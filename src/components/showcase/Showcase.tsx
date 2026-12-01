"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { t } from "@/i18n";
import { catalog } from "@/lib/catalog";
import { useKioskStore } from "@/store/useKioskStore";
import { useSceneStore } from "@/store/useSceneStore";
import { play } from "@/lib/sound";
import { asset } from "@/lib/utils";
import { KioskApp, KIOSK_H, KIOSK_W } from "@/components/kiosk-ui/KioskApp";
import { FitBox } from "./FitBox";
import { runDemo, stopDemo } from "./autoDemo";

const KioskStage = dynamic(() => import("@/components/stage3d/KioskStage").then((m) => m.KioskStage), { ssr: false });
const ScreenSurface = dynamic(() => import("@/components/stage3d/ScreenSurface").then((m) => m.ScreenSurface), { ssr: false });

const band = (p: number, a: number, b: number, fade = 0.06) =>
  Math.min(1, Math.max(0, Math.min((p - a) / fade + 1, (b - p) / fade + 1)));

function useCanUse3D() {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    let webgl = false;
    try {
      const c = document.createElement("canvas");
      webgl = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {}
    const small = window.matchMedia("(max-width: 767px)").matches;
    setOk(webgl && !small);
  }, []);
  return ok;
}

function Hud() {
  const lang = useKioskStore((s) => s.lang);
  const { mode, setMode, soundOn, toggleSound, demoRunning, screenLive } = useSceneStore();
  const visible = screenLive || mode === "fullscreen";
  return (
    <div
      className={`fixed bottom-6 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/10 bg-[#1a120e]/80 p-1.5 text-[14px] text-cream shadow-2xl backdrop-blur-xl transition-all duration-500 ${
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"
      }`}
    >
      <div className="flex rounded-full bg-white/5 p-1">
        {(["3d", "fullscreen"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`whitespace-nowrap rounded-full px-5 py-2.5 font-semibold transition-colors ${mode === m ? "bg-gold text-cocoa" : "text-cream/70 hover:text-cream"}`}
          >
            {m === "3d" ? t(lang, "mode3d") : t(lang, "modeFull")}
          </button>
        ))}
      </div>
      <button
        onClick={() => (demoRunning ? stopDemo() : runDemo())}
        className={`flex items-center gap-2 whitespace-nowrap rounded-full px-5 py-2.5 font-semibold transition-colors ${
          demoRunning ? "bg-berry text-white" : "text-cream/80 hover:bg-white/5"
        }`}
      >
        <span>{demoRunning ? "■" : "▶"}</span>
        {demoRunning ? t(lang, "demoStop") : t(lang, "demo")}
      </button>
      <button onClick={toggleSound} className="rounded-full px-4 py-2.5 text-cream/70 hover:bg-white/5" title={t(lang, "sound")}>
        {soundOn ? "🔊" : "🔈"}
      </button>
    </div>
  );
}

function StoryOverlays() {
  const lang = useKioskStore((s) => s.lang);
  const p = useSceneStore((s) => s.progress);
  const synced = new Date(catalog.syncedAt).toLocaleDateString("ru-RU");
  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      <div className="absolute left-[7vw] top-1/2 max-w-[520px] -translate-y-1/2" style={{ opacity: band(p, 0, 0.2), transform: `translateY(calc(-50% - ${p * 200}px))` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("/brand/safia-logo-light.png")} alt="Safia café & bakery" className="mb-8 h-[150px] w-auto" draggable={false} />
        <p className="text-[13px] font-bold uppercase tracking-[0.35em] text-gold">{t(lang, "heroKicker")}</p>
        <h1 className="mt-5 font-serif text-[clamp(40px,5vw,76px)] leading-[1.02] text-cream">{t(lang, "heroTitle")}</h1>
        <p className="bounce-hint mt-10 text-[14px] uppercase tracking-[0.3em] text-cream/50">↓ {t(lang, "heroScroll")}</p>
      </div>
      <div className="absolute left-[7vw] top-1/2 max-w-[440px] -translate-y-1/2" style={{ opacity: band(p, 0.36, 0.56) }}>
        <p className="text-[13px] font-bold uppercase tracking-[0.35em] text-gold">● {t(lang, "powerOn")}</p>
        <p className="mt-4 font-serif text-[clamp(28px,3vw,46px)] leading-tight text-cream">{t(lang, "powerOnSub")}</p>
      </div>
      <div className="absolute right-[6vw] top-1/2 max-w-[400px] -translate-y-1/2 text-right" style={{ opacity: band(p, 0.64, 0.84) }}>
        <p className="font-serif text-[clamp(28px,3vw,46px)] leading-tight text-cream">{t(lang, "focusTitle")}</p>
        <p className="mt-3 text-[16px] text-cream/60">{t(lang, "focusSub")}</p>
        <p className="mt-6 text-[48px] font-extrabold text-gold-2">
          {catalog.products.length} <span className="text-[16px] font-semibold text-cream/50">/ {catalog.categories.length} cat. · {synced}</span>
        </p>
      </div>
    </div>
  );
}

export function Showcase() {
  const can3d = useCanUse3D();
  const mode = useSceneStore((s) => s.mode);
  const setProgress = useSceneStore((s) => s.setProgress);
  const sectionRef = useRef<HTMLDivElement>(null);
  const powered = useRef(false);

  // Lenis + GSAP ScrollTrigger → прогресс сцены
  useEffect(() => {
    if (!can3d || !sectionRef.current) return;
    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    const st = ScrollTrigger.create({
      trigger: sectionRef.current,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        setProgress(self.progress);
        if (self.progress > 0.33 && !powered.current) {
          powered.current = true;
          play("power");
        }
        if (self.progress < 0.2) powered.current = false;
      },
    });
    return () => {
      st.kill();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [can3d, setProgress]);

  // В полноэкранном режиме и на мобильных экран всегда «живой»
  useEffect(() => {
    if (can3d === false) setProgress(1);
  }, [can3d, setProgress]);

  if (can3d === null) return <div className="h-screen bg-[#120c09]" />;

  // 2D-fallback для слабых/мобильных устройств
  if (!can3d) {
    return (
      <main className="flex h-[100svh] flex-col bg-[radial-gradient(ellipse_at_top,#3a281e,#120c09_70%)]">
        <div className="min-h-0 flex-1 p-2">
          <FitBox w={KIOSK_W} h={KIOSK_H} pad={1}>
            <KioskApp />
          </FitBox>
        </div>
      </main>
    );
  }

  return (
    <main className="relative bg-[radial-gradient(ellipse_at_50%_30%,#3a281e_0%,#1a110d_45%,#0d0907_100%)]">
      <section ref={sectionRef} style={{ height: "520vh" }} className="relative">
        <div className="sticky top-0 h-screen w-full overflow-hidden">
          {/* тёплое «боке» кофейни */}
          <div className="pointer-events-none absolute inset-0 opacity-60">
            {[
              [12, 22, 280, "#c19a5b"],
              [82, 18, 220, "#e0c28c"],
              [70, 78, 320, "#a8323e"],
              [20, 80, 260, "#c19a5b"],
            ].map(([x, y, s, c], i) => (
              <span
                key={i}
                className="absolute rounded-full blur-[90px]"
                style={{ left: `${x}%`, top: `${y}%`, width: s as number, height: s as number, background: c as string, opacity: 0.18 }}
              />
            ))}
          </div>
          <div className={`absolute inset-0 transition-all duration-700 ${mode === "fullscreen" ? "scale-95 opacity-0 blur-md" : ""}`}>
            <KioskStage />
            {mode === "3d" && <ScreenSurface />}
          </div>
          <StoryOverlays />
        </div>
      </section>

      {/* Полноэкранный режим: тот же стейт, без потери корзины и шага */}
      {mode === "fullscreen" && (
        <div className="anim-fade-up fixed inset-0 z-50 bg-[radial-gradient(ellipse_at_50%_20%,rgba(58,40,30,0.92),rgba(13,9,7,0.97))] backdrop-blur-xl">
          <div className="h-full w-full px-4 pb-24 pt-4">
            <FitBox w={KIOSK_W} h={KIOSK_H} pad={1}>
              <div className="overflow-hidden rounded-[28px] shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9),0_0_0_10px_#1c1410,0_0_0_11px_rgba(224,194,140,0.35)]">
                <KioskApp />
              </div>
            </FitBox>
          </div>
        </div>
      )}
      <Hud />
    </main>
  );
}
