/**
 * ETL: синхронизация каталога и цен с safiabakery.uz
 *
 * Сайт построен на Next.js (App Router) и отдаёт данные внутри RSC-payload
 * (`self.__next_f.push([1,"..."])`). Скрипт:
 *  1. Для каждого языка (ru / uz / en) загружает /{lang}/catalog и извлекает список категорий.
 *  2. Для каждой категории проходит все страницы пагинации (&page=N) и собирает товары.
 *  3. Объединяет переводы по id товара/категории и пишет src/data/catalog.json.
 *
 * Запуск: npm run sync:catalog
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const BASE = "https://safiabakery.uz";
const LANGS = ["ru", "uz", "en"] as const;
type Lang = (typeof LANGS)[number];
type L10n = Record<Lang, string>;

const OUT = resolve(process.cwd(), "src/data/catalog.json");
const CONCURRENCY = 4;
const MAX_PAGES = 30;

interface RawCategory { id: string; name: string; image: string }
interface RawProduct { id: string; name: string; description: string; price: string; image: string }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url: string, attempt = 1): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: { "user-agent": "Mozilla/5.0 (kiosk-showcase catalog sync)", "accept-language": "ru,uz,en" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } catch (e) {
    if (attempt >= 3) throw new Error(`${url}: ${(e as Error).message}`);
    await sleep(800 * attempt);
    return fetchText(url, attempt + 1);
  }
}

/** Склеивает все RSC-чанки страницы в один декодированный текст. */
function decodeRsc(html: string): string {
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let out = "";
  for (const m of html.matchAll(re)) {
    try { out += JSON.parse(m[1]); } catch { /* skip broken chunk */ }
  }
  return out;
}

/** Находит JSON-объекты, начинающиеся с заданного префикса, и аккуратно вырезает их по балансу скобок. */
function extractObjects(text: string, startPattern: RegExp): unknown[] {
  const result: unknown[] = [];
  for (const m of text.matchAll(startPattern)) {
    const start = m.index!;
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < text.length; i++) {
      const c = text[i];
      if (inStr) {
        if (esc) esc = false;
        else if (c === "\\") esc = true;
        else if (c === '"') inStr = false;
        continue;
      }
      if (c === '"') inStr = true;
      else if (c === "{") depth++;
      else if (c === "}") {
        depth--;
        if (depth === 0) {
          try { result.push(JSON.parse(text.slice(start, i + 1))); } catch { /* ignore */ }
          break;
        }
      }
    }
  }
  return result;
}

function parseCategories(rsc: string): RawCategory[] {
  const objs = extractObjects(rsc, /\{"id":"[0-9a-f-]{36}","name":"/g) as Array<Record<string, string>>;
  const map = new Map<string, RawCategory>();
  for (const o of objs) {
    if (typeof o.href === "string" && o.href.startsWith("/catalog?category=") && !map.has(o.id)) {
      map.set(o.id, { id: o.id, name: o.name.trim(), image: o.image ?? "" });
    }
  }
  return [...map.values()];
}

function parseProducts(rsc: string): RawProduct[] {
  const objs = extractObjects(rsc, /\{"id":"[0-9a-f-]{36}","name":"[^"]*","description":/g) as Array<Record<string, string>>;
  return objs
    .filter((o) => typeof o.price === "string")
    .map((o) => ({
      id: o.id,
      name: o.name.trim(),
      description: (o.description ?? "").replace(/\r/g, "").trim(),
      price: o.price,
      image: o.image ?? "",
    }));
}

async function crawlCategory(lang: Lang, catId: string): Promise<RawProduct[]> {
  const products = new Map<string, RawProduct>();
  for (let page = 1; page <= MAX_PAGES; page++) {
    const url = `${BASE}/${lang}/catalog?category=${catId}${page > 1 ? `&page=${page}` : ""}`;
    const rsc = decodeRsc(await fetchText(url));
    // На странице могут быть блоки «Похожие» — берём только товары из основного списка страницы,
    // но т.к. разметка общая, дедуплицируем по id.
    for (const p of parseProducts(rsc)) products.set(p.id, p);
    if (!rsc.includes(`category=${catId}&page=${page + 1}`)) break;
  }
  return [...products.values()];
}

async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    }),
  );
  return out;
}

async function main() {
  const categories = new Map<string, { id: string; image: string; name: Partial<L10n>; order: number }>();
  const products = new Map<
    string,
    { id: string; price: number; image: string; categoryIds: Set<string>; name: Partial<L10n>; description: Partial<L10n> }
  >();

  for (const lang of LANGS) {
    const rsc = decodeRsc(await fetchText(`${BASE}/${lang}/catalog`));
    const cats = parseCategories(rsc);
    console.log(`[${lang}] категорий: ${cats.length}`);
    cats.forEach((c, order) => {
      const entry = categories.get(c.id) ?? { id: c.id, image: c.image, name: {}, order };
      entry.name[lang] = c.name;
      categories.set(c.id, entry);
    });

    let done = 0;
    await pool(cats, CONCURRENCY, async (c) => {
      const list = await crawlCategory(lang, c.id);
      for (const p of list) {
        const entry =
          products.get(p.id) ??
          { id: p.id, price: Math.round(parseFloat(p.price)), image: p.image, categoryIds: new Set<string>(), name: {}, description: {} };
        entry.categoryIds.add(c.id);
        entry.name[lang] = p.name;
        entry.description[lang] = p.description;
        products.set(p.id, entry);
      }
      done++;
      process.stdout.write(`\r[${lang}] категории ${done}/${cats.length}, товаров: ${products.size}   `);
    });
    process.stdout.write("\n");
  }

  const fill = (l: Partial<L10n>): L10n => {
    const fallback = l.ru ?? l.uz ?? l.en ?? "";
    return { ru: l.ru || fallback, uz: l.uz || fallback, en: l.en || fallback };
  };

  // Сайт отдаёт вперемешку категории Узбекистана (цены в UZS) и Казахстана (цены в KZT).
  // Признак: у узбекских категорий узбекское название на латинице, у казахстанских — кириллица.
  const CYR = /[Ѐ-ӿ]/;
  const uzCategoryIds = new Set(
    [...categories.values()].filter((c) => c.name.uz && !CYR.test(c.name.uz)).map((c) => c.id),
  );
  for (const p of products.values()) {
    for (const id of [...p.categoryIds]) if (!uzCategoryIds.has(id)) p.categoryIds.delete(id);
  }
  const uzProducts = [...products.values()].filter((p) => p.categoryIds.size > 0);
  console.log(`Узбекистан: ${uzCategoryIds.size} категорий, ${uzProducts.length} товаров (отброшено KZ: ${products.size - uzProducts.length})`);

  const data = {
    source: BASE,
    syncedAt: new Date().toISOString(),
    currency: "UZS",
    categories: [...categories.values()]
      .sort((a, b) => a.order - b.order)
      .map((c) => ({ id: c.id, image: c.image, name: fill(c.name) }))
      .filter((c) => uzProducts.some((p) => p.categoryIds.has(c.id))),
    products: uzProducts.map((p) => ({
      id: p.id,
      price: p.price,
      image: p.image,
      categoryIds: [...p.categoryIds],
      name: fill(p.name),
      description: fill(p.description),
    })),
  };

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(data, null, 2), "utf8");
  console.log(`Готово: ${data.categories.length} категорий, ${data.products.length} товаров → ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
