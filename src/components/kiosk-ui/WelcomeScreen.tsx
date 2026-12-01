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
    <div className="relative flex h-full flex-col overflow-hidden bg-paper text-cocoa">
      <WelcomeBackdrop />

      <div className="relative z-10 flex flex-1 flex-col items-center px-12 pt-20">
        <SafiaLogo height={280} className="anim-fade-up drop-shadow-[0_18px_30px_rgba(132,96,75,0.18)]" />
        <div data-i18n-fade className="anim-fade-up mt-10 text-center" style={{ animationDelay: "120ms" }}>
          <h1 className="font-serif text-[60px] leading-[1.05] text-balance">{tr("welcomeTitle")}</h1>
          <p className="mx-auto mt-5 max-w-[500px] text-[21px] leading-snug text-cocoa-3 text-balance">{tr("welcomeSub")}</p>
        </div>

        <div className="mt-auto w-full pb-16">
          <div className="anim-fade-up flex justify-center" style={{ animationDelay: "220ms" }}>
            <LangSwitch size="lg" />
          </div>

          {/* На месте / С собой — белые карточки, акцент фирменным золотом */}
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
                className="press anim-fade-up group flex h-[300px] flex-col items-center justify-center rounded-[40px] bg-paper px-6 text-center shadow-[inset_0_0_0_1.5px_rgba(220,195,139,0.45),0_30px_60px_-30px_rgba(132,96,75,0.45)] transition-shadow duration-300 active:shadow-[inset_0_0_0_3px_rgba(220,195,139,1)]"
                style={{ animationDelay: `${320 + i * 90}ms` }}
              >
                <span className="flex size-24 items-center justify-center rounded-full bg-sand text-gold-deep transition-transform duration-300 group-active:scale-90">
                  <Icon className="size-11" strokeWidth={1.6} />
                </span>
                <span className="mt-7 font-serif text-[36px] leading-none text-cocoa">{tr(title)}</span>
                <span className="mt-3 text-[18px] text-cocoa-3">{tr(sub)}</span>
              </button>
            ))}
          </div>
          <p data-i18n-fade className="mt-8 text-center text-[15px] uppercase tracking-[0.3em] text-cocoa-3/70">
            {tr("touchToStart")}
          </p>
        </div>
      </div>
    </div>
  );
}
