"use client";
import { useEffect, useState } from "react";
import { totals, useKioskStore } from "@/store/useKioskStore";
import { play } from "@/lib/sound";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QrArt, useT } from "./ui";

/** Заголовок шага. Кнопка «Назад» живёт внизу, в зоне досягаемости руки (см. BackButton). */
function ScreenHeader({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="px-10 pt-14">
      <h1 className="anim-fade-up font-serif text-[56px] leading-none text-cocoa">{title}</h1>
      <p className="anim-fade-up mt-3 text-[20px] text-cocoa-3">{sub}</p>
    </div>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  const { tr } = useT();
  return (
    <Button variant="secondary" size="lg" onClick={onClick} aria-label={tr("back")} className="w-[88px] px-0">
      <ArrowLeft className="size-8" />
    </Button>
  );
}
export { BackButton, ScreenHeader };

function Keypad({ onSubmit }: { onSubmit: (phone: string) => void }) {
  const { tr } = useT();
  const [digits, setDigits] = useState("");
  const fmt = (d: string) => {
    const p = d.padEnd(9, "·");
    return `+998 ${p.slice(0, 2)} ${p.slice(2, 5)}-${p.slice(5, 7)}-${p.slice(7, 9)}`;
  };
  const press = (k: string) => {
    play("click");
    if (k === "⌫") setDigits((d) => d.slice(0, -1));
    else if (digits.length < 9) setDigits((d) => d + k);
  };
  return (
    <div className="anim-fade-up">
      <div className="rounded-[28px] bg-paper px-8 py-6 text-center text-[36px] font-extrabold tracking-wide tabular-nums text-cocoa shadow-[inset_0_0_0_2px_var(--line)]">
        {fmt(digits)}
      </div>
      <div className="mt-5 grid grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "✓"].map((k) => (
          <button
            key={k}
            data-tap
            disabled={k === "✓" && digits.length < 9}
            onClick={() => (k === "✓" ? onSubmit(fmt(digits)) : press(k))}
            className={`press h-[84px] rounded-[24px] text-[32px] font-bold transition-colors disabled:opacity-30 ${
              k === "✓" ? "bg-gold text-cocoa" : "bg-paper text-cocoa shadow-[0_2px_0_var(--line)]"
            }`}
          >
            {k}
          </button>
        ))}
      </div>
      <p className="mt-3 text-center text-[14px] text-cocoa-3">{tr("enterPhone")}</p>
    </div>
  );
}

export function LoyaltyScreen() {
  const { tr, price } = useT();
  const s = useKioskStore();
  const tt = totals(s);

  // Скан QR: через пару секунд «телефон» поднесён к сканеру
  useEffect(() => {
    if (s.loyalty !== "scanning") return;
    const id = setTimeout(() => {
      if (useKioskStore.getState().loyalty === "scanning") {
        play("scan");
        useKioskStore.getState().loginMember();
      }
    }, 4200);
    return () => clearTimeout(id);
  }, [s.loyalty]);

  return (
    <div className="flex h-full flex-col bg-cream">
      <ScreenHeader title={tr("loyaltyTitle")} sub={tr("loyaltySub")} />

      <div className="flex flex-1 flex-col px-10 pt-8">
        {s.loyalty === "member" && s.member ? (
          <div className="anim-fade-up">
            {/* Карта участника */}
            <div className="relative overflow-hidden rounded-[36px] bg-gradient-to-br from-gold-2 via-gold to-[#c9a877] p-9 text-cocoa shadow-[0_30px_60px_-24px_rgba(132,96,75,0.7)]">
              <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/45 blur-2xl" />
              <div className="absolute -bottom-20 -left-10 h-52 w-52 rounded-full bg-rose/40 blur-2xl" />
              <div className="relative flex items-start justify-between">
                <div>
                  <p className="text-[16px] text-cocoa/60">{tr("hello")},</p>
                  <p className="mt-1 font-serif text-[38px] leading-none">{s.member.name}</p>
                  <p className="mt-2 text-[16px] tabular-nums text-cocoa/60">{s.member.phone}</p>
                </div>
                <span className="rounded-full bg-cocoa px-5 py-2 text-[15px] font-extrabold uppercase tracking-widest text-gold-2">
                  {s.member.tier} · {s.member.rate}%
                </span>
              </div>
              <div className="relative mt-10 flex items-end justify-between">
                <div>
                  <p className="text-[14px] uppercase tracking-[0.25em] text-cocoa/55">{tr("balance")}</p>
                  <p className="mt-1 text-[48px] font-extrabold tabular-nums leading-none">
                    {s.member.coins.toLocaleString("ru-RU")} <span className="text-[22px] text-cocoa/70">Safia Coins</span>
                  </p>
                </div>
              </div>
            </div>

            <button
              data-tap
              onClick={() => s.setUseCoins(!s.useCoins)}
              className="press mt-6 flex w-full items-center justify-between rounded-[28px] bg-paper px-8 py-6 text-left"
            >
              <span>
                <span className="block text-[21px] font-bold text-cocoa">{tr("useCoins")}</span>
                <span className="text-[16px] text-cocoa-3">−{price(Math.min(s.member.coins, Math.floor(tt.subtotal * 0.5)))}</span>
              </span>
              <span className={`relative h-10 w-[72px] rounded-full transition-colors ${s.useCoins ? "bg-pista" : "bg-cocoa/20"}`}>
                <span
                  className={`absolute top-1 h-8 w-8 rounded-full bg-white shadow transition-all duration-300 ${s.useCoins ? "left-[36px]" : "left-1"}`}
                />
              </span>
            </button>

            <div className="mt-6 space-y-3 rounded-[28px] bg-paper px-8 py-6 text-[19px]">
              <div className="flex justify-between text-cocoa-2">
                <span>{tr("subtotal")}</span>
                <span className="tabular-nums">{price(tt.subtotal)}</span>
              </div>
              {tt.coinsUsed > 0 && (
                <div className="flex justify-between text-pista">
                  <span>{tr("discount")}</span>
                  <span className="tabular-nums">−{price(tt.coinsUsed)}</span>
                </div>
              )}
              <div className="flex justify-between text-gold-deep">
                <span>
                  {tr("youEarn")} ({s.member.rate}% {tr("cashback")})
                </span>
                <span className="tabular-nums">+{tt.earned.toLocaleString("ru-RU")}</span>
              </div>
              <div className="flex justify-between border-t border-line pt-3 text-[26px] font-extrabold text-cocoa">
                <span>{tr("total")}</span>
                <span className="tabular-nums">{price(tt.total)}</span>
              </div>
            </div>
          </div>
        ) : s.loyalty === "phone" ? (
          <Keypad onSubmit={(phone) => (play("success"), s.loginMember(phone))} />
        ) : (
          <div className="flex flex-col items-center">
            {/* Окно сканера */}
            <button
              data-tap
              data-demo="scan-qr"
              onClick={() => (s.loyalty === "scanning" ? (play("scan"), s.loginMember()) : (play("click"), s.startScan()))}
              className="press relative flex h-[420px] w-[420px] items-center justify-center rounded-[48px] bg-paper shadow-[0_30px_60px_-30px_rgba(43,29,22,0.5)]"
            >
              <div className={`relative overflow-hidden rounded-[24px] p-4 transition-all duration-500 ${s.loyalty === "scanning" ? "scale-100 opacity-100" : "scale-90 opacity-80"}`}>
                <QrArt seed="safia-app-member" size={260} />
                {s.loyalty === "scanning" && (
                  <div className="scan-line absolute inset-x-0 h-1 bg-berry shadow-[0_0_24px_6px_rgba(168,50,62,0.6)]" />
                )}
              </div>
              {["left-6 top-6 border-l-4 border-t-4", "right-6 top-6 border-r-4 border-t-4", "left-6 bottom-6 border-b-4 border-l-4", "right-6 bottom-6 border-b-4 border-r-4"].map(
                (c) => (
                  <span key={c} className={`absolute h-14 w-14 rounded-[10px] border-gold ${c}`} />
                ),
              )}
            </button>
            <p className="mt-8 text-center font-serif text-[30px] leading-tight text-cocoa">{tr("scanQr")}</p>
            <p className="mt-2 flex items-center gap-2 text-[17px] text-cocoa-3">
              <span className="bounce-hint inline-block">↓</span> {tr("scanHint")}
            </p>
            {s.loyalty === "scanning" && (
              <button data-tap onClick={() => (play("scan"), s.loginMember())} className="press mt-4 text-[16px] font-bold text-gold-deep underline">
                {tr("simulateScan")}
              </button>
            )}
            <div className="mt-8 flex w-full items-center gap-4 text-[15px] uppercase tracking-[0.25em] text-cocoa-3">
              <span className="h-px flex-1 bg-line" />
              {tr("orPhone")}
              <span className="h-px flex-1 bg-line" />
            </div>
            <Button variant="outline" onClick={() => (play("click"), s.startPhone())} className="mt-6 w-full">
              +998 · {tr("enterPhone")}
            </Button>
          </div>
        )}
      </div>

      <div className="flex gap-4 px-10 pb-10">
        <BackButton onClick={() => s.goto("catalog")} />
        <Button variant="secondary" size="lg" data-demo="loyalty-skip" onClick={() => s.goto("payment")} className="flex-1 font-bold">
          {tr("skip")}
        </Button>
        <Button
          size="lg"
          data-demo="to-payment"
          disabled={s.loyalty !== "member"}
          onClick={() => (play("click"), s.goto("payment"))}
          className="flex-[1.4]"
        >
          {tr("continue")} →
        </Button>
      </div>
    </div>
  );
}
