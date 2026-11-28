"use client";
import { useEffect, useRef, useState } from "react";
import { getProduct, modGroupsFor, modifiers, type ModGroupKey } from "@/lib/catalog";
import { modsPrice, useKioskStore, type Mods } from "@/store/useKioskStore";
import { play } from "@/lib/sound";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductImage, Stepper, useT } from "./ui";
import { flyToCart } from "./flyToCart";

const defaultMods = (): Mods => ({ size: "s", milk: "regular", syrup: "none", extras: [] });

export function ProductModal() {
  const { lang, tr, price } = useT();
  const id = useKioskStore((s) => s.openProductId);
  const close = useKioskStore((s) => s.openProduct);
  const add = useKioskStore((s) => s.add);
  const p = id ? getProduct(id) : undefined;
  const [qty, setQty] = useState(1);
  const [mods, setMods] = useState<Mods>(defaultMods);
  const [closing, setClosing] = useState(false);
  const imgRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQty(1);
    setMods(defaultMods());
    setClosing(false);
  }, [id]);

  if (!p) return null;
  const groups = modGroupsFor(p);
  const withMods = groups.length > 0;
  // в заказ попадают только группы, доступные этому напитку
  const chosen: Mods = {
    size: groups.includes("size") ? mods.size : undefined,
    milk: groups.includes("milk") ? mods.milk : undefined,
    syrup: groups.includes("syrup") ? mods.syrup : undefined,
    extras: groups.includes("extras") ? mods.extras : [],
  };
  const unit = p.price + modsPrice(chosen);

  const dismiss = () => {
    setClosing(true);
    setTimeout(() => close(null), 260);
  };

  const confirm = () => {
    add(p.id, withMods ? chosen : {}, qty);
    play("add");
    flyToCart(imgRef.current);
    setTimeout(dismiss, 60);
  };

  const groupTitle: Record<ModGroupKey, Parameters<typeof tr>[0]> = { size: "size", milk: "milk", syrup: "syrup", extras: "extras" };

  return (
    <div className={`absolute inset-0 z-40 flex flex-col justify-end transition-opacity duration-300 ${closing ? "opacity-0" : "opacity-100"}`}>
      <div className="absolute inset-0 bg-cocoa/55 backdrop-blur-[3px]" onClick={dismiss} />
      <div
        className={`relative flex max-h-[92%] flex-col overflow-hidden rounded-t-[44px] bg-paper ${closing ? "" : "anim-slide-up"}`}
        style={closing ? { transform: "translateY(30%)", transition: "transform 260ms ease-in" } : undefined}
      >
        <Button variant="outline" size="icon" onClick={dismiss} aria-label={tr("back")} className="absolute right-6 top-6 z-10 shadow-lg">
          <X className="size-7" />
        </Button>
        <div className="kiosk-scroll overflow-y-auto">
          <div ref={imgRef}>
            <ProductImage src={p.image} alt={p.name[lang]} className="aspect-[4/3] w-full" />
          </div>
          <div className="px-10 pb-6 pt-8">
            <h2 className="font-serif text-[42px] leading-[1.05] text-cocoa">{p.name[lang]}</h2>
            <p className="mt-3 text-[28px] font-extrabold tabular-nums text-gold-deep">{price(p.price)}</p>
            {p.description[lang] && (
              <div className="mt-6">
                <h4 className="text-[13px] font-extrabold uppercase tracking-[0.25em] text-cocoa-3">{tr("composition")}</h4>
                <p className="mt-2 whitespace-pre-line text-[19px] leading-relaxed text-cocoa-2">{p.description[lang]}</p>
              </div>
            )}

            {withMods &&
              groups.map((g) => {
                const group = modifiers[g];
                return (
                  <div key={g} className="mt-8">
                    <h4 className="text-[13px] font-extrabold uppercase tracking-[0.25em] text-cocoa-3">{tr(groupTitle[g])}</h4>
                    <div className="mt-3 flex flex-wrap gap-2.5">
                      {group.options.map((o) => {
                        const on = g === "extras" ? mods.extras?.includes(o.id) : mods[g as "size"] === o.id;
                        return (
                          <button
                            key={o.id}
                            data-tap
                            data-demo={`mod-${g}-${o.id}`}
                            onClick={() => {
                              play("click");
                              setMods((m) =>
                                g === "extras"
                                  ? { ...m, extras: on ? m.extras!.filter((x) => x !== o.id) : [...(m.extras ?? []), o.id] }
                                  : { ...m, [g]: o.id },
                              );
                            }}
                            className={`press flex min-h-14 items-center rounded-full border-2 px-6 text-[18px] font-bold transition-all duration-200 ${
                              on ? "border-cocoa bg-cocoa text-cream" : "border-line bg-cream text-cocoa-2"
                            }`}
                          >
                            {o.label[lang]}
                            {o.price > 0 && <span className={`ml-2 text-[14px] ${on ? "text-gold-2" : "text-cocoa-3"}`}>+{price(o.price)}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
        <div className="flex items-center gap-5 border-t border-line bg-paper px-8 py-6">
          <div className="w-[216px]">
            <Stepper size="lg" qty={qty} onDec={() => setQty((q) => Math.max(1, q - 1))} onInc={() => setQty((q) => q + 1)} />
          </div>
          <Button size="lg" data-demo="modal-add" onClick={confirm} className="flex-1 justify-between px-8 text-[21px]">
            <span>{tr("addToCart")}</span>
            <span className="tabular-nums">{price(unit * qty)}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
