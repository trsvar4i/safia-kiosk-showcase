"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { useSceneStore } from "@/store/useSceneStore";
import { useKioskStore } from "@/store/useKioskStore";
import { KioskModel, SCREEN_H, SCREEN_W, SCREEN_Y } from "./KioskModel";

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Точка фокуса финального кадра: чуть ниже центра экрана, чтобы были видны модули под ним. */
const FOCUS_Y = SCREEN_Y - 0.12;
const ORIGIN = new THREE.Vector3(0, 1.3, 0);

/** Хореография камеры: общий план → включение → наезд на экран. */
function CameraRig() {
  const { camera, size } = useThree();
  const look = useRef(new THREE.Vector3(0, 1.3, 0));
  const tmpPos = useRef(new THREE.Vector3());
  const tmpLook = useRef(new THREE.Vector3());

  useFrame((state, dt) => {
    const p = useSceneStore.getState().progress;
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;

    // Финальная дистанция: экран + полка модулей помещаются по высоте
    const vFov = THREE.MathUtils.degToRad(cam.fov);
    const frameH = SCREEN_H + 0.74; // экран + фирменная шапка + полка модулей + место под HUD
    let dist = frameH / 0.92 / 2 / Math.tan(vFov / 2);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    // Портрет (телефон, планшет): экран занимает почти всю ширину — так удобнее нажимать
    const portrait = aspect < 0.85;
    const frameW = portrait ? SCREEN_W + 0.1 : 1.0;
    dist = Math.max(dist, frameW / 2 / Math.tan(hFov / 2));

    const a = smooth(0, 0.35, p); // облёт
    const b = smooth(0.45, 1, p); // наезд
    const pointer = state.pointer;

    // На узком экране общий план отодвигаем, чтобы стойка целиком помещалась по ширине
    const back = portrait ? THREE.MathUtils.clamp(0.62 / aspect, 1.35, 1.9) : 1;
    const start = new THREE.Vector3(2.4, 2.3, 5.4).sub(ORIGIN).multiplyScalar(back).add(ORIGIN);
    const mid = new THREE.Vector3(0.9, 1.75, 4.2).sub(ORIGIN).multiplyScalar(Math.max(1, back * 0.9)).add(ORIGIN);
    const end = new THREE.Vector3(0, FOCUS_Y, 0.02 + dist);
    tmpPos.current.copy(start).lerp(mid, a).lerp(end, b);
    // лёгкий параллакс от курсора до фиксации экрана
    tmpPos.current.x += pointer.x * 0.12 * (1 - b);
    tmpPos.current.y += pointer.y * 0.06 * (1 - b);

    // На портрете взгляд выше центра — стойка опускается вниз кадра, сверху остаётся место под текст
    const lift = portrait ? 1.05 * (1 - b) : 0;
    // Альбомный планшет / узкий ноутбук: взгляд левее — стойка уходит вправо и не перекрывает заголовок слева
    const side = !portrait ? THREE.MathUtils.clamp((1.62 - aspect) * 1.6, 0, 0.55) * (1 - b) : 0;
    tmpLook.current.set(-side, THREE.MathUtils.lerp(1.3, FOCUS_Y, smooth(0.2, 1, p)) + lift, 0);
    cam.position.x = THREE.MathUtils.damp(cam.position.x, tmpPos.current.x, 6, dt);
    cam.position.y = THREE.MathUtils.damp(cam.position.y, tmpPos.current.y, 6, dt);
    cam.position.z = THREE.MathUtils.damp(cam.position.z, tmpPos.current.z, 6, dt);
    look.current.lerp(tmpLook.current, 1 - Math.exp(-6 * dt));
    cam.lookAt(look.current);
  });
  return null;
}

function Lights() {
  const key = useRef<THREE.SpotLight>(null);
  useFrame(() => {
    const p = useSceneStore.getState().progress;
    if (key.current) key.current.intensity = 18 + 40 * smooth(0.3, 0.5, p);
  });
  return (
    <>
      <ambientLight intensity={0.45} color="#fff6ea" />
      <spotLight ref={key} position={[3, 5, 4]} angle={0.45} penumbra={0.9} intensity={18} color="#ffe3bd" />
      <pointLight position={[-3, 2.5, -2]} intensity={5} color="#eab3bd" />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.5} color="#ffffff" position={[0, 4, 3]} scale={[6, 2, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#f4ecd1" position={[-4, 2, 0]} rotation-y={Math.PI / 2} scale={[4, 3, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#fbe3e7" position={[4, 1, -2]} rotation-y={-Math.PI / 2} scale={[4, 3, 1]} />
        <Lightformer form="ring" intensity={1.5} color="#dcc38b" position={[0, 1, -5]} scale={3} />
      </Environment>
    </>
  );
}

/**
 * Свой ритм кадров: пока что-то меняется (прокрутка, демо, нажатия на кассе, мышь) — 60 к/с,
 * в покое — 30 к/с: подсветка «дышит» так же плавно, а видеокарта и батарея отдыхают вдвое.
 */
function FrameDriver() {
  const advance = useThree((s) => s.advance);
  useEffect(() => {
    let busyUntil = 0;
    const bump = () => (busyUntil = performance.now() + 1200);
    const unsubs = [useSceneStore.subscribe(bump), useKioskStore.subscribe(bump)];
    window.addEventListener("pointermove", bump, { passive: true });
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const busy = now < busyUntil || useSceneStore.getState().demoRunning;
      if (!busy && now - last < 32) return;
      last = now;
      advance(now);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      unsubs.forEach((u) => u());
      window.removeEventListener("pointermove", bump);
    };
  }, [advance]);
  return null;
}

/**
 * Мягкая тень под стойкой: рисуется не каждый кадр, а ~12 раз за весь облёт камеры.
 * Смена шага перерисовывает только этот компонент — ContactShadows рисует тень заново один кадр.
 * Шаг хранится здесь, а не в KioskStage, иначе перерисовывалась бы вся сцена с картой отражений.
 */
function StepShadows() {
  const step = useSceneStore((s) => Math.round(Math.min(s.progress, 0.9) * 12));
  return <ContactShadows userData={{ step }} frames={1} resolution={256} position={[0, 0, 0]} opacity={0.5} scale={5} blur={2.6} far={2.5} color="#5a4232" />;
}

export function KioskStage() {
  // В полноэкранном режиме сцена скрыта — не тратим GPU, чтобы касса откликалась мгновенно
  // и когда страница прокручена к блоку для бизнеса — сцены не видно, кадры не рисуем
  const hidden = useSceneStore((s) => s.mode === "fullscreen" || s.pastStage);
  // Плотность пикселей: на телефонах 1, на ПК до 1.5; если FPS проседает — снижаем до 1
  // Бюджет пикселей вместо фиксированной плотности: на большом Retina-мониторе окно в 2–4 раза больше,
  // и при той же плотности видеокарта рисует в 2–4 раза больше пикселей. Держим ~2 млн пикселей на кадр.
  // Если FPS всё равно проседает, качество снижается ступенями (quality 1 → 0.5), а при запасе — возвращается.
  const [quality, setQuality] = useState(1);
  const [budgetDpr, setBudgetDpr] = useState(1);
  useEffect(() => {
    const calc = () => {
      const px = window.innerWidth * window.innerHeight;
      const cap = window.innerWidth < 768 ? 1 : 1.5;
      setBudgetDpr(Math.max(0.6, Math.min(cap, window.devicePixelRatio, Math.sqrt(2_000_000 / px))));
    };
    calc();
    window.addEventListener("resize", calc);
    return () => window.removeEventListener("resize", calc);
  }, []);
  const dpr = Math.max(0.5, budgetDpr * quality);
  return (
    <Canvas
      frameloop="never"
      dpr={dpr}
      camera={{ fov: 32, position: [2.4, 2.3, 5.4], near: 0.05, far: 50 }}
      gl={{ antialias: typeof window !== "undefined" && window.devicePixelRatio < 1.5, alpha: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping }}
      style={{ position: "absolute", inset: 0 }}
    >
      <Suspense fallback={null}>
        {!hidden && <FrameDriver />}
        <CameraRig />
        <Lights />
        <KioskModel />
        <PerformanceMonitor
          bounds={() => [45, 58]}
          flipflops={4}
          onDecline={() => setQuality((q) => Math.max(0.5, Math.round((q - 0.15) * 100) / 100))}
          onIncline={() => setQuality((q) => Math.min(1, Math.round((q + 0.1) * 100) / 100))}
        />
        <StepShadows />
      </Suspense>
    </Canvas>
  );
}
