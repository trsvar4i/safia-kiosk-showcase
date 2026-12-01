"use client";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { asset } from "@/lib/utils";
import { useKioskStore } from "@/store/useKioskStore";
import { useSceneStore } from "@/store/useSceneStore";
import { KIOSK_H, KIOSK_W } from "@/components/kiosk-ui/KioskApp";
import { quadToMatrix3d, screenSlot } from "./screenProjector";

/** Размер экрана в мировых единицах (9:16). 1 CSS px = 0.001 ед. */
export const SCREEN_W = 0.72;
export const SCREEN_H = 1.28;
export const SCREEN_Y = 1.84;
/** Длина бумажного чека, выезжающего из слота на передней грани полки. */
const PAPER_LEN = 0.18;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/**
 * Фирменные текстуры Safia: полный логотип (колонна), девочка (бок колонны)
 * и надпись «Safia café & bakery» — нижняя часть того же логотипа (шапка над экраном).
 */
function useBrandTextures() {
  const [logo, girl] = useTexture([asset("/brand/safia-logo.png"), asset("/brand/safia-girl.png")]);
  const wordmark = useMemo(() => {
    const w = logo.clone();
    w.repeat.set(1, WORDMARK_FRAC);
    w.offset.set(0, 0);
    w.needsUpdate = true;
    return w;
  }, [logo]);
  for (const t of [logo, girl, wordmark]) {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
  }
  return { logo, girl, wordmark };
}
const LOGO_ASPECT = 376 / 516;
const GIRL_ASPECT = 329 / 324;
/** Доля высоты логотипа, занятая надписью (снизу). */
const WORDMARK_FRAC = 0.42;
const WORDMARK_ASPECT = 376 / (516 * WORDMARK_FRAC);

/** Плоская фигура «скруглённый прямоугольник» для рамки экрана и панелей. */
function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return new THREE.ShapeGeometry(s, 12);
}

/** Корпус головы: чуть выше прежнего, чтобы над экраном поместилась фирменная надпись. */
const HEAD_H = 1.9;
const HEAD_Y = 1.81;

export function KioskModel() {
  const group = useRef<THREE.Group>(null);
  const ledMat = useRef<THREE.MeshStandardMaterial>(null);
  const screenGlow = useRef<THREE.MeshBasicMaterial>(null);
  const laserMat = useRef<THREE.MeshBasicMaterial>(null);
  const laserBeam = useRef<THREE.Mesh>(null);
  const nfcMat = useRef<THREE.MeshStandardMaterial>(null);
  const nfcLeds = useRef<THREE.MeshBasicMaterial[]>([]);
  const card = useRef<THREE.Group>(null);
  const phone = useRef<THREE.Group>(null);
  const paper = useRef<THREE.Mesh>(null);
  const printStart = useRef<number | null>(null);
  const { logo, girl, wordmark } = useBrandTextures();

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const p = useSceneStore.getState().progress;
    const k = useKioskStore.getState();
    const power = smooth(0.3, 0.45, p);

    // Лёгкий разворот терминала к камере по мере скролла
    if (group.current) {
      group.current.rotation.y = THREE.MathUtils.lerp(-0.55, 0, smooth(0.0, 0.9, p)) + Math.sin(t * 0.4) * 0.01 * (1 - p);
    }
    // LED-рамка
    if (ledMat.current) {
      const breathe = 0.75 + Math.sin(t * 1.6) * 0.25;
      ledMat.current.emissiveIntensity = power * 2.4 * breathe + (power > 0 && power < 1 ? Math.random() * 0.6 * (1 - power) : 0);
    }
    if (screenGlow.current) screenGlow.current.opacity = power * 0.35;

    // QR-сканер: лазер на шаге лояльности / QR-оплаты
    const scanning =
      (k.step === "loyalty" && k.loyalty === "scanning") || (k.step === "payment" && k.payMethod !== "card" && k.payStatus === "waiting");
    if (laserMat.current) {
      const target = scanning ? 0.75 + Math.sin(t * 22) * 0.25 : power * 0.12;
      laserMat.current.opacity = THREE.MathUtils.damp(laserMat.current.opacity, target, 10, dt);
    }
    if (laserBeam.current) laserBeam.current.visible = scanning;

    // Телефон с QR подносится к сканеру
    if (phone.current) {
      const want = k.step === "loyalty" && k.loyalty === "scanning" ? 1 : k.step === "payment" && k.payMethod !== "card" && k.payStatus !== "idle" && k.payStatus !== "approved" ? 1 : 0;
      const cur = phone.current.userData.v ?? 0;
      const v = THREE.MathUtils.damp(cur, want, 4, dt);
      phone.current.userData.v = v;
      phone.current.visible = v > 0.01;
      phone.current.position.set(-0.2, 1.17 + 0.08 * (1 - v) + Math.sin(t * 2) * 0.004, 0.33 + 0.55 * (1 - v));
      phone.current.rotation.set(-1.2 + 0.3 * (1 - v), 0.15, 0);
    }

    // NFC-терминал
    const nfcWaiting = k.step === "payment" && k.payMethod === "card" && k.payStatus === "waiting";
    const nfcProcessing = k.step === "payment" && k.payMethod === "card" && k.payStatus === "processing";
    const nfcOk = k.step === "payment" && k.payMethod === "card" && k.payStatus === "approved";
    if (nfcMat.current) {
      const col = nfcOk ? new THREE.Color("#4f9d69") : new THREE.Color("#dcc38b");
      nfcMat.current.emissive.lerp(col, 0.2);
      nfcMat.current.emissiveIntensity = nfcOk ? 1.6 : nfcWaiting ? 0.6 + Math.sin(t * 5) * 0.5 : nfcProcessing ? 1.4 : power * 0.25;
    }
    nfcLeds.current.forEach((m, i) => {
      if (!m) return;
      const on = nfcOk ? 1 : nfcProcessing ? (Math.floor(t * 8) % 4 >= i ? 1 : 0.15) : nfcWaiting ? (Math.floor(t * 2) % 4 === i ? 1 : 0.2) : 0.08 * power;
      m.opacity = on;
    });

    // 3D-карта подносится к терминалу
    if (card.current) {
      const want = nfcProcessing || nfcOk ? 1 : nfcWaiting ? 0.25 : 0;
      const cur = card.current.userData.v ?? 0;
      const v = THREE.MathUtils.damp(cur, want, 5, dt);
      card.current.userData.v = v;
      card.current.visible = v > 0.01;
      card.current.position.set(0.24 + 0.35 * (1 - v), 1.16 + 0.16 * (1 - v), 0.32 + 0.3 * (1 - v));
      card.current.rotation.set(-1.35 + 0.4 * (1 - v), 0, 0.25 * (1 - v));
    }

    // Принтер: бумажный чек выезжает на экране успеха
    if (paper.current) {
      if (k.step === "receipt") {
        if (printStart.current === null) printStart.current = t;
        const v = clamp01((t - printStart.current) / 2.6);
        const stepped = Math.floor(v * 26) / 26;
        paper.current.scale.y = Math.max(0.001, stepped);
        paper.current.position.y = 1.064 - (PAPER_LEN * stepped) / 2;
        paper.current.visible = true;
      } else {
        printStart.current = null;
        paper.current.visible = false;
      }
    }
  });

  // Материалы в цветах Safia: белый глянец (фон сайта), фирменное золото #DCC38B, графит надписи логотипа
  const shell = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.28, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.18, emissive: "#fffaf2", emissiveIntensity: 0.12 }),
    [],
  );
  const gold = useMemo(() => new THREE.MeshStandardMaterial({ color: "#dcc38b", metalness: 0.9, roughness: 0.26 }), []);
  const cocoa = useMemo(() => new THREE.MeshStandardMaterial({ color: "#232323", metalness: 0.35, roughness: 0.42 }), []);
  const glass = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#050505", metalness: 0.1, roughness: 0.08, clearcoat: 1 }), []);
  const bezel = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#151515", metalness: 0.2, roughness: 0.18, clearcoat: 1 }), []);
  const bezelGeo = useMemo(() => roundedRect(SCREEN_W + 0.14, SCREEN_H + 0.14, 0.045), []);
  const panelGeo = useMemo(() => roundedRect(0.3, 0.66, 0.05), []);

  return (
    <group ref={group}>
      {/* Золотое кольцо «заказ здесь» на полу */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
        <ringGeometry args={[0.66, 0.675, 96]} />
        <meshBasicMaterial color="#dcc38b" transparent opacity={0.9} toneMapped={false} />
      </mesh>

      {/* Основание: графит + золотой кант */}
      <RoundedBox args={[0.95, 0.06, 0.62]} radius={0.025} position={[0, 0.03, 0]} material={cocoa} castShadow receiveShadow />
      <RoundedBox args={[0.96, 0.012, 0.63]} radius={0.005} position={[0, 0.064, 0]} material={gold} />

      {/* Колонна: белый глянец */}
      <RoundedBox args={[0.42, 1.0, 0.3]} radius={0.06} position={[0, 0.57, -0.04]} material={shell} castShadow />
      {/* Песочная панель с полным логотипом */}
      <mesh geometry={panelGeo} position={[0, 0.6, 0.1115]}>
        <meshStandardMaterial color="#f4ecd1" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.6, 0.1125]}>
        <planeGeometry args={[0.52 * LOGO_ASPECT, 0.52]} />
        <meshStandardMaterial map={logo} transparent roughness={0.6} />
      </mesh>
      {/* Золотые LED-полосы по краям колонны */}
      <mesh position={[-0.185, 0.6, 0.112]}>
        <planeGeometry args={[0.012, 0.8]} />
        <meshStandardMaterial ref={ledMat} color="#dcc38b" emissive="#dcc38b" emissiveIntensity={0} toneMapped={false} />
      </mesh>
      <mesh position={[0.185, 0.6, 0.112]}>
        <planeGeometry args={[0.012, 0.8]} />
        <LedMaterial matRef={ledMat} />
      </mesh>
      {/* Девочка Safia на боковых гранях колонны — видна на общем плане */}
      {[1, -1].map((side) => (
        <mesh key={side} position={[side * 0.2105, 0.68, -0.04]} rotation={[0, (side * Math.PI) / 2, 0]}>
          <planeGeometry args={[0.17 * GIRL_ASPECT, 0.17]} />
          <meshStandardMaterial map={girl} transparent roughness={0.6} />
        </mesh>
      ))}

      {/* Голова: золотая «рамка-обод» сзади и белый корпус спереди — двухтоновый силуэт */}
      <RoundedBox args={[0.95, HEAD_H + 0.03, 0.09]} radius={0.04} position={[0, HEAD_Y, -0.075]} material={gold} castShadow />
      <RoundedBox args={[0.92, HEAD_H, 0.12]} radius={0.05} position={[0, HEAD_Y, -0.04]} material={shell} castShadow />
      {/* Графитовая рамка экрана */}
      <mesh geometry={bezelGeo} position={[0, SCREEN_Y, 0.0202]} material={bezel} />
      {/* Стекло экрана */}
      <mesh position={[0, SCREEN_Y, 0.0205]} material={glass}>
        <planeGeometry args={[SCREEN_W + 0.04, SCREEN_H + 0.04]} />
      </mesh>
      {/* Свечение экрана на рамку */}
      <mesh position={[0, SCREEN_Y, 0.0204]}>
        <planeGeometry args={[SCREEN_W + 0.12, SCREEN_H + 0.12]} />
        <meshBasicMaterial ref={screenGlow} color="#f4ecd1" transparent opacity={0} toneMapped={false} />
      </mesh>
      {/* Золотая LED-рамка */}
      <LedFrame matRef={ledMat} />
      {/* Шапка: фирменная надпись «Safia café & bakery» */}
      <mesh position={[0, SCREEN_Y + SCREEN_H / 2 + 0.165, 0.0215]}>
        <planeGeometry args={[0.15 * WORDMARK_ASPECT, 0.15]} />
        <meshStandardMaterial map={wordmark} transparent roughness={0.5} />
      </mesh>
      {/* Полка модулей: белая с золотым кантом */}
      <RoundedBox args={[0.84, 0.05, 0.3]} radius={0.02} position={[0, 1.08, 0.12]} material={shell} castShadow />
      <mesh position={[0, 1.1, 0.2705]}>
        <boxGeometry args={[0.8, 0.008, 0.002]} />
        <primitive object={gold} attach="material" />
      </mesh>
      {/* Слот принтера чеков */}
      <mesh position={[0, 1.068, 0.271]}>
        <boxGeometry args={[0.2, 0.01, 0.004]} />
        <meshStandardMaterial color="#000" />
      </mesh>
      <mesh ref={paper} position={[0, 1.064, 0.276]} rotation={[0.12, 0, 0]} visible={false}>
        <planeGeometry args={[0.16, PAPER_LEN]} />
        <meshStandardMaterial color="#ffffff" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>

      {/* QR-сканер */}
      <group position={[-0.24, 1.108, 0.15]}>
        <RoundedBox args={[0.18, 0.02, 0.16]} radius={0.008} material={cocoa} />
        <mesh position={[0, 0.011, 0]} rotation={[-Math.PI / 2, 0, 0]} material={glass}>
          <planeGeometry args={[0.14, 0.12]} />
        </mesh>
        <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.12, 0.006]} />
          <meshBasicMaterial ref={laserMat} color="#ff2a3a" transparent opacity={0} toneMapped={false} />
        </mesh>
        <mesh ref={laserBeam} position={[0, 0.06, 0]} visible={false}>
          <boxGeometry args={[0.12, 0.12, 0.002]} />
          <meshBasicMaterial color="#ff2a3a" transparent opacity={0.12} toneMapped={false} depthWrite={false} />
        </mesh>
      </group>

      {/* NFC-терминал */}
      <group position={[0.24, 1.13, 0.16]} rotation={[-0.35, 0, 0]}>
        <RoundedBox args={[0.17, 0.05, 0.2]} radius={0.015} material={cocoa} castShadow />
        <mesh position={[0, 0.026, -0.02]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.13, 0.1]} />
          <meshStandardMaterial ref={nfcMat} color="#141414" emissive="#dcc38b" emissiveIntensity={0} toneMapped={false} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[-0.03 + i * 0.02, 0.027, 0.065]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.005, 16]} />
            <meshBasicMaterial ref={(m) => void (nfcLeds.current[i] = m!)} color="#7cff9a" transparent opacity={0} toneMapped={false} />
          </mesh>
        ))}
      </group>

      {/* Банковская карта */}
      <group ref={card} visible={false}>
        <RoundedBox args={[0.17, 0.004, 0.107]} radius={0.002} castShadow>
          <meshStandardMaterial color="#1b4f9c" metalness={0.4} roughness={0.35} />
        </RoundedBox>
        <mesh position={[-0.04, 0.003, -0.01]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.025, 0.02]} />
          <meshStandardMaterial color="#dcc38b" metalness={1} roughness={0.2} />
        </mesh>
      </group>

      {/* Телефон с приложением Safia */}
      <group ref={phone} visible={false}>
        <RoundedBox args={[0.075, 0.008, 0.155]} radius={0.004} castShadow>
          <meshStandardMaterial color="#111" metalness={0.6} roughness={0.25} />
        </RoundedBox>
        <mesh position={[0, -0.0045, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.066, 0.14]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </mesh>
      </group>

      {/* Экран: настоящий интерфейс кассы (Digital Twin) проецируется DOM-слоем */}
      <ScreenProjector />
    </group>
  );
}

/** Каждый кадр проецирует углы экрана в пиксели и выставляет matrix3d DOM-слою интерфейса. */
function ScreenProjector() {
  const anchor = useRef<THREE.Group>(null);
  const v = useMemo(() => new THREE.Vector3(), []);
  const corners = useMemo(
    () => [
      [-SCREEN_W / 2, SCREEN_H / 2],
      [SCREEN_W / 2, SCREEN_H / 2],
      [-SCREEN_W / 2, -SCREEN_H / 2],
      [SCREEN_W / 2, -SCREEN_H / 2],
    ],
    [],
  );
  useFrame(({ camera, size }) => {
    const el = screenSlot.el;
    if (!el || !anchor.current) return;
    anchor.current.updateWorldMatrix(true, false);
    camera.updateMatrixWorld(); // камера уже сдвинута CameraRig в этом кадре
    const dst: number[] = [];
    for (const [x, y] of corners) {
      v.set(x, y, 0).applyMatrix4(anchor.current.matrixWorld).project(camera);
      dst.push(((v.x + 1) / 2) * size.width, ((1 - v.y) / 2) * size.height);
    }
    el.style.transform = quadToMatrix3d(KIOSK_W, KIOSK_H, dst);
    el.style.visibility = "visible";
  });
  return <group ref={anchor} position={[0, SCREEN_Y, 0.022]} />;
}

function LedFrame({ matRef }: { matRef: React.RefObject<THREE.MeshStandardMaterial | null> }) {
  const w = SCREEN_W + 0.1;
  const h = SCREEN_H + 0.1;
  const th = 0.008;
  const segs: [number, number, number, number][] = [
    [0, SCREEN_Y + h / 2, w, th],
    [0, SCREEN_Y - h / 2, w, th],
    [-w / 2, SCREEN_Y, th, h],
    [w / 2, SCREEN_Y, th, h],
  ];
  return (
    <>
      {segs.map(([x, y, sw, sh], i) => (
        <mesh key={i} position={[x, y, 0.021]}>
          <planeGeometry args={[sw, sh]} />
          <LedMaterial matRef={matRef} />
        </mesh>
      ))}
    </>
  );
}

/** Все LED-сегменты делят интенсивность основного LED-материала. */
function LedMaterial({ matRef }: { matRef: React.RefObject<THREE.MeshStandardMaterial | null> }) {
  const ref = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    if (ref.current && matRef.current) ref.current.emissiveIntensity = matRef.current.emissiveIntensity;
  });
  return <meshStandardMaterial ref={ref} color="#dcc38b" emissive="#dcc38b" emissiveIntensity={0} toneMapped={false} />;
}
