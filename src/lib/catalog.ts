import catalogJson from "@/data/catalog.json";
import modifiersJson from "@/data/modifiers.json";
import type { L10n, Lang } from "@/i18n";

export interface Category {
  id: string;
  image: string;
  name: L10n;
}
export interface Product {
  id: string;
  price: number;
  image: string;
  categoryIds: string[];
  name: L10n;
  description: L10n;
  /** Доступные группы модификаторов (если не указано — по типу товара). */
  mods?: ModGroupKey[];
}
export interface ModOption {
  id: string;
  label: L10n;
  price: number;
}
export interface ModGroup {
  required: boolean;
  multi?: boolean;
  options: ModOption[];
}
export type ModGroupKey = "size" | "milk" | "syrup" | "extras";
export const MOD_GROUPS: ModGroupKey[] = ["size", "milk", "syrup", "extras"];

export const catalog = catalogJson as { source: string; syncedAt: string; categories: Category[]; products: Product[] };
export const modifiers = modifiersJson as unknown as Record<ModGroupKey, ModGroup> & { appliesToCategoryEn: string[] };

/** Ручные правки переводов, которых нет на сайте-источнике. */
const CATEGORY_EN_FIX: Record<string, string> = { "Слоенная выпечка": "Puff pastry" };
const siteCategories = catalog.categories.map((c) =>
  /[Ѐ-ӿ]/.test(c.name.en) && CATEGORY_EN_FIX[c.name.ru] ? { ...c, name: { ...c.name, en: CATEGORY_EN_FIX[c.name.ru] } } : c,
);

export const categories: Category[] = siteCategories;
export const products: Product[] = catalog.products;

const productMap = new Map(products.map((p) => [p.id, p]));
export const getProduct = (id: string) => productMap.get(id);

export const productsByCategory = (categoryId: string) => products.filter((p) => p.categoryIds.includes(categoryId));

const drinkCategoryIds = new Set(
  categories
    .filter((c) => modifiers.appliesToCategoryEn.some((n) => c.name.en.trim().toLowerCase() === n.toLowerCase()))
    .map((c) => c.id),
);
export const isDrink = (p: Product) =>
  p.categoryIds.some((id) => drinkCategoryIds.has(id)) || /кофе|латте|капучино|coffee|latte|cappuccino|americano|американо/i.test(p.name.ru + " " + p.name.en);

/** Группы модификаторов товара: явно заданные или все — для кофейных напитков. */
export const modGroupsFor = (p: Product): ModGroupKey[] => p.mods ?? (isDrink(p) ? MOD_GROUPS : []);
export const hasModifiers = (p: Product) => modGroupsFor(p).length > 0;

export const searchProducts = (q: string, lang: Lang) => {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  return products.filter(
    (p) =>
      p.name[lang].toLowerCase().includes(s) ||
      p.name.ru.toLowerCase().includes(s) ||
      p.name.en.toLowerCase().includes(s) ||
      p.name.uz.toLowerCase().includes(s),
  );
};

/** Детерминированный «бестселлер»-флаг, чтобы карточки выглядели живо. */
export const isHit = (p: Product) => parseInt(p.id.slice(0, 2), 16) % 7 === 0;

/** Умный апселл: к напиткам — сладкое к кофе, к сладкому — напиток, иначе — популярные недорогие позиции. */
export function upsellFor(productIds: string[], limit = 6): { kind: "coffee" | "sweet" | "general"; items: Product[] } {
  const inCart = new Set(productIds);
  const cart = productIds.map(getProduct).filter(Boolean) as Product[];
  const hasDrink = cart.some(isDrink);
  const pickCats = (en: RegExp) => categories.filter((c) => en.test(c.name.en)).map((c) => c.id);
  let pool: Product[];
  let kind: "coffee" | "sweet" | "general";
  if (hasDrink) {
    kind = "coffee";
    const ids = pickCats(/macaron|eclair|brownie|cookie|cheesecake|sweet/i);
    pool = products.filter((p) => p.categoryIds.some((id) => ids.includes(id)) && p.price <= 40000);
  } else if (cart.length) {
    const drinks = products.filter(isDrink);
    kind = drinks.length ? "sweet" : "general";
    const ids = pickCats(/macaron|eclair|cookie/i);
    pool = drinks.length ? drinks : products.filter((p) => p.categoryIds.some((id) => ids.includes(id)));
    if (drinks.length) {
      const extra = products.filter((p) => p.categoryIds.some((id) => ids.includes(id)) && p.price <= 30000);
      pool = [...drinks, ...extra];
    }
  } else {
    kind = "general";
    pool = products.filter(isHit);
  }
  const items = pool.filter((p) => !inCart.has(p.id)).sort((a, b) => a.price - b.price).slice(0, limit);
  return { kind, items };
}
