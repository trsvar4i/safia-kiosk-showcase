"use client";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { useKioskStore } from "@/store/useKioskStore";
import { useSceneStore } from "@/store/useSceneStore";
import { KIOSK_H, KIOSK_W } from "@/components/kiosk-ui/KioskApp";
import { kioskBounds, quadToMatrix3d, screenSlot } from "./screenProjector";

/** Размер экрана в мировых единицах (9:16). 1 CSS px = 0.001 ед. */
export const SCREEN_W = 0.72;
export const SCREEN_H = 1.28;
export const SCREEN_Y = 1.84;
/** Длина бумажного чека, выезжающего из слота на передней грани полки. */
const PAPER_LEN = 0.12;
/** Щель принтера на передней грани «подбородка». */
const PAPER_Y = 0.997;
const PAPER_Z = 0.294;
/** Наклон панели модулей к гостю (как у настоящих киосков) и высота её верхней грани. */
const TILT = 0.35;
const chinTop = (z: number) => 1.13 - (z + 0.03) * Math.tan(TILT);
/** Позиции модулей на наклонной панели. */
/** Фаска экструзии поднимает верхнюю грань на ~6 мм — детали кладём поверх неё. */
const SKIN = 0.0068;
const SCANNER = new THREE.Vector3(-0.24, chinTop(0.13) + SKIN, 0.13);
const TERMINAL = new THREE.Vector3(0.24, chinTop(0.19) + 0.03, 0.19);
const TERMINAL_TILT = 0.6;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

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


/** Контур скруглённого прямоугольника (для экструзий с фаской). */
function roundedShape(w: number, h: number, r: number) {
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
  return s;
}

/** Плита с настоящей фаской по краю: ловит блики так, как литой пластик корпуса. */
function slab(w: number, h: number, r: number, depth: number, bevel: number) {
  const g = new THREE.ExtrudeGeometry(roundedShape(w - 2 * bevel, h - 2 * bevel, Math.max(0.002, r - bevel)), {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 18,
  });
  return g;
}

/** Колонна-трапеция: шире у основания, уже под полкой. */
function taperedColumn(bottomW: number, topW: number, h: number, r: number, depth: number, bevel: number) {
  const s = new THREE.Shape();
  const b = bottomW / 2 - bevel;
  const t = topW / 2 - bevel;
  const y0 = 0;
  const y1 = h;
  s.moveTo(-b + r, y0);
  s.lineTo(b - r, y0);
  s.quadraticCurveTo(b, y0, b - (b - t) * (r / h), y0 + r);
  s.lineTo(t + (b - t) * (r / h), y1 - r);
  s.quadraticCurveTo(t, y1, t - r, y1);
  s.lineTo(-t + r, y1);
  s.quadraticCurveTo(-t, y1, -t - (b - t) * (r / h), y1 - r);
  s.lineTo(-b + (b - t) * (r / h), y0 + r);
  s.quadraticCurveTo(-b, y0, -b + r, y0);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 12 });
}

/** «Подбородок» с модулями: профиль сбоку (z, y) вытянут по ширине. Верх слегка наклонён к гостю. */
function chinGeometry(width: number) {
  const s = new THREE.Shape();
  s.moveTo(-0.03, chinTop(-0.03));
  s.lineTo(0.27, chinTop(0.27));
  s.quadraticCurveTo(0.29, chinTop(0.29), 0.29, 1.005);
  s.lineTo(0.29, 0.99);
  s.quadraticCurveTo(0.29, 0.975, 0.27, 0.973);
  s.lineTo(-0.03, 0.93);
  s.lineTo(-0.03, chinTop(-0.03));
  const g = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 4, curveSegments: 12 });
  g.translate(0, 0, -width / 2);
  g.rotateY(-Math.PI / 2);
  return g;
}

/** Иконки-подсказки на корпусе рисуются на canvas — без внешних файлов. */
function iconTexture(kind: "qr" | "nfc" | "receipt" | "qrcode", fg = "#8c8c8c", bg = "rgba(0,0,0,0)") {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = fg;
  g.fillStyle = fg;
  g.lineWidth = 16;
  g.lineCap = "round";
  g.lineJoin = "round";
  if (kind === "nfc") {
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(70, 128, 30 + i * 34, -0.9, 0.9);
      g.stroke();
    }
  } else if (kind === "qr") {
    const corner = (x: number, y: number, dx: number, dy: number) => {
      g.beginPath();
      g.moveTo(x, y + dy * 50);
      g.lineTo(x, y);
      g.lineTo(x + dx * 50, y);
      g.stroke();
    };
    corner(40, 40, 1, 1);
    corner(216, 40, -1, 1);
    corner(40, 216, 1, -1);
    corner(216, 216, -1, -1);
    g.fillRect(84, 84, 36, 36);
    g.fillRect(136, 84, 36, 36);
    g.fillRect(84, 136, 36, 36);
    g.fillRect(148, 148, 24, 24);
  } else if (kind === "receipt") {
    g.beginPath();
    g.moveTo(72, 40);
    g.lineTo(184, 40);
    g.lineTo(184, 200);
    for (let i = 0; i < 4; i++) {
      g.lineTo(184 - 14 - i * 28, 216);
      g.lineTo(184 - 28 - i * 28, 200);
    }
    g.closePath();
    g.stroke();
    g.lineWidth = 12;
    for (const y of [86, 120, 154]) {
      g.beginPath();
      g.moveTo(100, y);
      g.lineTo(156, y);
      g.stroke();
    }
  } else {
    // псевдо-QR для экрана телефона гостя
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#1c1c1c";
    let h = 7;
    const rnd = () => ((h = (h * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const n = 21, cell = 200 / n, o = 28;
    const finder = (x: number, y: number) => {
      g.fillRect(o + x * cell, o + y * cell, 7 * cell, 7 * cell);
      g.fillStyle = "#fff";
      g.fillRect(o + (x + 1) * cell, o + (y + 1) * cell, 5 * cell, 5 * cell);
      g.fillStyle = "#1c1c1c";
      g.fillRect(o + (x + 2) * cell, o + (y + 2) * cell, 3 * cell, 3 * cell);
    };
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const inFinder = (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
        if (!inFinder && rnd() > 0.5) g.fillRect(o + x * cell, o + y * cell, cell, cell);
      }
    finder(0, 0);
    finder(n - 7, 0);
    finder(0, n - 7);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Решётка динамика: сетка мелких отверстий одним InstancedMesh. */
function SpeakerGrille({ cols, rows, step, r, ...props }: { cols: number; rows: number; step: number; r: number } & React.JSX.IntrinsicElements["group"]) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = cols * rows;
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    let i = 0;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        m.makeTranslation((x - (cols - 1) / 2) * step + (y % 2 ? step / 2 : 0), (y - (rows - 1) / 2) * step, 0);
        ref.current!.setMatrixAt(i++, m);
      }
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [cols, rows, step]);
  return (
    <group {...props}>
      <instancedMesh ref={ref} args={[undefined, undefined, count]}>
        <circleGeometry args={[r, 10]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.8} />
      </instancedMesh>
    </group>
  );
}

/** Корпус головы: над экраном — чистое поле без наклеек. */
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
      // над окном сканера, параллельно наклонной панели, экраном вниз
      phone.current.position.set(SCANNER.x + 0.02, SCANNER.y + 0.07 + 0.1 * (1 - v) + Math.sin(t * 2) * 0.004, SCANNER.z + 0.04 + 0.5 * (1 - v));
      phone.current.rotation.set(TILT + 0.3 * (1 - v), 0.15, 0);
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
      // карта ложится на экран терминала, параллельно ему
      card.current.position.set(TERMINAL.x + 0.35 * (1 - v), TERMINAL.y + 0.05 + 0.16 * (1 - v), TERMINAL.z + 0.03 + 0.3 * (1 - v));
      card.current.rotation.set(TERMINAL_TILT - 0.4 * (1 - v), 0, 0.25 * (1 - v));
    }

    // Принтер: бумажный чек выезжает на экране успеха
    if (paper.current) {
      if (k.step === "receipt") {
        if (printStart.current === null) printStart.current = t;
        const v = clamp01((t - printStart.current) / 2.6);
        const stepped = Math.floor(v * 26) / 26;
        paper.current.scale.y = Math.max(0.001, stepped);
        paper.current.position.y = PAPER_Y - (PAPER_LEN * stepped) / 2;
        paper.current.visible = true;
      } else {
        printStart.current = null;
        paper.current.visible = false;
      }
    }
  });

  // Материалы: белый литой пластик с лаком, шампань-металл, чёрное стекло, графит модулей
  const shell = useMemo(
    () =>
      // обычный материал вместо «лакового» Physical: почти тот же вид, шейдер в разы легче
      new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.18, metalness: 0, emissive: "#fffaf2", emissiveIntensity: 0.08 }),
    [],
  );
  const gold = useMemo(() => new THREE.MeshStandardMaterial({ color: "#d9bf86", metalness: 1, roughness: 0.3 }), []);
  const cocoa = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2a2a2a", metalness: 0.25, roughness: 0.5 }), []);
  const rubber = useMemo(() => new THREE.MeshStandardMaterial({ color: "#151515", roughness: 0.85 }), []);
  const seam = useMemo(() => new THREE.MeshStandardMaterial({ color: "#0d0d0d", roughness: 0.7 }), []);
  const steel = useMemo(() => new THREE.MeshStandardMaterial({ color: "#c9c9c9", metalness: 1, roughness: 0.25 }), []);
  const glass = useMemo(() => new THREE.MeshStandardMaterial({ color: "#050505", metalness: 0.2, roughness: 0.06 }), []);
  const bezel = useMemo(() => new THREE.MeshStandardMaterial({ color: "#121212", metalness: 0.25, roughness: 0.1 }), []);

  // Геометрия корпуса — один раз
  const geo = useMemo(
    () => ({
      bezel: roundedRect(SCREEN_W + 0.14, SCREEN_H + 0.14, 0.045),
      headFront: slab(0.92, HEAD_H, 0.055, 0.04, 0.012),
      headSeam: slab(0.905, HEAD_H - 0.015, 0.05, 0.012, 0.002),
      headBack: slab(0.88, HEAD_H - 0.05, 0.05, 0.06, 0.016),
      column: taperedColumn(0.46, 0.34, 0.93, 0.04, 0.17, 0.014),
      base: slab(0.95, 0.62, 0.06, 0.03, 0.012),
      chin: chinGeometry(0.84),
      scannerWin: roundedRect(0.15, 0.11, 0.016),
      scannerGlass: roundedRect(0.135, 0.095, 0.012),
      terminalScreen: roundedRect(0.12, 0.085, 0.01),
    }),
    [],
  );
  const icons = useMemo(
    () => ({ qr: iconTexture("qr"), receipt: iconTexture("receipt"), nfcSign: iconTexture("nfc", "#ffffff", "#000000"), qrcode: iconTexture("qrcode") }),
    [],
  );

  return (
    <group ref={group}>
      {/* Золотое кольцо «заказ здесь» на полу */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
        <ringGeometry args={[0.66, 0.675, 96]} />
        <meshBasicMaterial color="#dcc38b" transparent opacity={0.9} toneMapped={false} />
      </mesh>

      {/* Основание: графитовая плита с фаской, золотой кант и болты крепления к полу */}
      <mesh geometry={geo.base} material={cocoa} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} castShadow receiveShadow />
      <RoundedBox args={[0.955, 0.01, 0.625]} radius={0.004} position={[0, 0.058, 0]} material={gold} />
      {[
        [-0.41, -0.24],
        [0.41, -0.24],
        [-0.41, 0.24],
        [0.41, 0.24],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.066, z]} material={steel}>
          <cylinderGeometry args={[0.011, 0.011, 0.006, 20]} />
        </mesh>
      ))}

      {/* Колонна: трапеция из белого пластика */}
      <mesh geometry={geo.column} material={shell} position={[0, 0.064, -0.114]} castShadow />
      {/* Золотые LED-полосы по передней грани колонны */}
      <mesh position={[-0.135, 0.52, 0.0715]}>
        <planeGeometry args={[0.01, 0.78]} />
        <meshStandardMaterial ref={ledMat} color="#dcc38b" emissive="#dcc38b" emissiveIntensity={0} toneMapped={false} />
      </mesh>
      <mesh position={[0.135, 0.52, 0.0715]}>
        <planeGeometry args={[0.01, 0.78]} />
        <LedMaterial matRef={ledMat} />
      </mesh>
      {/* Сервисный лючок на колонне: тонкий шов по контуру */}
      <mesh position={[0, 0.3, 0.0712]}>
        <ringGeometry args={[0.048, 0.051, 48]} />
        <meshStandardMaterial color="#d6d6d6" roughness={0.6} />
      </mesh>

      {/* Голова: золотой задний корпус, тёмный шов, белая передняя панель с фаской */}
      <mesh geometry={geo.headBack} material={gold} position={[0, HEAD_Y, -0.136]} castShadow />
      <mesh geometry={geo.headSeam} material={seam} position={[0, HEAD_Y, -0.058]} />
      <mesh geometry={geo.headFront} material={shell} position={[0, HEAD_Y, -0.034]} castShadow />
      {/* Решётки динамиков на боковых гранях */}
      {[1, -1].map((side) => (
        <SpeakerGrille key={side} cols={3} rows={12} step={0.012} r={0.0035} position={[side * 0.4565, 2.3, -0.09]} rotation={[0, (side * Math.PI) / 2, 0]} />
      ))}
      {/* Фронтальная камера и датчик освещённости над экраном */}
      <group position={[0, SCREEN_Y + SCREEN_H / 2 + 0.12, 0.0185]}>
        <mesh material={bezel}>
          <circleGeometry args={[0.014, 32]} />
        </mesh>
        <mesh position={[0, 0, 0.0004]}>
          <circleGeometry args={[0.0065, 32]} />
          <meshPhysicalMaterial color="#1b2340" metalness={0.6} roughness={0.05} clearcoat={1} />
        </mesh>
        <mesh position={[0.035, 0, 0]} material={bezel}>
          <circleGeometry args={[0.004, 16]} />
        </mesh>
      </group>

      {/* Графитовая рамка экрана */}
      <mesh geometry={geo.bezel} position={[0, SCREEN_Y, 0.0192]} material={bezel} />
      {/* Стекло экрана */}
      <mesh position={[0, SCREEN_Y, 0.0198]} material={glass}>
        <planeGeometry args={[SCREEN_W + 0.04, SCREEN_H + 0.04]} />
      </mesh>
      {/* Свечение экрана на рамку */}
      <mesh position={[0, SCREEN_Y, 0.0196]}>
        <planeGeometry args={[SCREEN_W + 0.12, SCREEN_H + 0.12]} />
        <meshBasicMaterial ref={screenGlow} color="#f4ecd1" transparent opacity={0} toneMapped={false} />
      </mesh>
      {/* Золотая LED-рамка */}
      <LedFrame matRef={ledMat} />

      {/* «Подбородок» с модулями: принтер, сканер, терминал */}
      <mesh geometry={geo.chin} material={shell} castShadow receiveShadow />
      {/* Золотой кант по верхней кромке передней грани */}
      <mesh position={[0, 0.982, 0.2985]}>
        <boxGeometry args={[0.82, 0.004, 0.002]} />
        <primitive object={gold} attach="material" />
      </mesh>
      {/* Щель принтера с краешком бумаги */}
      <mesh position={[0, PAPER_Y, 0.2985]}>
        <boxGeometry args={[0.2, 0.009, 0.002]} />
        <primitive object={rubber} attach="material" />
      </mesh>
      <mesh position={[0, PAPER_Y - 0.002, 0.2995]}>
        <planeGeometry args={[0.16, 0.003]} />
        <meshStandardMaterial color="#ffffff" roughness={0.9} />
      </mesh>
      <mesh ref={paper} position={[0, PAPER_Y, PAPER_Z + 0.006]} rotation={[0.12, 0, 0]} visible={false}>
        <planeGeometry args={[0.16, PAPER_LEN]} />
        <meshStandardMaterial color="#ffffff" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      {/* Иконка чека на верхней грани над принтером */}
      <mesh position={[0, chinTop(0.24) + SKIN, 0.24]} rotation={[-Math.PI / 2 + TILT, 0, 0]}>
        <planeGeometry args={[0.034, 0.034]} />
        <meshBasicMaterial map={icons.receipt} transparent toneMapped={false} />
      </mesh>

      {/* QR-сканер: утопленное окно в верхней грани */}
      <group position={SCANNER} rotation={[TILT, 0, 0]}>
        <mesh geometry={geo.scannerWin} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0006, 0]}>
          <meshStandardMaterial color="#2a2a2a" roughness={0.45} />
        </mesh>
        <mesh geometry={geo.scannerGlass} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0012, 0]} material={glass} />
        <mesh position={[0, 0.0016, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.11, 0.004]} />
          <meshBasicMaterial ref={laserMat} color="#ff2a3a" transparent opacity={0} toneMapped={false} />
        </mesh>
        <mesh ref={laserBeam} position={[0, 0.06, 0]} visible={false}>
          <boxGeometry args={[0.11, 0.12, 0.002]} />
          <meshBasicMaterial color="#ff2a3a" transparent opacity={0.12} toneMapped={false} depthWrite={false} />
        </mesh>
        {/* иконка QR перед окном */}
        <mesh position={[0, 0.0012, 0.078]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.03, 0.03]} />
          <meshBasicMaterial map={icons.qr} transparent toneMapped={false} />
        </mesh>
      </group>

      {/* Платёжный терминал на кронштейне */}
      {/* кронштейн терминала */}
      <mesh position={[TERMINAL.x, chinTop(0.19) + SKIN + 0.01, 0.19]} rotation={[TILT, 0, 0]} material={cocoa}>
        <cylinderGeometry args={[0.022, 0.034, 0.03, 32]} />
      </mesh>
      <group position={TERMINAL} rotation={[TERMINAL_TILT, 0, 0]}>
        <RoundedBox args={[0.17, 0.034, 0.23]} radius={0.014} smoothness={5} material={cocoa} castShadow />
        {/* экран терминала со знаком бесконтактной оплаты — светится в такт оплате */}
        <mesh geometry={geo.terminalScreen} position={[0, 0.0175, -0.05]} rotation={[-Math.PI / 2, 0, 0]}>
          <meshStandardMaterial ref={nfcMat} color="#0c0c0c" emissive="#dcc38b" emissiveMap={icons.nfcSign} emissiveIntensity={0} roughness={0.15} toneMapped={false} />
        </mesh>
        {/* клавиатура 3×4 */}
        {Array.from({ length: 12 }, (_, i) => (
          <mesh key={i} position={[-0.034 + (i % 3) * 0.034, 0.0175, 0.025 + Math.floor(i / 3) * 0.018]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.026, 0.012]} />
            <meshStandardMaterial color={i === 9 ? "#a8323e" : i === 11 ? "#4f9d69" : "#3a3a3a"} roughness={0.55} />
          </mesh>
        ))}
        {/* индикаторы чтения карты */}
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[-0.03 + i * 0.02, 0.0177, -0.1]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.0045, 16]} />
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
        {/* QR из приложения Safia на экране телефона */}
        <mesh position={[0, -0.0047, 0.01]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.052, 0.052]} />
          <meshBasicMaterial map={icons.qrcode} toneMapped={false} />
        </mesh>
      </group>

      {/* Экран: настоящий интерфейс кассы (Digital Twin) проецируется DOM-слоем */}
      <ScreenProjector />
      <BoundsProjector />
    </group>
  );
}

/** Каждый кадр проецирует габарит стойки (8 углов) в пиксели — для раскладки подписей вокруг неё. */
function BoundsProjector() {
  const anchor = useRef<THREE.Group>(null);
  const v = useMemo(() => new THREE.Vector3(), []);
  const corners = useMemo(() => {
    const out: [number, number, number][] = [];
    for (const x of [-0.48, 0.48]) for (const y of [0, HEAD_Y + HEAD_H / 2]) for (const z of [-0.16, 0.3]) out.push([x, y, z]);
    return out;
  }, []);
  useFrame(({ camera, size }) => {
    if (!anchor.current) return;
    anchor.current.updateWorldMatrix(true, false);
    let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
    for (const [x, y, z] of corners) {
      v.set(x, y, z).applyMatrix4(anchor.current.matrixWorld).project(camera);
      const px = ((v.x + 1) / 2) * size.width;
      const py = ((1 - v.y) / 2) * size.height;
      l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); b = Math.max(b, py);
    }
    Object.assign(kioskBounds, { l, r, t, b, vw: size.width, vh: size.height, ready: true });
  });
  return <group ref={anchor} />;
}

/** Каждый кадр проецирует углы экрана в пиксели и выставляет matrix3d DOM-слою интерфейса. */
function ScreenProjector() {
  const anchor = useRef<THREE.Group>(null);
  const last = useRef("");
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
    const m = quadToMatrix3d(KIOSK_W, KIOSK_H, dst);
    // камера стоит — не трогаем стиль, браузер не пересобирает слой экрана
    if (m !== last.current) {
      last.current = m;
      el.style.transform = m;
      el.style.visibility = "visible";
    }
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
