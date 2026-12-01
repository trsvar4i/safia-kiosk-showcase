"use client";
import { useEffect, useRef } from "react";
import { ArrowRight, Globe, MessageCircle, RefreshCw, Sparkles, Timer, TrendingUp, Wallet } from "lucide-react";
import { business } from "@/i18n/business";
import { catalog } from "@/lib/catalog";
import { contactHref } from "@/lib/contact";
import { useKioskStore } from "@/store/useKioskStore";
import { useSceneStore } from "@/store/useSceneStore";

const ICONS = [TrendingUp, Timer, Wallet, RefreshCw, Globe, Sparkles];

/** Блок «Зачем это бизнесу» + план пилота + призыв к действию. Идёт после 3D-сцены. */
export function BusinessSection({ onTry }: { onTry?: () => void }) {
  const lang = useKioskStore((s) => s.lang);
  const setMode = useSceneStore((s) => s.setMode);
  const setPastStage = useSceneStore((s) => s.setPastStage);
  const ref = useRef<HTMLElement>(null);
  const c = business[lang];
  const href = contactHref();

  // Пока блок на экране — прячем плавающую панель управления кассой
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setPastStage(e.isIntersecting), { rootMargin: "0px 0px -40% 0px" });
    io.observe(el);
    return () => {
      io.disconnect();
      setPastStage(false);
    };
  }, [setPastStage]);

  return (
    <section ref={ref} className="relative bg-paper px-6 pb-16 pt-24 text-cocoa md:px-[7vw] md:pt-32">
      <div className="mx-auto max-w-[1180px]">
        {/* Заголовок */}
        <p className="text-[13px] font-bold uppercase tracking-[0.35em] text-gold-deep">{c.kicker}</p>
        <h2 className="mt-5 max-w-[820px] font-serif text-[clamp(34px,4.4vw,64px)] leading-[1.04]">{c.title}</h2>
        <p className="mt-6 max-w-[640px] text-[18px] leading-relaxed text-cocoa-3 md:text-[20px]">{c.sub}</p>

        {/* Цифры */}
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...c.stats, { value: String(catalog.products.length), label: c.menuItems }].map((s, i) => (
            <div key={i} className={`rounded-[28px] p-7 ${i === 0 ? "bg-sand" : "bg-cream"}`}>
              <p className="text-[44px] font-extrabold leading-none tracking-tight text-gold-deep tabular-nums">{s.value}</p>
              <p className="mt-3 text-[16px] leading-snug text-cocoa-2">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Выгоды */}
        <div className="mt-16 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {c.benefits.map((b, i) => {
            const Icon = ICONS[i];
            return (
              <div key={i}>
                <span className="flex size-14 items-center justify-center rounded-full bg-sand text-gold-deep">
                  <Icon className="size-6" strokeWidth={1.8} />
                </span>
                <h3 className="mt-5 text-[21px] font-bold leading-tight">{b.title}</h3>
                <p className="mt-2 text-[16px] leading-relaxed text-cocoa-3">{b.text}</p>
              </div>
            );
          })}
        </div>

        {/* План пилота */}
        <div className="mt-28">
          <p className="text-[13px] font-bold uppercase tracking-[0.35em] text-gold-deep">{c.pilotKicker}</p>
          <h2 className="mt-4 font-serif text-[clamp(30px,3.4vw,48px)] leading-tight">{c.pilotTitle}</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {c.steps.map((s, i) => (
              <li key={i} className="relative rounded-[28px] bg-cream p-8">
                <span className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-full bg-cocoa text-[16px] font-extrabold text-white">{i + 1}</span>
                  <span className="text-[14px] font-bold uppercase tracking-[0.2em] text-gold-deep">{s.when}</span>
                </span>
                <h3 className="mt-6 text-[22px] font-bold">{s.title}</h3>
                <p className="mt-2 text-[16px] leading-relaxed text-cocoa-3">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>

        {/* Призыв к действию */}
        <div className="relative mt-24 overflow-hidden rounded-[40px] bg-cocoa px-8 py-14 text-white md:px-16 md:py-20">
          <div className="pointer-events-none absolute -right-24 -top-24 size-[380px] rounded-full bg-gold/30 blur-[100px]" />
          <div className="pointer-events-none absolute -bottom-32 left-10 size-[320px] rounded-full bg-rose/25 blur-[100px]" />
          <div className="relative max-w-[720px]">
            <h2 className="font-serif text-[clamp(30px,3.6vw,54px)] leading-[1.06]">{c.ctaTitle}</h2>
            <p className="mt-5 text-[18px] leading-relaxed text-white/65 md:text-[20px]">{c.ctaSub}</p>
            <div className="mt-10 flex flex-wrap gap-3">
              {href && (
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="press inline-flex h-14 items-center gap-3 whitespace-nowrap rounded-full bg-gold px-6 text-[17px] md:h-16 md:px-8 md:text-[18px] font-bold text-cocoa transition-colors hover:bg-gold-2"
                >
                  <MessageCircle className="size-5" strokeWidth={2.2} />
                  {c.ctaContact}
                </a>
              )}
              <button
                onClick={() => (onTry ? onTry() : setMode("fullscreen"))}
                className={`press inline-flex h-14 items-center gap-3 whitespace-nowrap rounded-full px-6 text-[17px] font-bold md:h-16 md:px-8 md:text-[18px] transition-colors ${
                  href ? "bg-white/10 text-white hover:bg-white/15" : "bg-gold text-cocoa hover:bg-gold-2"
                }`}
              >
                {c.ctaTry}
                <ArrowRight className="size-5" strokeWidth={2.2} />
              </button>
            </div>
          </div>
        </div>

        <p className="mt-8 max-w-[760px] text-[13px] leading-relaxed text-cocoa-3">{c.footnote}</p>
      </div>
    </section>
  );
}
