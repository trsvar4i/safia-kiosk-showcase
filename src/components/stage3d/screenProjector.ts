/**
 * Проекция DOM-интерфейса кассы на 3D-экран терминала.
 * Каждый кадр 4 угла экрана проецируются камерой в пиксели канваса, и DOM-слой получает
 * перспективное преобразование matrix3d (гомография прямоугольник → четырёхугольник).
 * Интерфейс остаётся в основном React-дереве: стейт, клики и анимации работают как обычно.
 */
export const screenSlot: { el: HTMLDivElement | null } = { el: null };

type M3 = number[];

const adj = (m: M3): M3 => [
  m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4],
  m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5],
  m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3],
];
const multmm = (a: M3, b: M3): M3 => {
  const c: M3 = [];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      let s = 0;
      for (let k = 0; k < 3; k++) s += a[3 * i + k] * b[3 * k + j];
      c[3 * i + j] = s;
    }
  return c;
};
const multmv = (m: M3, v: number[]) => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];
const basisToPoints = (p: number[]) => {
  const m = [p[0], p[2], p[4], p[1], p[3], p[5], 1, 1, 1];
  const v = multmv(adj(m), [p[6], p[7], 1]);
  return multmm(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]);
};

/** dst: [TLx,TLy, TRx,TRy, BLx,BLy, BRx,BRy] в пикселях. */
export function quadToMatrix3d(w: number, h: number, dst: number[]) {
  const s = basisToPoints([0, 0, w, 0, 0, h, w, h]);
  const d = basisToPoints(dst);
  const t = multmm(d, adj(s)).map((x, _, arr) => x / arr[8]);
  return `matrix3d(${t[0]},${t[3]},0,${t[6]},${t[1]},${t[4]},0,${t[7]},0,0,1,0,${t[2]},${t[5]},0,${t[8]})`;
}

/**
 * Габарит стойки на экране в CSS-пикселях относительно канваса.
 * Обновляется каждый кадр — по нему подписи на лендинге ищут свободное место.
 */
export const kioskBounds = { l: 0, r: 0, t: 0, b: 0, vw: 0, vh: 0, ready: false };
