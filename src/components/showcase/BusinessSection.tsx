"use client";
import { useEffect, useRef } from "react";
import { ArrowRight, Globe, MessageCircle, RefreshCw, Sparkles, Timer, TrendingUp, Wallet } from "lucide-react";
import { business } from "@/i18n/business";
import { catalog } from "@/lib/catalog";
import { contactHref } from "@/lib/contact";
import { useKioskStore } from "@/store/useKioskStore";
import { useSceneStore } from "@/store/useSceneStore";

const ICONS = [TrendingUp, Timer, Wallet, RefreshCw, Globe, Sparkles];

/** Атрибуты для плавного появления при прокрутке; delay — для «лесенки» в сетках. */
const rv = (delay = 0) => ({ "data-reveal": "", style: { "--reveal-delay": `${delay}ms` } as React.CSSProperties });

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

  // Появление блоков: каждый элемент с data-reveal проявляется, когда доходит до экрана
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.setAttribute("data-in", "");
            io.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -12% 0px", threshold: 0.12 },
    );
    root.querySelectorAll("[data-reveal]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [lang]);

  return (
    <section ref={ref} className="relative bg-paper px-6 pb-16 pt-24 text-cocoa md:px-[7vw] md:pt-32">
      <div className="mx-auto max-w-[1180px]">
        {/* Заголовок */}
        <p {...rv()} className="text-[13px] font-bold uppercase tracking-[0.35em] text-gold-deep">{c.kicker}</p>
        <h2 {...rv(80)} className="mt-5 max-w-[820px] font-serif text-[clamp(34px,4.4vw,64px)] leading-[1.04]">{c.title}</h2>
        <p {...rv(160)} className="mt-6 max-w-[640px] text-[18px] leading-relaxed text-cocoa-3 md:text-[20px]">{c.sub}</p>

        {/* Цифры */}
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...c.stats, { value: String(catalog.products.length), label: c.menuItems }].map((s, i) => (
            <div key={i} {...rv(i * 90)} className={`rounded-[28px] p-7 ${i === 0 ? "bg-sand" : "bg-cream"}`}>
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
              <div key={i} {...rv((i % 3) * 110)}>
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
          <p {...rv()} className="text-[13px] font-bold uppercase tracking-[0.35em] text-gold-deep">{c.pilotKicker}</p>
          <h2 {...rv(80)} className="mt-4 font-serif text-[clamp(30px,3.4vw,48px)] leading-tight">{c.pilotTitle}</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {c.steps.map((s, i) => (
              <li key={i} {...rv(i * 120)} className="relative rounded-[28px] bg-cream p-8">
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
        <div {...rv()} className="cta-glow relative mt-24 overflow-hidden rounded-[40px] bg-cocoa px-8 py-14 text-white md:px-16 md:py-20">
          {/* светлые пятна (золото, розовый берет, тёплый белый) гуляют по всему блоку */}
          <div className="glow glow-1 size-[46cqw] bg-[radial-gradient(closest-side,rgba(220,195,139,0.75),rgba(220,195,139,0))]" />
          <div className="glow glow-2 size-[40cqw] bg-[radial-gradient(closest-side,rgba(234,179,189,0.6),rgba(234,179,189,0))]" />
          <div className="glow glow-3 size-[30cqw] bg-[radial-gradient(closest-side,rgba(255,246,228,0.45),rgba(255,246,228,0))]" />
          <div className="relative max-w-[720px]">
            <h2 className="font-serif text-[clamp(30px,3.6vw,54px)] leading-[1.06]">{c.ctaTitle}</h2>
            <p className="mt-5 text-[18px] leading-relaxed text-white/65 md:text-[20px]">{c.ctaSub}</p>
            <div className="mt-10 flex flex-wrap gap-3">
              {href && (
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className="press inline-flex h-14 items-center gap-3 whitespace-nowrap rounded-full bg-white/10 px-6 text-[17px] font-bold text-white transition-colors hover:bg-white/15 md:h-16 md:px-8 md:text-[18px]"
                >
                  <MessageCircle className="size-5" strokeWidth={2.2} />
                  {c.ctaContact}
                </a>
              )}
              {/* Главная кнопка: блик + пульсирующий ореол + стрелка «вперёд» */}
              <button onClick={() => (onTry ? onTry() : setMode("fullscreen"))} className="btn-shine press order-first rounded-full">
                <span className="btn-shine-face inline-flex h-14 items-center gap-3 whitespace-nowrap rounded-full bg-gold px-7 text-[17px] font-bold text-cocoa shadow-[0_16px_40px_-14px_rgba(220,195,139,0.8)] transition-colors hover:bg-gold-2 md:h-16 md:px-9 md:text-[18px]">
                  {c.ctaTry}
                  <ArrowRight className="btn-arrow size-5" strokeWidth={2.4} />
                </span>
              </button>
            </div>
          </div>
        </div>

        <p {...rv()} className="mt-8 max-w-[760px] text-[13px] leading-relaxed text-cocoa-3">{c.footnote}</p>
      </div>
    </section>
  );
}
