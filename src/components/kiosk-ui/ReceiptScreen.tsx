"use client";
import { useEffect, useState } from "react";
import { getProduct } from "@/lib/catalog";
import { useKioskStore } from "@/store/useKioskStore";
import { useSceneStore } from "@/store/useSceneStore";
import { play } from "@/lib/sound";
import { Button } from "@/components/ui/button";
import { SafiaLogo, useT } from "./ui";

const RESET_SEC = 20;

export function ReceiptScreen() {
  const { lang, tr, price } = useT();
  const order = useKioskStore((s) => s.lastOrder);
  const reset = useKioskStore((s) => s.reset);
  const demo = useSceneStore((s) => s.demoRunning);
  const [left, setLeft] = useState(RESET_SEC);

  useEffect(() => {
    play("print");
  }, []);

  useEffect(() => {
    if (demo) return; // в авто-демо сбросом управляет сценарий
    const id = setInterval(() => setLeft((l) => l - 1), 1000);
    return () => clearInterval(id);
  }, [demo]);
  useEffect(() => {
    if (left <= 0) reset();
  }, [left, reset]);

  if (!order) return null;
  const time = new Date(order.at);

  return (
    <div className="relative flex h-full flex-col items-center overflow-hidden bg-cream px-10 pt-20 text-cocoa">
      <div className="absolute -top-40 left-1/2 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-gold/35 blur-3xl" />
      <div className="absolute -right-40 top-40 h-[360px] w-[360px] rounded-full bg-rose/30 blur-3xl" />
      <p className="anim-fade-up relative font-serif text-[64px] leading-none">{tr("thanks")}</p>
      <p className="anim-fade-up relative mt-8 text-[16px] uppercase tracking-[0.3em] text-cocoa-3">{tr("orderNumber")}</p>
      <p className="anim-pop relative mt-2 text-[150px] font-extrabold leading-none tabular-nums text-gold-deep" style={{ animationDelay: "200ms" }}>
        {String(order.number).padStart(3, "0")}
      </p>
      <p className="relative mt-3 max-w-[520px] text-center text-[20px] text-cocoa-2">
        {order.orderType === "dine-in" ? tr("pickup") : tr("pickupTake")}
      </p>

      {/* Чек, выезжающий из принтера */}
      <div className="relative mt-10 w-[460px]">
        <div className="mx-auto h-4 w-[500px] -translate-x-5 rounded-full bg-cocoa shadow-[inset_0_3px_6px_rgba(0,0,0,0.6)]" />
        <div className="print-out relative -mt-2 mx-auto w-[440px] bg-white px-8 pb-10 pt-8 font-mono text-[15px] text-cocoa shadow-[0_30px_60px_-20px_rgba(132,96,75,0.4)]">
          <SafiaLogo height={96} className="mx-auto" />
          <p className="mt-3 text-center text-[12px] text-cocoa-3">{tr("cashier")}</p>
          <p className="text-center text-[12px] text-cocoa-3">
            {time.toLocaleDateString("ru-RU")} {time.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })} · #{order.number}
          </p>
          <div className="my-4 border-t border-dashed border-cocoa/30" />
          {order.lines.slice(0, 6).map((l) => (
            <div key={l.key} className="flex justify-between gap-3 py-0.5">
              <span className="truncate">
                {l.qty}× {getProduct(l.productId)?.name[lang]}
              </span>
              <span className="shrink-0 tabular-nums">{(l.unitPrice * l.qty).toLocaleString("ru-RU")}</span>
            </div>
          ))}
          {order.lines.length > 6 && <p className="text-cocoa-3">… +{order.lines.length - 6}</p>}
          <div className="my-4 border-t border-dashed border-cocoa/30" />
          {order.coinsUsed > 0 && (
            <div className="flex justify-between">
              <span>Safia Coins</span>
              <span className="tabular-nums">−{order.coinsUsed.toLocaleString("ru-RU")}</span>
            </div>
          )}
          <div className="flex justify-between text-[19px] font-bold">
            <span>{tr("total")}</span>
            <span className="tabular-nums">{price(order.total)}</span>
          </div>
          <div className="flex justify-between text-cocoa-3">
            <span>{order.method === "card" ? "Uzcard/Humo NFC" : order.method.toUpperCase()}</span>
            <span>✓</span>
          </div>
          {order.earned > 0 && (
            <div className="mt-1 flex justify-between text-gold-deep">
              <span>{tr("earned")}</span>
              <span className="tabular-nums">+{order.earned.toLocaleString("ru-RU")} Coins</span>
            </div>
          )}
          <div className="absolute inset-x-0 -bottom-3 h-3 bg-[linear-gradient(135deg,#ffffff_50%,transparent_50%),linear-gradient(225deg,#ffffff_50%,transparent_50%)] bg-[length:16px_12px]" />
        </div>
      </div>

      <div className="absolute inset-x-10 bottom-10 flex items-center gap-4">
        <Button size="lg" data-demo="new-order" onClick={reset} className="flex-1">
          {tr("newOrder")}
        </Button>
        {!demo && (
          <span className="w-[170px] text-center text-[15px] leading-tight text-cocoa-3">
            {tr("autoReset")} <b className="text-cocoa tabular-nums">{left}</b> {tr("sec")}
          </span>
        )}
      </div>
    </div>
  );
}
