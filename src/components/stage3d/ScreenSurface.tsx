"use client";
import { useMemo } from "react";
import { useSceneStore } from "@/store/useSceneStore";
import { KioskApp, KIOSK_H, KIOSK_W } from "@/components/kiosk-ui/KioskApp";
import { screenSlot } from "./screenProjector";
import { smooth } from "./KioskModel";

/**
 * DOM-слой экрана терминала: позиционируется поверх канваса через matrix3d (см. ScreenProjector).
 * Содержит эффект «загрузки» при включении питания.
 */
export function ScreenSurface() {
  // Яркость «включения» квантуется: слой перерисовывается ~30 раз за включение, а не на каждый кадр прокрутки
  const power = useSceneStore((s) => Math.round(smooth(0.32, 0.5, s.progress) * 30) / 30);
  const live = useSceneStore((s) => s.screenLive);
  const app = useMemo(() => <KioskApp interactive={live} />, [live]);
  return (
    <div
      ref={(el) => {
        screenSlot.el = el;
      }}
      className="absolute left-0 top-0 z-[5]"
      // пока касса выключена, экран чёрный — слой с интерфейсом не показываем и браузер его не обрабатывает
      style={{ width: KIOSK_W, height: KIOSK_H, transformOrigin: "0 0", visibility: "hidden", willChange: "transform", opacity: power > 0 ? 1 : 0, contentVisibility: power > 0 ? "visible" : "hidden" }}
    >
      <div className="relative h-full w-full overflow-hidden rounded-[6px]">
        <div style={{ filter: power < 1 ? `brightness(${0.15 + 0.85 * power}) saturate(${0.4 + 0.6 * power})` : undefined }}>
          {app}
        </div>
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: "#030202", opacity: 1 - power, transition: "opacity 120ms linear" }}
        />
        {/* блик стекла */}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,rgba(255,255,255,0.10)_0%,transparent_28%,transparent_70%,rgba(255,255,255,0.04)_100%)]" />
        {power > 0 && power < 1 && (
          <div
            className="pointer-events-none absolute inset-x-0 h-[3px]"
            style={{
              top: `${power * 100}%`,
              background: "linear-gradient(90deg, transparent, #e0c28c, transparent)",
              boxShadow: "0 0 30px 8px rgba(224,194,140,.5)",
            }}
          />
        )}
      </div>
    </div>
  );
}
