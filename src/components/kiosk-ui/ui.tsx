"use client";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { LANGS, formatPrice, t, type DictKey, type Lang } from "@/i18n";
import { useKioskStore } from "@/store/useKioskStore";
import { play } from "@/lib/sound";
import { asset, cn } from "@/lib/utils";
import { ButtonGroup } from "@/components/ui/button-group";

export const useT = () => {
  const lang = useKioskStore((s) => s.lang);
  return { lang, tr: (k: DictKey) => t(lang, k), price: (v: number) => formatPrice(v, lang) };
};

let switching = false;
/**
 * Плавная смена языка: блоки с data-i18n-fade мягко гаснут, текст меняется, блоки проявляются.
 * Стейт (корзина, прокрутка, поиск) не перемонтируется.
 */
export function switchLang(l: Lang, from?: Element | null) {
  const { lang, setLang } = useKioskStore.getState();
  if (lang === l || switching) return;
  const root = from?.closest("[data-kiosk-root]") ?? document.querySelector("[data-kiosk-root]");
  const els = root ? Array.from(root.querySelectorAll<HTMLElement>("[data-i18n-fade]")) : [];
  if (!els.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setLang(l);
  switching = true;
  const hidden = { opacity: 0, filter: "blur(6px)", transform: "translateY(4px)" };
  const shown = { opacity: 1, filter: "blur(0px)", transform: "none" };
  const outs = els.map((el) => el.animate([shown, hidden], { duration: 170, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" }));
  Promise.all(outs.map((a) => a.finished)).then(() => {
    setLang(l);
    requestAnimationFrame(() => {
      els.forEach((el, i) => {
        el.animate([hidden, shown], { duration: 340, delay: i * 25, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
      });
      outs.forEach((a) => a.cancel());
      switching = false;
    });
  });
}

/** Переключатель языка: сегменты из ButtonGroup (aliakseych/components) и скользящий индикатор. */
export function LangSwitch({ tone = "light", size = "md", full = false }: { tone?: "light" | "dark"; size?: "md" | "lg"; full?: boolean }) {
  const lang = useKioskStore((s) => s.lang);
  const ref = useRef<HTMLDivElement>(null);
  const [ind, setInd] = useState({ left: 0, width: 0 });
  useLayoutEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>(`[data-lang="${lang}"]`);
    if (el) setInd({ left: el.offsetLeft, width: el.offsetWidth });
  }, [lang]);
  const dark = tone === "dark";
  return (
    <ButtonGroup
      ref={ref}
      orientation={null}
      aria-label="Language"
      className={cn("relative rounded-full p-1.5", dark ? "bg-[#3b2a21]" : "bg-cream-2", full && "w-full")}
    >
      <span
        aria-hidden
        className={cn(
          "absolute bottom-1.5 top-1.5 rounded-full transition-all duration-500 ease-[cubic-bezier(.2,.8,.2,1)]",
          dark ? "bg-gold" : "bg-cocoa",
        )}
        style={ind}
      />
      {LANGS.map((l) => {
        const on = l === lang;
        return (
          <button
            key={l}
            data-lang={l}
            data-tap
            data-demo={`lang-${l}`}
            aria-pressed={on}
            onClick={(e) => {
              play("click");
              switchLang(l, e.currentTarget);
            }}
            className={cn(
              "press relative z-10 flex items-center justify-center gap-2 rounded-full font-bold transition-colors duration-300",
              size === "lg" ? "h-[68px] px-7 text-[20px]" : "h-12 px-4 text-[15px]",
              full && "flex-1",
              on ? (dark ? "text-cocoa" : "text-cream") : dark ? "text-cream/70" : "text-cocoa-3",
            )}
          >
            {size === "lg" ? (
              <>
                <span className="text-[13px] font-extrabold uppercase tracking-widest opacity-60">{l}</span>
                {t(l, "langName")}
              </>
            ) : (
              <span className="uppercase tracking-wider">{l}</span>
            )}
          </button>
        );
      })}
    </ButtonGroup>
  );
}

/** Фирменный логотип Safia (девочка + надпись). light — кремовая надпись для тёмных фонов. */
export function SafiaLogo({ className = "", light = false, height = 80 }: { className?: string; light?: boolean; height?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={asset(light ? "/brand/safia-logo-light.png" : "/brand/safia-logo.png")}
      alt="Safia café & bakery"
      draggable={false}
      style={{ height, width: "auto" }}
      className={`select-none ${className}`}
    />
  );
}

/** Картинка товара с шиммером, пока грузится, и мягким fallback. */
export function ProductImage({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <div className={`relative overflow-hidden bg-cream-2 ${className}`}>
      {!loaded && !failed && <div className="shimmer absolute inset-0" />}
      {failed ? (
        <div className="absolute inset-0 flex items-center justify-center font-serif text-4xl italic text-gold/60">S</div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
        />
      )}
    </div>
  );
}

/** Псевдо-QR (детерминированный узор) для экранов лояльности и оплаты. */
export function QrArt({ seed = "safia", size = 200, accent = "#2b1d16" }: { seed?: string; size?: number; accent?: string }) {
  const cells = useMemo(() => {
    const n = 25;
    let h = 0;
    for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => ((h = (h * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const out: [number, number][] = [];
    const finder = (x: number, y: number) =>
      (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!finder(x, y) && rnd() > 0.52) out.push([x, y]);
    return { n, out };
  }, [seed]);
  const c = size / cells.n;
  const Finder = ({ x, y }: { x: number; y: number }) => (
    <g>
      <rect x={x * c} y={y * c} width={7 * c} height={7 * c} rx={c * 1.6} fill={accent} />
      <rect x={(x + 1) * c} y={(y + 1) * c} width={5 * c} height={5 * c} rx={c * 1.1} fill="#fff" />
      <rect x={(x + 2) * c} y={(y + 2) * c} width={3 * c} height={3 * c} rx={c * 0.7} fill={accent} />
    </g>
  );
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <rect width={size} height={size} fill="#fff" />
      {cells.out.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x * c + c * 0.08} y={y * c + c * 0.08} width={c * 0.84} height={c * 0.84} rx={c * 0.25} fill={accent} />
      ))}
      <Finder x={0} y={0} />
      <Finder x={cells.n - 7} y={0} />
      <Finder x={0} y={cells.n - 7} />
    </svg>
  );
}

export function Stepper({
  qty,
  onDec,
  onInc,
  size = "md",
  demo,
}: {
  qty: number;
  onDec: () => void;
  onInc: () => void;
  size?: "sm" | "md" | "lg";
  demo?: string;
}) {
  // sm 56 px — минимальная цель касания на кассе; lg 72 px — в карточке товара
  const h = size === "lg" ? "h-[72px] text-[26px]" : size === "sm" ? "h-14 text-[19px]" : "h-16 text-[22px]";
  const b = size === "lg" ? "w-[72px]" : size === "sm" ? "w-14" : "w-16";
  return (
    <div className={`anim-pop flex items-center justify-between rounded-full bg-cocoa text-cream ${h}`}>
      <button data-tap aria-label="−" className={`press flex h-full ${b} items-center justify-center rounded-full`} onClick={onDec}>
        <Minus className="size-[1.05em]" strokeWidth={2.6} />
      </button>
      <span key={qty} className="anim-pop min-w-[1.6em] text-center font-bold tabular-nums">
        {qty}
      </span>
      <button data-tap data-demo={demo} aria-label="+" className={`press flex h-full ${b} items-center justify-center rounded-full`} onClick={onInc}>
        <Plus className="size-[1.05em]" strokeWidth={2.6} />
      </button>
    </div>
  );
}

export function PayLogo({ id, className = "" }: { id: string; className?: string }) {
  const map: Record<string, { bg: string; fg: string; label: string }> = {
    uzcard: { bg: "#1b4f9c", fg: "#fff", label: "UZCARD" },
    humo: { bg: "#e9b44c", fg: "#1a1a1a", label: "HUMO" },
    visa: { bg: "#1a1f71", fg: "#fff", label: "VISA" },
    mc: { bg: "#111", fg: "#fff", label: "MC" },
    payme: { bg: "#33cccc", fg: "#fff", label: "Payme" },
    click: { bg: "#0b6cf2", fg: "#fff", label: "Click" },
    uzum: { bg: "#7000ff", fg: "#fff", label: "Uzum" },
  };
  const m = map[id];
  return (
    <span
      className={`inline-flex items-center justify-center rounded-lg px-2.5 py-1 text-[13px] font-extrabold tracking-wide ${className}`}
      style={{ background: m.bg, color: m.fg }}
    >
      {m.label}
    </span>
  );
}
