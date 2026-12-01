import type { Lang } from "./index";

/** Тексты блока «Зачем это бизнесу» и призыва к действию на лендинге. */
type Copy = {
  kicker: string;
  title: string;
  sub: string;
  stats: { value: string; label: string }[];
  menuItems: string;
  benefits: { title: string; text: string }[];
  pilotKicker: string;
  pilotTitle: string;
  steps: { when: string; title: string; text: string }[];
  ctaTitle: string;
  ctaSub: string;
  ctaContact: string;
  ctaTry: string;
  footnote: string;
};

export const business: Record<Lang, Copy> = {
  ru: {
    kicker: "Зачем это Safia",
    title: "Больше заказов в час пик — без новых кассиров",
    sub: "Гость сам собирает заказ и оплачивает его, бариста только готовит. Касса не устаёт, не забывает предложить десерт и говорит на трёх языках.",
    stats: [
      { value: "до +30%", label: "к среднему чеку за счёт допродаж*" },
      { value: "3", label: "языка: русский, узбекский, английский" },
      { value: "5", label: "способов оплаты: Uzcard, Humo, Payme, Click, Uzum" },
    ],
    menuItems: "позиций меню Safia уже внутри",
    benefits: [
      { title: "Допродажи в каждом заказе", text: "«К вашему кофе» и «Часто берут вместе» — касса предлагает круассан к латте каждому гостю, а не когда кассир вспомнит." },
      { title: "Короче очередь утром и в обед", text: "Несколько гостей оформляют заказ одновременно. Кассир освобождается для выдачи и гостей, которым нужна помощь." },
      { title: "Safia Coins в каждом чеке", text: "Скан QR из приложения или номер телефона — лояльность копится автоматически, база гостей растёт сама." },
      { title: "Меню без опечаток", text: "Цены, фото и модификаторы берутся из каталога Safia. Обновили позицию — она сразу на всех кассах." },
      { title: "Удобно туристам и гостям", text: "Полный интерфейс на английском и узбекском без отдельного обучения персонала." },
      { title: "Фирменный стиль бренда", text: "Цвета, логотип и тон Safia — касса выглядит как часть кофейни, а не как чужой терминал." },
    ],
    pilotKicker: "Как запустим",
    pilotTitle: "Пилот в одной кофейне",
    steps: [
      { when: "2–3 недели", title: "Адаптация", text: "Подстраиваем меню, модификаторы и дизайн под стандарты Safia, подключаем оплату и лояльность." },
      { when: "4 недели", title: "Пилот", text: "Ставим кассу в одной точке рядом с обычной кассой. Гости выбирают сами." },
      { when: "Итог", title: "Решение по цифрам", text: "Сравниваем средний чек, долю заказов через кассу и время в очереди — и решаем, масштабировать ли." },
    ],
    ctaTitle: "Запустим пилот в одной кофейне Safia?",
    ctaSub: "Покажем прототип вживую, обсудим точку, сроки и что важно измерить.",
    ctaContact: "Обсудить пилот",
    ctaTry: "Попробовать кассу",
    footnote: "* Оценка по открытым данным сетей быстрого обслуживания о киосках самообслуживания. Точную цифру для Safia покажет пилот.",
  },
  uz: {
    kicker: "Bu Safia uchun nima beradi",
    title: "Gavjum soatlarda koʻproq buyurtma — yangi kassirlarsiz",
    sub: "Mehmon buyurtmani oʻzi tanlaydi va toʻlaydi, barista faqat tayyorlaydi. Kassa charchamaydi, desert taklif qilishni unutmaydi va uch tilda gapiradi.",
    stats: [
      { value: "+30% gacha", label: "qoʻshimcha savdo hisobiga oʻrtacha chekka*" },
      { value: "3", label: "til: rus, oʻzbek, ingliz" },
      { value: "5", label: "toʻlov usuli: Uzcard, Humo, Payme, Click, Uzum" },
    ],
    menuItems: "Safia menyusidagi mahsulot allaqachon ichida",
    benefits: [
      { title: "Har buyurtmada qoʻshimcha savdo", text: "«Qahvangizga» va «Koʻpincha birga olishadi» — kassa latte bilan kruassanni har bir mehmonga taklif qiladi." },
      { title: "Ertalab va tushlikda navbat qisqaradi", text: "Bir nechta mehmon bir vaqtda buyurtma beradi. Kassir buyurtma berish va yordam kerak boʻlgan mehmonlar bilan band boʻladi." },
      { title: "Har chekda Safia Coins", text: "Ilovadagi QR yoki telefon raqami — sodiqlik avtomatik yigʻiladi, mehmonlar bazasi oʻzi oʻsadi." },
      { title: "Xatosiz menyu", text: "Narxlar, rasmlar va modifikatorlar Safia katalogidan olinadi. Mahsulot yangilansa — barcha kassalarda darhol yangilanadi." },
      { title: "Sayyohlar va mehmonlar uchun qulay", text: "Xodimlarni alohida oʻqitmasdan toʻliq ingliz va oʻzbek tilidagi interfeys." },
      { title: "Brendning firma uslubi", text: "Safia ranglari, logotipi va ohangi — kassa begona terminal emas, qahvaxonaning bir qismi boʻlib koʻrinadi." },
    ],
    pilotKicker: "Qanday boshlaymiz",
    pilotTitle: "Bitta qahvaxonada pilot",
    steps: [
      { when: "2–3 hafta", title: "Moslashtirish", text: "Menyu, modifikatorlar va dizaynni Safia standartlariga moslaymiz, toʻlov va sodiqlikni ulaymiz." },
      { when: "4 hafta", title: "Pilot", text: "Kassani bitta nuqtada oddiy kassa yoniga qoʻyamiz. Mehmonlar oʻzlari tanlaydi." },
      { when: "Natija", title: "Raqamlar boʻyicha qaror", text: "Oʻrtacha chek, kassa orqali buyurtmalar ulushi va navbat vaqtini solishtirib, kengaytirishni hal qilamiz." },
    ],
    ctaTitle: "Safia qahvaxonalaridan birida pilotni boshlaymizmi?",
    ctaSub: "Prototipni jonli koʻrsatamiz, nuqta, muddat va nimani oʻlchash muhimligini muhokama qilamiz.",
    ctaContact: "Pilotni muhokama qilish",
    ctaTry: "Kassani sinab koʻrish",
    footnote: "* Tez xizmat koʻrsatish tarmoqlarining oʻz-oʻziga xizmat kiosklari haqidagi ochiq maʼlumotlari asosidagi baho. Safia uchun aniq raqamni pilot koʻrsatadi.",
  },
  en: {
    kicker: "Why Safia needs this",
    title: "More orders at rush hour — without hiring more cashiers",
    sub: "Guests build and pay for their own order, baristas just make it. The kiosk never gets tired, never forgets to offer dessert and speaks three languages.",
    stats: [
      { value: "up to +30%", label: "average check from upselling*" },
      { value: "3", label: "languages: Russian, Uzbek, English" },
      { value: "5", label: "payment methods: Uzcard, Humo, Payme, Click, Uzum" },
    ],
    menuItems: "Safia menu items already inside",
    benefits: [
      { title: "Upsell on every order", text: "“With your coffee” and “Often bought together” — the kiosk offers a croissant with every latte, not only when a cashier remembers." },
      { title: "Shorter queues at breakfast and lunch", text: "Several guests order at once. The cashier is free to hand out orders and help guests who need it." },
      { title: "Safia Coins on every receipt", text: "Scan the app QR or enter a phone number — loyalty accrues automatically and the guest base grows by itself." },
      { title: "A menu without typos", text: "Prices, photos and modifiers come from the Safia catalogue. Update an item and it changes on every kiosk." },
      { title: "Easy for tourists and guests", text: "A complete interface in English and Uzbek with no extra staff training." },
      { title: "On brand", text: "Safia colours, logo and tone — the kiosk looks like part of the café, not a third-party terminal." },
    ],
    pilotKicker: "How we start",
    pilotTitle: "A pilot in one café",
    steps: [
      { when: "2–3 weeks", title: "Adaptation", text: "We tune the menu, modifiers and design to Safia standards and connect payments and loyalty." },
      { when: "4 weeks", title: "Pilot", text: "The kiosk stands in one café next to the regular till. Guests choose freely." },
      { when: "Result", title: "Decide on numbers", text: "We compare average check, share of kiosk orders and queue time — then decide whether to scale." },
    ],
    ctaTitle: "Shall we run a pilot in one Safia café?",
    ctaSub: "We’ll demo the prototype live and agree on the location, timeline and what to measure.",
    ctaContact: "Discuss a pilot",
    ctaTry: "Try the kiosk",
    footnote: "* Estimate based on public data from quick-service chains about self-order kiosks. The pilot will show the real figure for Safia.",
  },
};
