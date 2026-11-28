"use client";
import { ShoppingBag, UtensilsCrossed } from "lucide-react";
import { useKioskStore } from "@/store/useKioskStore";
import { play } from "@/lib/sound";
import { LangSwitch, SafiaLogo, useT } from "./ui";
import { WelcomeBackdrop } from "./WelcomeBackdrop";

const ORDER_TYPES = [
  ["dine-in", "dineIn", "dineInSub", UtensilsCrossed],
  ["take-away", "takeAway", "takeAwaySub", ShoppingBag],
] as const;

/**
 * Приветствие. Раскладка по зонам досягаемости (портрет 1080×1920):
 * верх — бренд и заголовок (только смотреть), середина — язык, низ — выбор формата заказа.
 */
export function WelcomeScreen() {
  const { tr } = useT();
  const start = useKioskStore((s) => s.start);

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-cocoa text-cream">
      <WelcomeBackdrop />

      <div className="relative z-10 flex flex-1 flex-col items-center px-12 pt-20">
        <SafiaLogo light height={280} className="anim-fade-up drop-shadow-[0_18px_40px_rgba(0,0,0,0.4)]" />
        <div data-i18n-fade className="anim-fade-up mt-10 text-center" style={{ animationDelay: "120ms" }}>
          <h1 className="font-serif text-[60px] leading-[1.05] text-balance">{tr("welcomeTitle")}</h1>
          <p className="mx-auto mt-5 max-w-[500px] text-[21px] leading-snug text-cream/70 text-balance">{tr("welcomeSub")}</p>
        </div>

        <div className="mt-auto w-full pb-16">
          <div className="anim-fade-up flex justify-center" style={{ animationDelay: "220ms" }}>
            <LangSwitch tone="dark" size="lg" />
          </div>

          {/* На месте / С собой — спокойные карточки в тон фону, акцент только золотом */}
          <div data-i18n-fade className="mt-8 grid grid-cols-2 gap-5">
            {ORDER_TYPES.map(([type, title, sub, Icon], i) => (
              <button
                key={type}
                data-tap
                data-demo={type}
                onClick={() => {
                  play("click");
                  start(type);
                }}
                className="press anim-fade-up group flex h-[300px] flex-col items-center justify-center rounded-[40px] bg-[#3b2a21] px-6 text-center shadow-[inset_0_0_0_1.5px_rgba(224,194,140,0.22),0_30px_60px_-30px_rgba(0,0,0,0.7)] transition-shadow duration-300 active:shadow-[inset_0_0_0_2px_rgba(224,194,140,0.7)]"
                style={{ animationDelay: `${320 + i * 90}ms` }}
              >
                <span className="flex size-24 items-center justify-center rounded-full bg-gold/15 text-gold-2 transition-transform duration-300 group-active:scale-90">
                  <Icon className="size-11" strokeWidth={1.6} />
                </span>
                <span className="mt-7 font-serif text-[36px] leading-none text-cream">{tr(title)}</span>
                <span className="mt-3 text-[18px] text-cream/55">{tr(sub)}</span>
              </button>
            ))}
          </div>
          <p data-i18n-fade className="mt-8 text-center text-[15px] uppercase tracking-[0.3em] text-cream/40">
            {tr("touchToStart")}
          </p>
        </div>
      </div>
    </div>
  );
}
