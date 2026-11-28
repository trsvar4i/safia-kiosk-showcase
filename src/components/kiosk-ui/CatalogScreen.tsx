"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Plus, Search, ShoppingBag, X } from "lucide-react";
import { categories, hasModifiers, isHit, productsByCategory, searchProducts, type Product } from "@/lib/catalog";
import { totals, useKioskStore } from "@/store/useKioskStore";
import { play } from "@/lib/sound";
import { Button } from "@/components/ui/button";
import { LangSwitch, ProductImage, SafiaLogo, Stepper, useT } from "./ui";
import { flyToCart } from "./flyToCart";

function ProductCard({ p, index }: { p: Product; index: number }) {
  const { lang, tr, price } = useT();
  const add = useKioskStore((s) => s.add);
  const setQty = useKioskStore((s) => s.setQty);
  const openProduct = useKioskStore((s) => s.openProduct);
  const cart = useKioskStore((s) => s.cart);
  const lines = useMemo(() => cart.filter((l) => l.productId === p.id), [cart, p.id]);
  const qty = lines.reduce((a, l) => a + l.qty, 0);
  const imgRef = useRef<HTMLDivElement>(null);
  const withMods = hasModifiers(p);

  const quickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (withMods) return openProduct(p.id);
    add(p.id);
    play("add");
    flyToCart(imgRef.current);
  };

  return (
    <div
      data-tap
      data-demo={`product-${index}`}
      onClick={() => {
        play("click");
        openProduct(p.id);
      }}
      className="press anim-fade-up group relative flex cursor-pointer flex-col rounded-[30px] bg-paper p-3 shadow-[0_2px_0_rgba(43,29,22,0.04),0_18px_40px_-24px_rgba(43,29,22,0.35)]"
      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
    >
      <div ref={imgRef} className="relative">
        <ProductImage src={p.image} alt={p.name[lang]} className="aspect-square w-full rounded-[24px]" />
        {isHit(p) && (
          <span className="absolute left-3 top-3 rounded-full bg-berry px-3 py-1 text-[12px] font-extrabold uppercase tracking-wider text-white">
            Hit
          </span>
        )}
        {qty > 0 && (
          <span className="anim-pop absolute right-3 top-3 flex h-9 min-w-9 items-center justify-center rounded-full bg-gold px-2 text-[16px] font-extrabold text-cocoa shadow-lg">
            {qty}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col px-1.5 pb-1 pt-3">
        <h3 className="line-clamp-2 min-h-[2.5em] text-[18px] font-bold leading-tight text-cocoa">{p.name[lang]}</h3>
        <span className="mt-1.5 text-[19px] font-extrabold tabular-nums text-cocoa">{price(p.price)}</span>
        {/* Действие — отдельной строкой во всю ширину карточки: крупная цель касания, цена не переносится */}
        <div className="mt-auto pt-3" onClick={(e) => e.stopPropagation()}>
          {qty > 0 && !withMods && lines.length === 1 ? (
            <Stepper
              size="sm"
              qty={qty}
              onDec={() => {
                setQty(lines[0].key, qty - 1);
                play("remove");
              }}
              onInc={() => {
                setQty(lines[0].key, qty + 1);
                play("add");
              }}
            />
          ) : (
            <button
              data-tap
              data-demo={`add-${index}`}
              onClick={quickAdd}
              className="press flex h-14 w-full items-center justify-center gap-2 rounded-full bg-cream-2 text-[18px] font-bold text-cocoa transition-colors active:bg-cocoa active:text-cream"
            >
              <Plus className="size-5" strokeWidth={2.6} />
              {withMods ? tr("choose") : tr("add")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function CategoryRail() {
  const { lang } = useT();
  const active = useKioskStore((s) => s.activeCategory) ?? categories[0]?.id;
  const setCategory = useKioskStore((s) => s.setCategory);
  const listRef = useRef<HTMLDivElement>(null);
  const [ind, setInd] = useState({ top: 0, height: 0 });

  useLayoutEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-cat="${active}"]`);
    if (!el) return;
    setInd({ top: el.offsetTop, height: el.offsetHeight });
    el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [active, lang]);

  return (
    <div ref={listRef} className="kiosk-scroll relative h-full w-[176px] shrink-0 overflow-y-auto px-3 pb-32 pt-4">
      <div
        className="absolute left-3 right-3 rounded-[24px] bg-cocoa shadow-[0_12px_30px_-12px_rgba(43,29,22,0.6)] transition-all duration-500 ease-[cubic-bezier(.2,.8,.2,1)]"
        style={{ top: ind.top, height: ind.height }}
      />
      {categories.map((c, i) => {
        const on = c.id === active;
        return (
          <button
            key={c.id}
            data-cat={c.id}
            data-tap
            data-demo={`cat-${i}`}
            onClick={() => {
              play("click");
              setCategory(c.id);
            }}
            className={`press relative z-10 mb-1 flex w-full flex-col items-center gap-2 rounded-[24px] px-2 py-3 text-center transition-colors duration-300 ${
              on ? "text-cream" : "text-cocoa-2"
            }`}
          >
            <ProductImage src={c.image} alt="" className={`h-16 w-16 rounded-full ring-2 transition-all ${on ? "ring-gold" : "ring-transparent"}`} />
            <span className="line-clamp-2 text-[14px] font-bold leading-tight">{c.name[lang]}</span>
          </button>
        );
      })}
    </div>
  );
}

export function CatalogScreen() {
  const { lang, tr, price } = useT();
  const store = useKioskStore();
  const active = store.activeCategory ?? categories[0]?.id;
  const [query, setQuery] = useState("");
  const gridRef = useRef<HTMLDivElement>(null);
  const tt = totals(store);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const list = useMemo(() => (query ? searchProducts(query, lang) : productsByCategory(active)), [query, lang, active]);
  const activeCat = categories.find((c) => c.id === active);

  useEffect(() => {
    gridRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [active, query]);

  return (
    <div className="relative flex h-full flex-col bg-cream">
      {/* Шапка */}
      <header className="flex h-[104px] shrink-0 items-center gap-4 border-b border-line bg-paper px-6">
        <SafiaLogo height={88} />
        <span data-i18n-fade className="rounded-full bg-cream-2 px-4 py-2 text-[15px] font-bold text-cocoa-2">
          {store.orderType === "dine-in" ? tr("dineIn") : tr("takeAway")}
        </span>
        <div className="ml-auto">
          <LangSwitch />
        </div>
        <Button
          variant="secondary"
          size="icon-sm"
          onClick={() => (store.cart.length ? setConfirmCancel(true) : store.reset())}
          aria-label={tr("cancel")}
        >
          <X className="size-6" />
        </Button>
      </header>

      <div data-i18n-fade className="flex min-h-0 flex-1">
        <CategoryRail />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="px-5 pb-2 pt-5">
            <div className="flex h-16 items-center gap-3 rounded-full bg-paper pl-6 pr-2 shadow-[inset_0_0_0_1px_var(--line)]">
              <Search className="size-6 text-cocoa-3" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tr("search")}
                className="h-full flex-1 bg-transparent text-[18px] text-cocoa outline-none placeholder:text-cocoa-3"
              />
              {query && (
                <Button variant="ghost" size="icon-sm" onClick={() => setQuery("")} aria-label="clear">
                  <X className="size-5" />
                </Button>
              )}
            </div>
            <div className="mt-4 flex items-baseline justify-between px-1">
              <h2 key={active + query} className="anim-fade-up font-serif text-[34px] leading-none text-cocoa">
                {query ? `«${query}»` : activeCat?.name[lang]}
              </h2>
              <span className="text-[14px] font-semibold text-cocoa-3">{list.length}</span>
            </div>
          </div>
          <div ref={gridRef} className="kiosk-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-36 pt-2">
            {list.length === 0 ? (
              <p className="mt-24 text-center text-[20px] text-cocoa-3">{tr("nothingFound")}</p>
            ) : (
              <div key={active + query} className="grid grid-cols-2 gap-4">
                {list.map((p, i) => (
                  <ProductCard key={p.id} p={p} index={i} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Нижняя панель корзины */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-cream via-cream/90 to-transparent px-6 pb-6 pt-10">
        <button
          data-tap
          data-demo="open-cart"
          onClick={() => {
            play("click");
            store.setCartOpen(true);
          }}
          className={`press pointer-events-auto flex h-[84px] w-full items-center gap-4 rounded-full pl-3 pr-8 text-left shadow-[0_24px_50px_-18px_rgba(43,29,22,0.65)] transition-colors duration-300 ${
            tt.count ? "bg-cocoa text-cream" : "bg-cocoa/85 text-cream/80"
          }`}
        >
          <span data-cart-target className="relative flex h-[62px] w-[62px] items-center justify-center rounded-full bg-gold text-cocoa">
            <ShoppingBag className="size-7" strokeWidth={2} />
            {tt.count > 0 && (
              <span key={tt.count} className="anim-pop absolute -right-1 -top-1 flex h-7 min-w-7 items-center justify-center rounded-full bg-berry px-1.5 text-[14px] font-extrabold text-white">
                {tt.count}
              </span>
            )}
          </span>
          <span data-i18n-fade className="flex flex-col">
            <span className="text-[14px] font-semibold uppercase tracking-widest text-cream/60">{tr("yourOrder")}</span>
            <span className="text-[24px] font-extrabold tabular-nums">{tt.count ? price(tt.subtotal) : tr("empty")}</span>
          </span>
          <span data-i18n-fade className="ml-auto text-[22px] font-bold">
            {tr("checkout")} →
          </span>
        </button>
      </div>

      {confirmCancel && (
        <div className="anim-fade-up absolute inset-0 z-50 flex items-center justify-center bg-cocoa/55 p-12 backdrop-blur-sm">
          <div className="w-full rounded-[36px] bg-paper p-10 text-center">
            <p className="font-serif text-[34px] leading-tight text-cocoa">{tr("cancelConfirm")}</p>
            <div className="mt-8 grid grid-cols-2 gap-4">
              <Button variant="secondary" onClick={() => setConfirmCancel(false)}>
                {tr("no")}
              </Button>
              <Button variant="destructive" onClick={() => store.reset()}>
                {tr("yes")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
