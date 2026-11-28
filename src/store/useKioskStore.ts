"use client";
import { create } from "zustand";
import type { Lang } from "@/i18n";
import { getProduct, modifiers, type ModGroupKey } from "@/lib/catalog";

/** FSM кассы: welcome → catalog → loyalty → payment → receipt → welcome */
export type Step = "welcome" | "catalog" | "loyalty" | "payment" | "receipt";
export type OrderType = "dine-in" | "take-away";
export type PayMethod = "card" | "payme" | "click" | "uzum";
export type PayStatus = "idle" | "waiting" | "processing" | "approved";
export type LoyaltyStatus = "idle" | "scanning" | "phone" | "member";

export interface Mods {
  size?: string;
  milk?: string;
  syrup?: string;
  extras?: string[];
}

export interface CartLine {
  key: string;
  productId: string;
  qty: number;
  mods: Mods;
  unitPrice: number;
}

export interface Member {
  name: string;
  phone: string;
  coins: number;
  tier: "Silver" | "Gold";
  rate: number;
}

export interface OrderSnapshot {
  number: number;
  lines: CartLine[];
  subtotal: number;
  coinsUsed: number;
  total: number;
  earned: number;
  method: PayMethod;
  orderType: OrderType;
  member: Member | null;
  at: string;
}

export const modsPrice = (mods: Mods) => {
  let sum = 0;
  (["size", "milk", "syrup"] as ModGroupKey[]).forEach((g) => {
    const id = mods[g as "size" | "milk" | "syrup"];
    sum += modifiers[g].options.find((o) => o.id === id)?.price ?? 0;
  });
  (mods.extras ?? []).forEach((id) => (sum += modifiers.extras.options.find((o) => o.id === id)?.price ?? 0));
  return sum;
};

const lineKey = (productId: string, mods: Mods) =>
  `${productId}|${mods.size ?? ""}|${mods.milk ?? ""}|${mods.syrup ?? ""}|${[...(mods.extras ?? [])].sort().join(",")}`;

interface KioskState {
  step: Step;
  lang: Lang;
  orderType: OrderType;
  cart: CartLine[];
  cartOpen: boolean;
  activeCategory: string | null;
  openProductId: string | null;
  loyalty: LoyaltyStatus;
  member: Member | null;
  useCoins: boolean;
  payMethod: PayMethod | null;
  payStatus: PayStatus;
  lastOrder: OrderSnapshot | null;
  orderCounter: number;
  /** Счётчик действий: используется для idle-таймера */
  lastActivity: number;

  setLang: (l: Lang) => void;
  start: (t: OrderType) => void;
  goto: (s: Step) => void;
  setCategory: (id: string) => void;
  openProduct: (id: string | null) => void;
  setCartOpen: (v: boolean) => void;
  add: (productId: string, mods?: Mods, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  qtyOfProduct: (productId: string) => number;
  touch: () => void;

  startScan: () => void;
  startPhone: () => void;
  loginMember: (phone?: string) => void;
  setUseCoins: (v: boolean) => void;

  choosePay: (m: PayMethod) => void;
  payProcessing: () => void;
  payApproved: () => void;
  reset: () => void;
}

export const totals = (s: Pick<KioskState, "cart" | "member" | "useCoins">) => {
  const subtotal = s.cart.reduce((a, l) => a + l.unitPrice * l.qty, 0);
  const coinsUsed = s.member && s.useCoins ? Math.min(s.member.coins, Math.floor(subtotal * 0.5)) : 0;
  const total = subtotal - coinsUsed;
  const earned = s.member ? Math.round((total * s.member.rate) / 100) : 0;
  const count = s.cart.reduce((a, l) => a + l.qty, 0);
  return { subtotal, coinsUsed, total, earned, count };
};

const initial = {
  step: "welcome" as Step,
  orderType: "dine-in" as OrderType,
  cart: [] as CartLine[],
  cartOpen: false,
  activeCategory: null as string | null,
  openProductId: null as string | null,
  loyalty: "idle" as LoyaltyStatus,
  member: null as Member | null,
  useCoins: false,
  payMethod: null as PayMethod | null,
  payStatus: "idle" as PayStatus,
};

export const useKioskStore = create<KioskState>((set, get) => ({
  ...initial,
  lang: "ru",
  lastOrder: null,
  orderCounter: 41,
  lastActivity: 0,

  setLang: (lang) => set({ lang, lastActivity: Date.now() }),
  start: (orderType) => set({ orderType, step: "catalog", lastActivity: Date.now() }),
  goto: (step) => set({ step, cartOpen: false, openProductId: null, lastActivity: Date.now() }),
  setCategory: (activeCategory) => set({ activeCategory, lastActivity: Date.now() }),
  openProduct: (openProductId) => set({ openProductId, lastActivity: Date.now() }),
  setCartOpen: (cartOpen) => set({ cartOpen, lastActivity: Date.now() }),
  touch: () => set({ lastActivity: Date.now() }),

  add: (productId, mods = {}, qty = 1) => {
    const p = getProduct(productId);
    if (!p) return;
    const key = lineKey(productId, mods);
    const unitPrice = p.price + modsPrice(mods);
    set((s) => {
      const exists = s.cart.find((l) => l.key === key);
      const cart = exists
        ? s.cart.map((l) => (l.key === key ? { ...l, qty: l.qty + qty } : l))
        : [...s.cart, { key, productId, qty, mods, unitPrice }];
      return { cart, lastActivity: Date.now() };
    });
  },
  setQty: (key, qty) =>
    set((s) => ({
      cart: qty <= 0 ? s.cart.filter((l) => l.key !== key) : s.cart.map((l) => (l.key === key ? { ...l, qty } : l)),
      lastActivity: Date.now(),
    })),
  qtyOfProduct: (productId) => get().cart.filter((l) => l.productId === productId).reduce((a, l) => a + l.qty, 0),

  startScan: () => set({ loyalty: "scanning", lastActivity: Date.now() }),
  startPhone: () => set({ loyalty: "phone", lastActivity: Date.now() }),
  loginMember: (phone) =>
    set({
      loyalty: "member",
      useCoins: true,
      lastActivity: Date.now(),
      member: {
        name: get().lang === "en" ? "Safia Guest" : get().lang === "uz" ? "Safia mehmoni" : "Гость Safia",
        phone: phone ?? "+998 90 123-45-67",
        coins: 18500,
        tier: "Gold",
        rate: 3,
      },
    }),
  setUseCoins: (useCoins) => set({ useCoins, lastActivity: Date.now() }),

  choosePay: (payMethod) => set({ payMethod, payStatus: "waiting", lastActivity: Date.now() }),
  payProcessing: () => set({ payStatus: "processing", lastActivity: Date.now() }),
  payApproved: () => {
    const s = get();
    const tt = totals(s);
    const number = s.orderCounter + 1;
    set({
      payStatus: "approved",
      orderCounter: number,
      lastActivity: Date.now(),
      lastOrder: {
        number,
        lines: s.cart,
        subtotal: tt.subtotal,
        coinsUsed: tt.coinsUsed,
        total: tt.total,
        earned: tt.earned,
        method: s.payMethod ?? "card",
        orderType: s.orderType,
        member: s.member,
        at: new Date().toISOString(),
      },
    });
  },
  reset: () => set({ ...initial, lastActivity: Date.now() }),
}));
