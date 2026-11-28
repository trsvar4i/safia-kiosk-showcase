"use client";
import { Suspense, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { useSceneStore } from "@/store/useSceneStore";
import { KioskModel, SCREEN_H, SCREEN_Y } from "./KioskModel";

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Точка фокуса финального кадра: чуть ниже центра экрана, чтобы были видны модули под ним. */
const FOCUS_Y = SCREEN_Y - 0.16;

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
    const frameH = SCREEN_H + 0.66; // экран + логотип + полка модулей + место под HUD
    let dist = frameH / 0.92 / 2 / Math.tan(vFov / 2);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    dist = Math.max(dist, 1.0 / 2 / Math.tan(hFov / 2));

    const a = smooth(0, 0.35, p); // облёт
    const b = smooth(0.45, 1, p); // наезд
    const pointer = state.pointer;

    const start = new THREE.Vector3(2.4, 2.3, 5.4);
    const mid = new THREE.Vector3(0.9, 1.75, 4.2);
    const end = new THREE.Vector3(0, FOCUS_Y, 0.02 + dist);
    tmpPos.current.copy(start).lerp(mid, a).lerp(end, b);
    // лёгкий параллакс от курсора до фиксации экрана
    tmpPos.current.x += pointer.x * 0.12 * (1 - b);
    tmpPos.current.y += pointer.y * 0.06 * (1 - b);

    tmpLook.current.set(0, THREE.MathUtils.lerp(1.3, FOCUS_Y, smooth(0.2, 1, p)), 0);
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
      <ambientLight intensity={0.15} color="#ffe9cc" />
      <spotLight ref={key} position={[3, 5, 4]} angle={0.45} penumbra={0.9} intensity={18} color="#ffe3bd" castShadow shadow-mapSize={[1024, 1024]} />
      <pointLight position={[-3, 2.5, -2]} intensity={6} color="#c19a5b" />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.5} color="#fff1dd" position={[0, 4, 3]} scale={[6, 2, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#e0c28c" position={[-4, 2, 0]} rotation-y={Math.PI / 2} scale={[4, 3, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#ffd9a8" position={[4, 1, -2]} rotation-y={-Math.PI / 2} scale={[4, 3, 1]} />
        <Lightformer form="ring" intensity={1.5} color="#c19a5b" position={[0, 1, -5]} scale={3} />
      </Environment>
    </>
  );
}

export function KioskStage() {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ fov: 32, position: [2.4, 2.3, 5.4], near: 0.05, far: 50 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping }}
      style={{ position: "absolute", inset: 0 }}
    >
      <Suspense fallback={null}>
        <CameraRig />
        <Lights />
        <KioskModel />
        <ContactShadows position={[0, 0, 0]} opacity={0.65} scale={5} blur={2.4} far={2.5} color="#000" />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} receiveShadow>
          <circleGeometry args={[3.2, 64]} />
          <meshStandardMaterial color="#1c130f" roughness={0.85} transparent opacity={0.6} />
        </mesh>
      </Suspense>
    </Canvas>
  );
}
