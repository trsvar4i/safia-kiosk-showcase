"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { catalog } from "@/lib/catalog";
import { asset } from "@/lib/utils";
import { useKioskStore } from "@/store/useKioskStore";
import { useSceneStore } from "@/store/useSceneStore";
import { kioskBounds } from "@/components/stage3d/screenProjector";

type Kind = "left" | "right" | "top" | "bottom";
type Zone = { kind: Kind; x: number; y: number; w: number; h: number };

const band = (p: number, a: number, b: number, fade = 0.06) =>
  Math.min(1, Math.max(0, Math.min((p - a) / fade + 1, (b - p) / fade + 1)));
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Нижний запас под плавающую панель управления. */
const HUD = 84;
/** Минимальная ширина колонки текста сбоку от стойки. */
const MIN_SIDE = 300;

/** Самая большая свободная от стойки зона экрана: сбоку, если там хватает ширины, иначе сверху или снизу. */
function freeZone(): Zone | null {
  const k = kioskBounds;
  if (!k.ready || !k.vw) return null;
  const { vw, vh } = k;
  const m = clamp(vw * 0.05, 16, 80); // поле от края экрана
  const g = clamp(vw * 0.025, 14, 40); // зазор до стойки
  const left = k.l - g - m;
  const right = vw - m - (k.r + g);
  if (Math.max(left, right) >= MIN_SIDE) {
    // слева — привычное место подписи; уходим вправо, только если слева тесно
    const onLeft = left >= 360 || left >= right;
    const free = onLeft ? left : right;
    const w = Math.min(560, free);
    const x = onLeft ? m + (free - w) / 2 : k.r + g + (free - w) / 2;
    const y = clamp(vh * 0.08, 16, 72);
    return { kind: onLeft ? "left" : "right", x, y, w, h: vh - y - HUD };
  }
  const top = k.t - g - 12;
  const bottom = vh - HUD - (k.b + g);
  const x = m;
  const w = vw - 2 * m;
  return top >= bottom ? { kind: "top", x, y: 12, w, h: Math.max(0, top) } : { kind: "bottom", x, y: k.b + g, w, h: Math.max(0, bottom) };
}

/** Следит за положением стойки и отдаёт свободную зону; обновляет стейт, только когда зона заметно сдвинулась. */
function useFreeZone() {
  const [zone, setZone] = useState<Zone | null>(null);
  useEffect(() => {
    let raf = 0;
    let last: Zone | null = null;
    const loop = () => {
      const z = freeZone();
      if (z && (!last || z.kind !== last.kind || Math.abs(z.x - last.x) + Math.abs(z.y - last.y) + Math.abs(z.w - last.w) + Math.abs(z.h - last.h) > 6)) {
        last = z;
        setZone(z);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return zone;
}

/**
 * Подпись в свободной зоне. Шрифт масштабируется от ширины зоны (cqw).
 * Если текст не помещается по высоте — превращается в карточку с подложкой над панелью внизу,
 * чтобы оставаться читаемым поверх стойки.
 */
function Story({ zone, opacity, children }: { zone: Zone; opacity: number; children: React.ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [card, setCard] = useState(false);
  const visible = opacity > 0.001;

  useLayoutEffect(() => {
    if (!visible) return;
    setCard(false);
  }, [zone, visible]);
  useLayoutEffect(() => {
    if (!visible || card || !inner.current) return;
    if (inner.current.offsetHeight > zone.h || zone.w < 220) setCard(true);
  }, [zone, card, visible]);

  if (!visible) return null;
  const align = card || zone.kind === "top" || zone.kind === "bottom" ? "center" : zone.kind === "right" ? "right" : "left";

  if (card) {
    return (
      <div className="absolute inset-x-3 flex justify-center" style={{ bottom: HUD, opacity }}>
        <div className="@container w-full max-w-[560px] rounded-[24px] bg-white/92 p-5 text-center shadow-[0_20px_50px_-24px_rgba(132,96,75,0.5)]">
          {children}
        </div>
      </div>
    );
  }
  return (
    <div
      className="absolute flex flex-col"
      style={{
        // размер шрифта считается и от ширины (cqw), и от высоты (cqh) свободной зоны
        containerType: "size",
        left: zone.x,
        top: zone.y,
        width: zone.w,
        height: zone.h,
        opacity,
        justifyContent: zone.kind === "top" ? "flex-end" : zone.kind === "bottom" ? "flex-start" : "center",
        textAlign: align,
      }}
    >
      <div ref={inner} className={align === "center" ? "[&_img]:mx-auto" : align === "right" ? "[&_img]:ml-auto" : ""}>
        {children}
      </div>
    </div>
  );
}

export function StoryOverlays() {
  const lang = useKioskStore((s) => s.lang);
  // прогресс с шагом 0.4% — подписи плавно гаснут, но не перерисовываются на каждый пиксель прокрутки
  const p = useSceneStore((s) => Math.round(s.progress * 250) / 250);
  const zone = useFreeZone();
  const synced = new Date(catalog.syncedAt).toLocaleDateString("ru-RU");
  if (!zone) return null;

  const kicker = "text-[clamp(10px,2.4cqw,13px)] font-bold uppercase tracking-[0.3em] text-gold-deep text-balance";
  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      <Story zone={zone} opacity={band(p, 0, 0.2)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={asset("/brand/safia-logo.png")}
          alt="Safia café & bakery"
          className="mb-[clamp(8px,min(4cqw,3cqh),32px)] block h-[clamp(56px,min(26cqw,30cqh),170px)] w-auto"
          draggable={false}
        />
        <p className={kicker}>{t(lang, "heroKicker")}</p>
        <h1 className="mt-[clamp(8px,2.5cqw,20px)] font-serif text-[clamp(26px,min(9.5cqw,10cqh),76px)] leading-[1.03] text-cocoa text-balance">
          {t(lang, "heroTitle")}
        </h1>
        <p className="bounce-hint mt-[clamp(10px,min(5cqw,4cqh),40px)] text-[clamp(11px,2.4cqw,14px)] uppercase tracking-[0.3em] text-cocoa-3">
          ↓ {t(lang, "heroScroll")}
        </p>
      </Story>

      <Story zone={zone} opacity={band(p, 0.36, 0.56)}>
        <p className={kicker}>
          <span className="text-rose-deep">●</span> {t(lang, "powerOn")}
        </p>
        <p className="mt-[clamp(8px,2.5cqw,16px)] font-serif text-[clamp(21px,min(7cqw,11cqh),46px)] leading-tight text-cocoa text-balance">
          {t(lang, "powerOnSub")}
        </p>
      </Story>

      <Story zone={zone} opacity={band(p, 0.64, 0.84)}>
        <p className="font-serif text-[clamp(21px,min(7.5cqw,11cqh),46px)] leading-tight text-cocoa text-balance">{t(lang, "focusTitle")}</p>
        <p className="mt-[clamp(6px,2cqw,12px)] text-[clamp(13px,3.2cqw,16px)] text-cocoa-3 text-balance">{t(lang, "focusSub")}</p>
        <p className="mt-[clamp(10px,3.5cqw,24px)] text-[clamp(28px,min(10cqw,13cqh),48px)] font-extrabold text-gold-deep">
          {catalog.products.length}{" "}
          <span className="text-[clamp(13px,3.2cqw,16px)] font-semibold text-cocoa-3">
            / {catalog.categories.length} cat. · {synced}
          </span>
        </p>
      </Story>
    </div>
  );
}
