"use client";
import { useEffect, useRef, useState } from "react";
import { asset } from "@/lib/utils";

/**
 * Фон приветственного экрана.
 * 1. Если в public/media лежит welcome.mp4 — играет это видео (без звука, по кругу).
 * 2. Пока видео нет или оно не загрузилось — генеративная «кофе со сливками» анимация на WebGL:
 *    медленные завихрения какао, карамели и молочной пены. Лёгкая: рисуется в низком разрешении.
 */
export const WELCOME_VIDEO = asset("/media/welcome.mp4");

const FRAG = `
precision mediump float;
uniform vec2 uRes;
uniform float uTime;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = vec2(uv.x * uRes.x / uRes.y, uv.y) * 2.2;
  float t = uTime * 0.045;
  // двойная деформация домена — «размешанные» сливки в кофе
  vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, -t * 0.8)));
  vec2 r = vec2(fbm(p + 3.2 * q + vec2(1.7, 9.2) + t * 0.6), fbm(p + 3.2 * q + vec2(8.3, 2.8) - t * 0.4));
  float f = fbm(p + 3.6 * r);

  // светлая палитра Safia: белый, песок #F4ECD1, золото #DCC38B, розовый берет #EAB3BD
  vec3 white = vec3(1.0, 0.995, 0.985);
  vec3 sand = vec3(0.957, 0.925, 0.82);
  vec3 gold = vec3(0.863, 0.765, 0.545);
  vec3 rose = vec3(0.918, 0.702, 0.741);
  vec3 col = mix(white, sand, smoothstep(0.2, 0.65, f));
  col = mix(col, gold, smoothstep(0.6, 0.9, f) * 0.35);
  col = mix(col, rose, smoothstep(0.7, 0.98, f * (0.85 + 0.3 * length(r))) * 0.3);
  gl_FragColor = vec4(col, 1.0);
}`;

function CoffeeSwirl({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas?.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: false });
    if (!canvas || !gl) return;
    // низкое разрешение — картинка размытая по своей природе, а GPU отдыхает
    canvas.width = 180;
    canvas.height = 320;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const uRes = gl.getUniformLocation(prog, "uRes");
    const uTime = gl.getUniformLocation(prog, "uTime");
    gl.uniform2f(uRes, canvas.width, canvas.height);

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now() - 40_000;
    let raf = 0;
    let last = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (pausedRef.current || document.hidden || now - last < 66) return; // ~15 fps: завихрения медленные, глазу хватает
      last = now;
      gl.uniform1f(uTime, (now - t0) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    if (still) {
      gl.uniform1f(uTime, 40);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else raf = requestAnimationFrame(frame);
    // контекст не «теряем» вручную: в StrictMode эффект перезапускается на том же canvas
    return () => {
      cancelAnimationFrame(raf);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, []);

  return <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden />;
}

export function WelcomeBackdrop() {
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  return (
    <div className="absolute inset-0 overflow-hidden bg-paper" aria-hidden>
      <CoffeeSwirl paused={videoReady} />
      {!videoFailed && (
        <video
          src={WELCOME_VIDEO}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          onCanPlay={() => setVideoReady(true)}
          onError={() => setVideoFailed(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${videoReady ? "opacity-100" : "opacity-0"}`}
        />
      )}
      {/* осветление к низу — для читаемости текста и кнопок */}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.35)_40%,rgba(255,255,255,0.9)_70%,#ffffff_100%)]" />
    </div>
  );
}
