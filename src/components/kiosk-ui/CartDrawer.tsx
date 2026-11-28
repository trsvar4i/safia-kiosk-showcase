"use client";
import { useRef } from "react";
import { getProduct, modifiers, upsellFor, type ModGroupKey } from "@/lib/catalog";
import { totals, useKioskStore, type CartLine } from "@/store/useKioskStore";
import { play } from "@/lib/sound";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductImage, Stepper, useT } from "./ui";

function modsLabel(line: CartLine, lang: "ru" | "uz" | "en") {
  const parts: string[] = [];
  (["size", "milk", "syrup"] as ModGroupKey[]).forEach((g) => {
    const id = line.mods[g as "size"];
    const o = modifiers[g].options.find((x) => x.id === id);
    if (o && !(g === "syrup" && id === "none")) parts.push(o.label[lang]);
  });
  (line.mods.extras ?? []).forEach((id) => {
    const o = modifiers.extras.options.find((x) => x.id === id);
    if (o) parts.push(o.label[lang]);
  });
  return parts.join(" · ");
}

function UpsellItem({ id, index }: { id: string; index: number }) {
  const { lang, price } = useT();
  const add = useKioskStore((s) => s.add);
  const p = getProduct(id)!;
  const ref = useRef<HTMLDivElement>(null);
  return (
    <button
      data-tap
      data-demo={`upsell-${index}`}
      onClick={() => {
        add(p.id);
        play("add");
        ref.current?.animate([{ transform: "scale(1)" }, { transform: "scale(.9)" }, { transform: "scale(1)" }], { duration: 300 });
      }}
      className="press flex w-[176px] shrink-0 flex-col rounded-[24px] bg-cream p-2.5 text-left"
    >
      <div ref={ref}>
        <ProductImage src={p.image} alt={p.name[lang]} className="aspect-square w-full rounded-[18px]" />
      </div>
      <span className="mt-2 line-clamp-2 min-h-[2.5em] px-1 text-[14px] font-bold leading-tight text-cocoa">{p.name[lang]}</span>
      <span className="mt-1 flex items-center justify-between px-1">
        <span className="text-[15px] font-extrabold tabular-nums">{price(p.price)}</span>
        <span className="flex size-10 items-center justify-center rounded-full bg-cocoa text-cream">
          <Plus className="size-5" strokeWidth={2.6} />
        </span>
      </span>
    </button>
  );
}

export function CartDrawer() {
  const { lang, tr, price } = useT();
  const s = useKioskStore();
  const tt = totals(s);
  const up = upsellFor(s.cart.map((l) => l.productId));
  const upTitle = up.kind === "coffee" ? tr("upsellCoffee") : up.kind === "sweet" ? tr("upsellSweet") : tr("upsellGeneral");

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-end">
      <div className="anim-fade-up absolute inset-0 bg-cocoa/55 backdrop-blur-[3px]" onClick={() => s.setCartOpen(false)} />
      <div className="anim-slide-up relative flex max-h-[90%] flex-col rounded-t-[44px] bg-paper">
        <div className="mx-auto mt-3 h-1.5 w-16 rounded-full bg-cocoa/15" />
        <div className="flex items-center justify-between px-10 pb-4 pt-5">
          <h2 className="font-serif text-[44px] leading-none text-cocoa">{tr("yourOrder")}</h2>
          <Button variant="secondary" size="icon" onClick={() => s.setCartOpen(false)} aria-label={tr("back")}>
            <X className="size-7" />
          </Button>
        </div>

        <div className="kiosk-scroll min-h-0 flex-1 overflow-y-auto px-10">
          {s.cart.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-serif text-[32px] text-cocoa">{tr("empty")}</p>
              <p className="mt-2 text-[18px] text-cocoa-3">{tr("emptySub")}</p>
            </div>
          ) : (
            s.cart.map((l) => {
              const p = getProduct(l.productId)!;
              const ml = modsLabel(l, lang);
              return (
                <div key={l.key} className="anim-fade-up flex items-center gap-5 border-b border-line py-4">
                  <ProductImage src={p.image} alt="" className="h-24 w-24 shrink-0 rounded-[22px]" />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[19px] font-bold leading-tight text-cocoa">{p.name[lang]}</p>
                    {ml && <p className="mt-1 text-[14px] text-cocoa-3">{ml}</p>}
                    <p className="mt-1.5 text-[18px] font-extrabold tabular-nums text-gold-deep">{price(l.unitPrice * l.qty)}</p>
                  </div>
                  <div className="w-[152px]">
                    <Stepper
                      size="sm"
                      qty={l.qty}
                      onDec={() => {
                        s.setQty(l.key, l.qty - 1);
                        play("remove");
                      }}
                      onInc={() => {
                        s.setQty(l.key, l.qty + 1);
                        play("add");
                      }}
                    />
                  </div>
                </div>
              );
            })
          )}

          {up.items.length > 0 && (
            <div className="py-6">
              <h3 className="text-[14px] font-extrabold uppercase tracking-[0.25em] text-gold-deep">✦ {upTitle}</h3>
              <div className="kiosk-scroll -mx-10 mt-3 flex gap-3 overflow-x-auto px-10 pb-2">
                {up.items.map((p, i) => (
                  <UpsellItem key={p.id} id={p.id} index={i} />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-line px-10 pb-8 pt-5">
          <div className="flex items-baseline justify-between">
            <span className="text-[18px] font-semibold text-cocoa-3">
              {tr("total")} · {tt.count} {tr("items")}
            </span>
            <span key={tt.subtotal} className="anim-pop text-[34px] font-extrabold tabular-nums text-cocoa">
              {price(tt.subtotal)}
            </span>
          </div>
          <Button
            size="lg"
            data-demo="to-loyalty"
            disabled={!tt.count}
            onClick={() => {
              play("click");
              s.goto("loyalty");
            }}
            className="mt-5 w-full"
          >
            {tr("checkout")} →
          </Button>
        </div>
      </div>
    </div>
  );
}
