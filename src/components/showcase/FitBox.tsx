"use client";
import { useEffect, useRef, useState } from "react";

/** Масштабирует контент фиксированного размера (w×h) под контейнер, сохраняя пропорции. */
export function FitBox({ w, h, children, pad = 0.94 }: { w: number; h: number; children: React.ReactNode; pad?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      setScale(Math.min(width / w, height / h) * pad);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, h, pad]);
  return (
    <div ref={ref} className="relative flex h-full w-full items-center justify-center">
      <div style={{ width: w * scale, height: h * scale }} className="relative">
        <div style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: "0 0" }}>{children}</div>
      </div>
    </div>
  );
}
