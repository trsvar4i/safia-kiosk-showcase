"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { t } from "@/i18n";
import { useKioskStore } from "@/store/useKioskStore";
import { useSceneStore } from "@/store/useSceneStore";
import { play } from "@/lib/sound";
import { KioskApp, KIOSK_H, KIOSK_W } from "@/components/kiosk-ui/KioskApp";
import { FitBox } from "./FitBox";
import { BusinessSection } from "./BusinessSection";
import { runDemo, stopDemo } from "./autoDemo";
import { StoryOverlays } from "./StoryOverlays";

const KioskStage = dynamic(() => import("@/components/stage3d/KioskStage").then((m) => m.KioskStage), { ssr: false });
const ScreenSurface = dynamic(() => import("@/components/stage3d/ScreenSurface").then((m) => m.ScreenSurface), { ssr: false });

function useCanUse3D() {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    let webgl = false;
    try {
      const c = document.createElement("canvas");
      webgl = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {}
    // 3D работает и на телефонах/планшетах; 2D-режим — только без WebGL
    setOk(webgl);
  }, []);
  return ok;
}

function Hud() {
  const lang = useKioskStore((s) => s.lang);
  const mode = useSceneStore((s) => s.mode);
  const setMode = useSceneStore((s) => s.setMode);
  const demoRunning = useSceneStore((s) => s.demoRunning);
  const screenLive = useSceneStore((s) => s.screenLive);
  const pastStage = useSceneStore((s) => s.pastStage);
  const visible = mode === "fullscreen" || (screenLive && !pastStage);
  const glass =
    "rounded-full border border-line bg-white/90 shadow-[0_24px_60px_-24px_rgba(132,96,75,0.45)]";
  return (
    // Переключатель режимов стоит ровно по центру экрана, кнопка сценария — справа от него
    <div
      className={`fixed bottom-[max(16px,env(safe-area-inset-bottom))] left-1/2 z-[100] -translate-x-1/2 text-[13px] text-cocoa transition-all duration-500 sm:bottom-6 sm:text-[14px] ${
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"
      }`}
    >
      <div className={`relative flex p-1 sm:p-1.5 ${glass}`}>
        <div className="flex rounded-full bg-cream-2 p-1">
          {(["3d", "fullscreen"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`whitespace-nowrap rounded-full px-3 py-2 font-semibold transition-colors sm:px-5 sm:py-2.5 ${mode === m ? "bg-cocoa text-white" : "text-cocoa-3 hover:text-cocoa"}`}
            >
              {m === "3d" ? t(lang, "mode3d") : t(lang, "modeFull")}
            </button>
          ))}
        </div>
        <div className={`absolute left-full top-1/2 ml-2 -translate-y-1/2 p-1 sm:p-1.5 ${glass}`}>
          <button
            onClick={() => (demoRunning ? stopDemo() : runDemo())}
            className={`flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 font-semibold transition-colors sm:px-5 sm:py-2.5 ${
              demoRunning ? "bg-berry text-white" : "bg-gold text-cocoa hover:bg-gold-2"
            }`}
          >
            <span>{demoRunning ? "■" : "▶"}</span>
            <span className="hidden sm:inline">{demoRunning ? t(lang, "demoStop") : t(lang, "demo")}</span>
          </button>
        </div>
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
    // мобильная адресная строка меняет высоту окна — не пересчитываем сцену на каждый её сдвиг
    ScrollTrigger.config({ ignoreMobileResize: true });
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

  if (can3d === null) return <div className="h-screen bg-[#fbf9f5]" />;

  // 2D-fallback для слабых/мобильных устройств
  if (!can3d) {
    return (
      <main className="bg-[radial-gradient(ellipse_at_top,#ffffff,#f4ecd1_80%)]">
        <div className="h-[100svh] p-2">
          <FitBox w={KIOSK_W} h={KIOSK_H} pad={1}>
            <KioskApp />
          </FitBox>
        </div>
        <BusinessSection onTry={() => window.scrollTo({ top: 0, behavior: "smooth" })} />
      </main>
    );
  }

  return (
    <main className="relative bg-[radial-gradient(ellipse_at_50%_35%,#ffffff_0%,#fbf8f2_40%,#f3ead7_100%)]">
      <section ref={sectionRef} style={{ height: "520vh" }} className="relative">
        <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
          {/* мягкое «боке» в цветах бренда: золото и розовый берет */}
          <div className="pointer-events-none absolute inset-0">
            {[
              [10, 18, 340, "#dcc38b"],
              [84, 14, 260, "#eab3bd"],
              [74, 76, 380, "#e9dab0"],
              [16, 78, 300, "#eab3bd"],
            ].map(([x, y, s, c], i) => (
              <span
                key={i}
                // мягкое пятно радиальным градиентом, а не filter: blur — тот же вид без нагрузки на видеокарту
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  width: (s as number) * 2,
                  height: (s as number) * 2,
                  background: `radial-gradient(closest-side, ${c}, transparent)`,
                  opacity: 0.45,
                }}
              />
            ))}
          </div>
          <div className={`absolute inset-0 transition-opacity duration-300 ${mode === "fullscreen" ? "opacity-0" : ""}`}>
            <KioskStage />
            {mode === "3d" && <ScreenSurface />}
          </div>
          <StoryOverlays />
        </div>
      </section>

      <BusinessSection />

      {/* Полноэкранный режим: тот же стейт, без потери корзины и шага */}
      {mode === "fullscreen" && (
        <div className="anim-fade-up fixed inset-0 z-50 bg-[radial-gradient(ellipse_at_50%_20%,#ffffff,#f3ead7)]" style={{ animationDuration: "220ms" }}>
          <div className="h-full w-full px-4 pb-24 pt-4">
            <FitBox w={KIOSK_W} h={KIOSK_H} pad={1}>
              <div className="overflow-hidden rounded-[28px] shadow-[0_40px_120px_-30px_rgba(132,96,75,0.55),0_0_0_10px_#ffffff,0_0_0_12px_rgba(220,195,139,0.7)]">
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
