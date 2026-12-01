"use client";
import { useEffect } from "react";
import { totals, useKioskStore, type PayMethod } from "@/store/useKioskStore";
import { play } from "@/lib/sound";
import { PayLogo, QrArt, useT } from "./ui";
import { Button } from "@/components/ui/button";
import { BackButton, ScreenHeader } from "./LoyaltyScreen";

const QR_COLORS: Record<string, string> = { payme: "#1a9c9c", click: "#0b6cf2", uzum: "#7000ff" };

export function PaymentScreen() {
  const { tr, price } = useT();
  const s = useKioskStore();
  const tt = totals(s);

  // processing → approved → чек
  useEffect(() => {
    if (s.payStatus === "processing") {
      const id = setTimeout(() => {
        play("success");
        useKioskStore.getState().payApproved();
      }, 1900);
      return () => clearTimeout(id);
    }
    if (s.payStatus === "approved") {
      const id = setTimeout(() => useKioskStore.getState().goto("receipt"), 1400);
      return () => clearTimeout(id);
    }
  }, [s.payStatus]);

  const tap = () => {
    play("nfc");
    s.payProcessing();
  };

  const choose = (m: PayMethod) => {
    play("click");
    s.choosePay(m);
  };

  return (
    <div className="flex h-full flex-col bg-cream">
      <ScreenHeader title={tr("paymentTitle")} sub={tr("paymentSub")} />

      <div className="mx-10 mt-8 flex items-center justify-between rounded-[28px] bg-sand px-8 py-6 text-cocoa shadow-[inset_0_0_0_1.5px_rgba(220,195,139,0.6)]">
        <span className="text-[18px] text-cocoa-3">
          {tr("total")} · {tt.count} {tr("items")}
        </span>
        <span className="text-[38px] font-extrabold tabular-nums">{price(tt.total)}</span>
      </div>

      <div className="flex flex-1 flex-col px-10 pt-8">
        {s.payStatus === "idle" && (
          <div className="anim-fade-up space-y-4">
            <button
              data-tap
              data-demo="pay-card"
              onClick={() => choose("card")}
              className="press flex w-full items-center gap-6 rounded-[32px] bg-paper p-7 text-left shadow-[0_18px_40px_-28px_rgba(43,29,22,0.5)]"
            >
              <span className="flex h-20 w-20 items-center justify-center rounded-[22px] bg-cream-2 text-gold-deep">
                <svg viewBox="0 0 48 48" className="h-11 w-11" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <rect x="6" y="12" width="36" height="24" rx="4" />
                  <path d="M6 19h36" />
                  <path d="M30 28c2-2 2-5 0-7M34 30c4-4 4-9 0-13" opacity=".7" />
                </svg>
              </span>
              <span className="flex-1">
                <span className="block text-[24px] font-bold text-cocoa">{tr("card")}</span>
                <span className="mt-2 flex gap-1.5">
                  {["uzcard", "humo", "visa", "mc"].map((l) => (
                    <PayLogo key={l} id={l} />
                  ))}
                </span>
              </span>
              <span className="text-[28px] text-cocoa-3">→</span>
            </button>
            <p className="pt-4 text-[14px] font-extrabold uppercase tracking-[0.25em] text-cocoa-3">{tr("qrPay")}</p>
            <div className="grid grid-cols-3 gap-4">
              {(["payme", "click", "uzum"] as const).map((m) => (
                <button
                  key={m}
                  data-tap
                  data-demo={`pay-${m}`}
                  onClick={() => choose(m)}
                  className="press flex h-[150px] flex-col items-center justify-center gap-4 rounded-[28px] bg-paper shadow-[0_18px_40px_-28px_rgba(43,29,22,0.5)]"
                >
                  <PayLogo id={m} className="!px-4 !py-2 !text-[20px]" />
                  <span className="text-[14px] font-semibold text-cocoa-3">QR</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {s.payStatus !== "idle" && s.payMethod === "card" && (
          <div className="anim-fade-up flex flex-1 flex-col items-center pt-6">
            <div className="relative flex h-[340px] w-[340px] items-center justify-center">
              {s.payStatus === "waiting" &&
                [0, 0.5, 1].map((d) => (
                  <span key={d} className="pulse-ring absolute inset-0 rounded-full border-4 border-gold" style={{ animationDelay: `${d}s` }} />
                ))}
              <div
                className={`flex h-[240px] w-[240px] items-center justify-center rounded-full transition-colors duration-500 ${
                  s.payStatus === "approved" ? "bg-pista text-white" : "bg-paper text-gold-deep"
                }`}
              >
                {s.payStatus === "approved" ? (
                  <svg viewBox="0 0 48 48" className="anim-pop h-28 w-28" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m12 25 8 8 16-18" />
                  </svg>
                ) : s.payStatus === "processing" ? (
                  <span className="h-24 w-24 animate-spin rounded-full border-[6px] border-gold/25 border-t-gold" />
                ) : (
                  <svg viewBox="0 0 48 48" className="h-28 w-28" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                    <path d="M18 14c5 5 5 15 0 20M24 10c7 7 7 21 0 28M30 6c9 9 9 27 0 36" />
                  </svg>
                )}
              </div>
            </div>
            <p className="mt-6 text-center font-serif text-[36px] leading-tight text-cocoa">
              {s.payStatus === "approved" ? tr("approved") : s.payStatus === "processing" ? tr("processing") : tr("tapCard")}
            </p>
            {s.payStatus === "waiting" && (
              <>
                <p className="mt-2 flex items-center gap-2 text-[17px] text-cocoa-3">
                  {tr("tapHint")} <span className="bounce-hint inline-block">↘</span>
                </p>
                <Button variant="dark" data-demo="tap-card" onClick={tap} className="mt-8 px-12">
                  {tr("simulateTap")}
                </Button>
              </>
            )}
          </div>
        )}

        {s.payStatus !== "idle" && s.payMethod && s.payMethod !== "card" && (
          <div className="anim-fade-up flex flex-1 flex-col items-center pt-2">
            <div className="relative rounded-[36px] bg-white p-7 shadow-[0_30px_60px_-30px_rgba(43,29,22,0.6)]">
              <div className={`transition-all duration-500 ${s.payStatus === "approved" ? "scale-95 opacity-20 blur-[2px]" : ""}`}>
                <QrArt seed={`${s.payMethod}-${tt.total}`} size={300} accent={QR_COLORS[s.payMethod]} />
              </div>
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
                {s.payStatus === "approved" ? (
                  <span className="anim-pop flex h-28 w-28 items-center justify-center rounded-full bg-pista text-white">
                    <svg viewBox="0 0 48 48" className="h-16 w-16" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m12 25 8 8 16-18" />
                    </svg>
                  </span>
                ) : (
                  <PayLogo id={s.payMethod} className="!px-4 !py-2 !text-[22px] shadow-xl ring-4 ring-white" />
                )}
              </div>
            </div>
            <p className="mt-8 text-center font-serif text-[34px] leading-tight text-cocoa">
              {s.payStatus === "approved" ? tr("approved") : s.payStatus === "processing" ? tr("processing") : tr("scanToPay")}
            </p>
            {s.payStatus === "waiting" && (
              <Button variant="dark" data-demo="qr-paid" onClick={() => (play("scan"), s.payProcessing())} className="mt-8 px-12">
                {tr("simulatePaid")}
              </Button>
            )}
          </div>
        )}
      </div>

      {(s.payStatus === "idle" || s.payStatus === "waiting") && (
        <div className="px-10 pb-10">
          <BackButton
            onClick={() => {
              if (s.payStatus === "waiting") useKioskStore.setState({ payMethod: null, payStatus: "idle" });
              else s.goto("loyalty");
            }}
          />
        </div>
      )}
    </div>
  );
}
