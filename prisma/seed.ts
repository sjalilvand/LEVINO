/**
 * Seed داده نمونه LEVINO — بر اساس گروه‌های کالایی بخش ۱-۲ و ویژگی‌های بخش ۵ سند جامع
 * اجرا: npm run db:seed
 */
import { PrismaClient } from "@prisma/client";
import { HEATER_PRODUCTS, HEATER_BRANDS, PRICE_REFRESH } from "./heater-catalog";

const db = new PrismaClient();

const T = (tomans: number) => BigInt(Math.round(tomans * 10)); // تومان → ریال
const day = (n: number) => new Date(Date.now() + n * 86400000);

/** مولد اعداد شبه‌تصادفی قطعی (برای تولید پایدار داده) */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

async function main() {
  console.log("پاک‌سازی داده‌های قبلی ...");
  const tables = [
    db.installmentSchedule, db.creditApplication, db.installmentPlan, db.creditProvider,
    db.reconciliationRun, db.settlement, db.refund, db.paymentAttempt, db.payment,
    db.orderStatusHistory, db.returnItem, db.returnRequest, db.installation,
    db.shipmentEvent, db.shipment, db.orderItem, db.order, db.cartItem, db.cart,
    db.coupon, db.importRow, db.importJob, db.externalRecord, db.externalSource,
    db.priceHistory, db.productAttribute, db.productImage, db.productDocument,
    db.inventoryBalance, db.stockMovement, db.product, db.categoryAttribute, db.category,
    db.brand, db.warehouse, db.contract, db.supplierUser, db.supplier, db.user, db.address,
    db.session, db.otpCode, db.auditLog, db.setting,
  ];
  for (const t of tables as unknown as { deleteMany(): Promise<unknown> }[]) await t.deleteMany();

  console.log("تنظیمات پایه ...");
  const settings: [string, string][] = [
    ["currency_storage", "IRR"],
    ["currency_display", "TOMAN"],
    ["shipping_normal_fee_irr", "890000"],
    ["shipping_cargo_base_irr", "3500000"],
    ["shipping_cargo_per_extra_item_irr", "1200000"],
    ["shipping_free_threshold_irr", "300000000"],
    ["order_expiry_hours", "24"],
  ];
  for (const [key, value] of settings) await db.setting.create({ data: { key, value } });

  console.log("کاربران ...");
  const admin = await db.user.create({ data: { phone: "09120000001", name: "مدیر سامانه", role: "ADMIN" } });
  const catalog = await db.user.create({ data: { phone: "09120000003", name: "مدیر کاتالوگ", role: "CATALOG" } });
  const finance = await db.user.create({ data: { phone: "09120000004", name: "کارشناس مالی", role: "FINANCE" } });
  const supplierUser = await db.user.create({ data: { phone: "09120000002", name: "کاربر کارخانه البرز", role: "SUPPLIER" } });
  const customer = await db.user.create({ data: { phone: "09120000010", name: "علی رضایی", role: "CUSTOMER" } });
  await db.address.create({
    data: {
      userId: customer.id, title: "خانه", province: "تهران", city: "تهران",
      line: "سعادت‌آباد، خیابان علامه شمالی، پلاک ۱۲، واحد ۳",
      receiverName: "علی رضایی", receiverPhone: "09120000010", isDefault: true,
    },
  });
  await db.address.create({
    data: {
      userId: customer.id, title: "محل کار", province: "تهران", city: "تهران",
      line: "میدان آرژانتین، برج فلز، طبقه ۵",
      receiverName: "علی رضایی", receiverPhone: "09120000010", isDefault: false,
    },
  });

  console.log("تأمین‌کنندگان و انبارها ...");
  const alborz = await db.supplier.create({
    data: {
      code: "SUP-ALBORZ", name: "صنایع سرمایشی و گرمایشی البرز",
      legalName: "شرکت صنایع سرمایشی و گرمایشی البرز (سهامی خاص)",
      phone: "02133445566", email: "sales@alborz-appliance.ir",
      address: "شهرک صنعتی اشتهارد، خیابان دوم", website: "https://alborz-appliance.ir",
      commissionPercent: 6, settlementPeriodDays: 30, notes: "کالاهای سرمایشی، گرمایشی و باربری",
    },
  });
  const pars = await db.supplier.create({
    data: {
      code: "SUP-PARS", name: "گروه تولیدی خانگی پارس",
      legalName: "گروه تولیدی خانگی پارس",
      phone: "02177889900", email: "info@pars-home.ir",
      address: "تهران، جاده مخصوص کرج، کیلومتر ۱۰", website: "https://pars-home.ir",
      commissionPercent: 8, settlementPeriodDays: 45, notes: "کالاهای آشپزخانه، شست‌وشو و صوتی‌تصویری",
    },
  });
  await db.supplierUser.create({ data: { userId: supplierUser.id, supplierId: alborz.id } });

  await db.contract.create({
    data: { supplierId: alborz.id, title: "قرارداد تأمین کالاهای سرمایشی و گرمایشی", startDate: day(-90), endDate: day(270), commissionPercent: 6,
      terms: JSON.stringify({ returnPolicy: "مرجوعی تا ۷ روز", warrantyLiability: "کارخانه", slaDeliveryDays: 3 }) },
  });
  await db.contract.create({
    data: { supplierId: pars.id, title: "قرارداد تأمین کالاهای خانگی پارس", startDate: day(-60), endDate: day(300), commissionPercent: 8,
      terms: JSON.stringify({ returnPolicy: "مرجوعی تا ۱۴ روز", warrantyLiability: "مشترک", slaDeliveryDays: 2 }) },
  });

  const whCentral = await db.warehouse.create({ data: { name: "انبار مرکزی تهران", city: "تهران", isCentral: true } });
  await db.warehouse.create({ data: { name: "انبار کارخانه البرز", supplierId: alborz.id, city: "اشتهارد" } });
  await db.warehouse.create({ data: { name: "انبار پارس", supplierId: pars.id, city: "تهران" } });

  console.log("برندها ...");
  const brandNames: [string, string][] = [
    ["اسنوا", "SNOWA"], ["سامسونگ", "SAMSUNG"], ["امرسان", "EMERSON"], ["ال‌جی", "LG"],
    ["بوش", "BOSCH"], ["فیلیپس", "PHILIPS"], ["ایکس‌ویژن", "XVISION"], ["گلدیران", "GOLDIRAN"],
    ["ایران رادیاتور", "IRAN-RADIATOR"], ["دی‌لونگی", "DELONGHI"], ["مایر", "MAYER"], ["سانویی", "SANOEI"],
    ...HEATER_BRANDS,
  ];
  const brands: Record<string, { id: string }> = {};
  for (const [name, latin] of brandNames) {
    brands[name] = await db.brand.create({ data: { name, nameLatin: latin } });
  }

  console.log("دسته‌ها و ویژگی‌های پویا (بخش ۵ سند) ...");
  type AttrDef = [key: string, name: string, type: string, unit: string | null, options: string[] | null, required: boolean, filterable: boolean];
  const groups: { slug: string; name: string; icon: string; leaves: { slug: string; name: string; attrs: AttrDef[] }[] }[] = [
    {
      slug: "cooling", name: "سرمایشی و تهویه", icon: "/products/cat-cooling.svg",
      leaves: [
        { slug: "split-cooler", name: "کولر گازی و اسپلیت", attrs: [
          ["btu", "ظرفیت", "NUMBER", "BTU", null, true, true],
          ["inverter", "اینورتر", "BOOLEAN", null, null, false, true],
          ["refrigerant", "گاز مبرد", "ENUM", null, ["R410a", "R32", "R22"], false, true],
          ["coverage", "محدوده سرمایش", "NUMBER", "متر مربع", null, false, false],
        ] },
        { slug: "fan", name: "پنکه و فن", attrs: [
          ["power_w", "توان مصرفی", "NUMBER", "وات", null, true, true],
          ["oscillation", "نوسان‌دار", "BOOLEAN", null, null, false, true],
          ["levels", "تعداد سرعت", "NUMBER", null, null, false, false],
        ] },
        { slug: "air-purifier", name: "تصفیه هوا", attrs: [
          ["area_m2", "محدوده پوشش", "NUMBER", "متر مربع", null, true, true],
          ["filters", "نوع فیلتر", "ENUM", null, ["HEPA", "کربن فعال", "یونیزه"], false, true],
          ["cadr", "نرخ تصفیه", "NUMBER", "m³/h", null, false, false],
        ] },
      ],
    },
    {
      slug: "heating", name: "گرمایشی", icon: "/products/cat-heating.svg",
      leaves: [
        { slug: "heater", name: "بخاری و پکیج", attrs: [
          ["fuel", "نوع سوخت", "ENUM", null, ["گاز شهری", "برقی", "گاز مایع", "نفت"], true, true],
          ["thermal_power", "توان حرارتی", "NUMBER", "کیلوکالری/ساعت", null, false, true],
          ["efficiency", "راندمان", "NUMBER", "درصد", null, false, false],
          ["safety_sensor", "حسگر ایمنی", "BOOLEAN", null, null, false, false],
        ] },
      ],
    },
    {
      slug: "kitchen", name: "آشپزخانه", icon: "/products/cat-kitchen.svg",
      leaves: [
        { slug: "fridge", name: "یخچال و فریزر", attrs: [
          ["type", "نوع", "ENUM", null, ["ساید بای ساید", "دو در", "فریزر بالایی", "مینی‌بار"], true, true],
          ["capacity_l", "ظرفیت", "NUMBER", "لیتر", null, true, true],
          ["energy_rating", "رتبه انرژی", "ENUM", null, ["A++", "A+", "A", "B"], false, true],
          ["doors", "تعداد در", "NUMBER", null, null, false, false],
          ["compressor", "کمپرسور", "ENUM", null, ["اینورتر", "معمولی"], false, true],
        ] },
        { slug: "microwave", name: "مایکروویو", attrs: [
          ["capacity_l", "ظرفیت", "NUMBER", "لیتر", null, true, false],
          ["power_w", "توان", "NUMBER", "وات", null, true, true],
          ["grill", "گریل‌دار", "BOOLEAN", null, null, false, true],
          ["type", "نوع", "ENUM", null, ["سولو", "گریل", "کانوکشن"], false, true],
        ] },
        { slug: "gas-stove", name: "اجاق گاز", attrs: [
          ["burners", "تعداد شعله", "NUMBER", null, null, true, true],
          ["fuel", "نوع سوخت", "ENUM", null, ["گاز شهری", "گاز مایع"], true, true],
          ["oven", "فر‌دار", "BOOLEAN", null, null, false, true],
          ["body", "بدنه", "ENUM", null, ["استیل", "رنگ‌پودی", "سیمی"], false, true],
        ] },
      ],
    },
    {
      slug: "cleaning", name: "شست‌وشو و نظافت", icon: "/products/cat-cleaning.svg",
      leaves: [
        { slug: "washer", name: "لباسشویی", attrs: [
          ["capacity_kg", "ظرفیت", "NUMBER", "کیلوگرم", null, true, true],
          ["rpm", "دور موتور", "NUMBER", "دور/دقیقه", null, false, true],
          ["motor", "نوع موتور", "ENUM", null, ["اینورتر بلت‌لس", "معمولی"], false, true],
          ["programs", "تعداد برنامه", "NUMBER", null, null, false, false],
          ["type", "نوع", "ENUM", null, ["اتوماتیک", "دو طبل"], true, true],
        ] },
        { slug: "vacuum", name: "جاروبرقی", attrs: [
          ["power_w", "توان", "NUMBER", "وات", null, true, true],
          ["tank_type", "مخزن", "ENUM", null, ["کیسه‌دار", "بدون کیسه", "آب‌وخاک"], false, true],
          ["filter", "فیلتر", "ENUM", null, ["HEPA", "معمولی"], false, false],
          ["noise_db", "میزان صدا", "NUMBER", "دسی‌بل", null, false, false],
          ["weight_kg", "وزن", "NUMBER", "کیلوگرم", null, false, false],
        ] },
      ],
    },
    {
      slug: "av", name: "صوتی و تصویری", icon: "/products/cat-av.svg",
      leaves: [
        { slug: "tv", name: "تلویزیون", attrs: [
          ["size_inch", "اندازه", "NUMBER", "اینچ", null, true, true],
          ["resolution", "وضوح", "ENUM", null, ["HD", "Full HD", "4K", "8K"], true, true],
          ["panel", "پنل", "ENUM", null, ["LED", "QLED", "OLED"], false, true],
          ["refresh_hz", "نرخ نوسازی", "NUMBER", "هرتز", null, false, true],
          ["os", "سیستم‌عامل", "ENUM", null, ["Tizen", "webOS", "Android", "Google TV"], false, true],
          ["hdr", "پشتیبانی HDR", "BOOLEAN", null, null, false, true],
        ] },
      ],
    },
    {
      slug: "home", name: "خانه و دکوراسیون", icon: "/products/cat-home.svg",
      leaves: [
        { slug: "carpet", name: "فرش", attrs: [
          ["dims", "ابعاد", "STRING", null, null, true, false],
          ["shane", "شانه", "NUMBER", null, null, true, true],
          ["density", "تراکم", "NUMBER", null, null, false, true],
          ["material", "جنس نخ", "ENUM", null, ["اکریلیک", "پشم", "ابریشم", "پلی‌پروپیلن"], true, true],
          ["color", "رنگ", "STRING", null, null, false, false],
          ["design", "طرح", "STRING", null, null, false, false],
        ] },
        { slug: "iron", name: "اتو", attrs: [
          ["power_w", "توان", "NUMBER", "وات", null, true, true],
          ["steam_rate", "بخاردهی", "NUMBER", "گرم/دقیقه", null, false, false],
          ["pressure_bar", "فشار", "NUMBER", "بار", null, false, false],
          ["tank_ml", "مخزن", "NUMBER", "میلی‌لیتر", null, false, false],
          ["soleplate", "کفی", "ENUM", null, ["سرامیکی", "استیل", "آلومینیومی"], false, true],
        ] },
      ],
    },
  ];

  const cats: Record<string, { id: string; attrIds: Record<string, string> }> = {};
  let groupOrder = 0;
  for (const g of groups) {
    const parent = await db.category.create({
      data: { slug: g.slug, name: g.name, icon: g.icon, order: groupOrder++ },
    });
    cats[g.slug] = { id: parent.id, attrIds: {} };
    let leafOrder = 0;
    for (const leaf of g.leaves) {
      const c = await db.category.create({
        data: { slug: leaf.slug, name: leaf.name, parentId: parent.id, icon: g.icon, order: leafOrder++ },
      });
      cats[leaf.slug] = { id: c.id, attrIds: {} };
      let aOrder = 0;
      for (const [key, name, type, unit, options, required, filterable] of leaf.attrs) {
        const a = await db.categoryAttribute.create({
          data: {
            categoryId: c.id, key, name, type, unit,
            options: options ? JSON.stringify(options) : null,
            isRequired: required, isFilterable: filterable, order: aOrder++,
          },
        });
        cats[leaf.slug].attrIds[key] = a.id;
      }
    }
  }

  console.log("محصولات ...");
  type PDef = {
    sku: string; name: string; latin?: string; model?: string; brand: string; leaf: string;
    supplier: string; price: number; market?: number; supplierPrice?: number;
    attrs: Record<string, string>; heavy?: boolean; install?: boolean; featured?: boolean;
    warrantyMonths: number; warrantyProvider?: string; weight?: number; short: string;
    stock: number; supplierStock?: number;
  };
  const P: PDef[] = [
    { sku: "RF-100", name: "یخچال فریزدار اسنوا ۳۲۰ لیتر مدل SN-FD320", latin: "SNOWA SN-FD320", brand: "اسنوا", leaf: "fridge", supplier: "SUP-PARS",
      price: 42000000, market: 45500000, supplierPrice: 37500000,
      attrs: { type: "دو در", capacity_l: "320", energy_rating: "A+", doors: "2", compressor: "اینورتر" },
      warrantyMonths: 60, warrantyProvider: "اسنوا", weight: 72000, featured: true,
      short: "یخچال فریزدار با کمپرسور اینورتر، نور LED و آبسردکن داخلی.", stock: 14 },
    { sku: "RF-101", name: "یخچال ساید بای ساید سامسونگ ۶۸۰ لیتر مدل RS74", latin: "SAMSUNG RS74", brand: "سامسونگ", leaf: "fridge", supplier: "SUP-PARS",
      price: 128000000, market: 139000000, supplierPrice: 112000000,
      attrs: { type: "ساید بای ساید", capacity_l: "680", energy_rating: "A++", doors: "2", compressor: "اینورتر" },
      heavy: true, warrantyMonths: 36, warrantyProvider: "سامسونگ خدمت", weight: 108000, featured: true,
      short: "ساید بای ساید با فناوری Twin Cooling Plus و دیسپنسر یخ و آب.", stock: 6, supplierStock: 4 },
    { sku: "RF-102", name: "یخچال دو در امرسان ۲۶۰ لیتر مدل EBR-260", latin: "EMERSON EBR-260", brand: "امرسان", leaf: "fridge", supplier: "SUP-PARS",
      price: 24500000, market: 26900000, supplierPrice: 20800000,
      attrs: { type: "دو در", capacity_l: "260", energy_rating: "A", doors: "2", compressor: "معمولی" },
      warrantyMonths: 24, warrantyProvider: "امرسان", weight: 58000,
      short: "یخچال اقتصادی با طراحی جمع‌وجو مناسب آپارتمان.", stock: 22 },
    { sku: "MW-110", name: "مایکروویو ال‌جی ۲۵ لیتری مدل MS2535GIS", latin: "LG MS2535GIS", brand: "ال‌جی", leaf: "microwave", supplier: "SUP-PARS",
      price: 9800000, market: 10900000, supplierPrice: 8300000,
      attrs: { capacity_l: "25", power_w: "1000", grill: "true", type: "کانوکشن" },
      warrantyMonths: 18, warrantyProvider: "ال‌جی", weight: 17000,
      short: "مایکروویو کانوکشن با گریل کوارتز و ۹۹ برنامه پخت.", stock: 18 },
    { sku: "ST-115", name: "اجاق گاز ۵ شعله استیل مدل PAG-5ST", latin: "PAG-5ST", brand: "ایران رادیاتور", leaf: "gas-stove", supplier: "SUP-PARS",
      price: 21500000, market: 23800000, supplierPrice: 18200000,
      attrs: { burners: "5", fuel: "گاز شهری", oven: "true", body: "استیل" },
      warrantyMonths: 36, warrantyProvider: "ایران رادیاتور", weight: 46000,
      short: "اجاق گاز استیل با فر بزرگ و ترموکوپل ایمنی.", stock: 11 },
    { sku: "TV-200", name: "تلویزیون ۵۵ اینچ سامسونگ QLED 4K مدل QN55Q70C", latin: "SAMSUNG QN55Q70C", brand: "سامسونگ", leaf: "tv", supplier: "SUP-PARS",
      price: 62000000, market: 68500000, supplierPrice: 54000000,
      attrs: { size_inch: "55", resolution: "4K", panel: "QLED", refresh_hz: "120", os: "Tizen", hdr: "true" },
      warrantyMonths: 36, warrantyProvider: "سامسونگ خدمت", weight: 21000, featured: true,
      short: "QLED 4K با پردازنده Quantum HDR و Design AirSlim.", stock: 9 },
    { sku: "TV-201", name: "تلویزیون ۴۳ اینچ اسنوا هوشمند Full HD مدل STV-43FHD", latin: "SNOWA STV-43FHD", brand: "اسنوا", leaf: "tv", supplier: "SUP-PARS",
      price: 17900000, market: 19400000, supplierPrice: 15400000,
      attrs: { size_inch: "43", resolution: "Full HD", panel: "LED", refresh_hz: "60", os: "Android", hdr: "false" },
      warrantyMonths: 24, warrantyProvider: "اسنوا", weight: 11000,
      short: "تلویزیون هوشمند اقتصادی با اندروید ۱۱.", stock: 25 },
    { sku: "TV-202", name: "تلویزیون ۶۵ اینچ ال‌جی OLED evo مدل OLED65C4", latin: "LG OLED65C4", brand: "ال‌جی", leaf: "tv", supplier: "SUP-PARS",
      price: 148000000, market: 158000000, supplierPrice: 131000000,
      attrs: { size_inch: "65", resolution: "4K", panel: "OLED", refresh_hz: "120", os: "webOS", hdr: "true" },
      heavy: true, warrantyMonths: 36, warrantyProvider: "ال‌جی", weight: 29000,
      short: "OLED evo با پردازنده α9 نسل هفتم و Dolby Vision.", stock: 4 },
    { sku: "CP-300", name: "فرش ماشینی ۵۰۰ شانه ۶ متری طرح لچک ترنج", latin: "MACHINE-500-6M", brand: "مایر", leaf: "carpet", supplier: "SUP-ALBORZ",
      price: 12500000, market: 14200000, supplierPrice: 9900000,
      attrs: { dims: "250×400", shane: "500", density: "1200", material: "اکریلیک", color: "لاکی", design: "لچک ترنج" },
      heavy: true, warrantyMonths: 12, warrantyProvider: "مایر", weight: 22000,
      short: "فرش ماشینی اکریلیک حریر با رج‌شمار ۵۰۰.", stock: 30, supplierStock: 40 },
    { sku: "CP-301", name: "فرش ۷۰۰ شانه ۳ متری ابریشم‌آمیخته طرح فصول", latin: "MACHINE-700-3M", brand: "مایر", leaf: "carpet", supplier: "SUP-ALBORZ",
      price: 8900000, market: 10100000, supplierPrice: 7100000,
      attrs: { dims: "200×300", shane: "700", density: "1500", material: "ابریشم", color: "سرمه‌ای", design: "فصول چهارگانه" },
      heavy: true, warrantyMonths: 12, warrantyProvider: "مایر", weight: 13000,
      short: "فرش ظریف ۷۰۰ شانه با درج ابریشم و نقش فصول.", stock: 24 },
    { sku: "WM-400", name: "لباسشویی ۹ کیلویی اسنوا اینورتر مدل WM-9012X", latin: "SNOWA WM-9012X", brand: "اسنوا", leaf: "washer", supplier: "SUP-PARS",
      price: 38500000, market: 42000000, supplierPrice: 33500000,
      attrs: { capacity_kg: "9", rpm: "1400", motor: "اینورتر بلت‌لس", programs: "15", type: "اتوماتیک" },
      heavy: true, warrantyMonths: 60, warrantyProvider: "اسنوا", weight: 74000, featured: true,
      short: "لباسشویی اینورتر با موتور بلت‌لس و برنامه ضدحساسیت.", stock: 12 },
    { sku: "WM-401", name: "لباسشویی ۷ کیلویی ایرپول مدل ILW-712", latin: "IRAPOOL ILW-712", brand: "مایر", leaf: "washer", supplier: "SUP-PARS",
      price: 21800000, market: 24300000, supplierPrice: 18900000,
      attrs: { capacity_kg: "7", rpm: "1000", motor: "معمولی", programs: "12", type: "اتوماتیک" },
      heavy: true, warrantyMonths: 24, warrantyProvider: "ایرپول", weight: 62000,
      short: "لباسشویی اتوماتیک اقتصادی با شست‌وشوی سریع.", stock: 16 },
    { sku: "VC-410", name: "جاروبرقی بوش ۲۲۰۰ وات کیسه‌دار مدل BGL8PRO5", latin: "BOSCH BGL8PRO5", brand: "بوش", leaf: "vacuum", supplier: "SUP-PARS",
      price: 8400000, market: 9200000, supplierPrice: 7100000,
      attrs: { power_w: "2200", tank_type: "کیسه‌دار", filter: "HEPA", noise_db: "78", weight_kg: "5.5" },
      warrantyMonths: 24, warrantyProvider: "بوش", weight: 5500,
      short: "جاروبرقی کیسه‌دار با تکنولوژی SelfClean و قابلیت مکش بالا.", stock: 20 },
    { sku: "VC-411", name: "جاروبرقی بدون کیسه فیلیپس مدل FC9352", latin: "PHILIPS FC9352", brand: "فیلیپس", leaf: "vacuum", supplier: "SUP-PARS",
      price: 6700000, market: 7500000, supplierPrice: 5600000,
      attrs: { power_w: "1900", tank_type: "بدون کیسه", filter: "HEPA", noise_db: "80", weight_kg: "4.8" },
      warrantyMonths: 18, warrantyProvider: "فیلیپس", weight: 4800,
      short: "جاروبرقی Cyclone با مخزن ۱.۵ لیتری PowerCyclone 5.", stock: 26 },
    { sku: "AC-500", name: "کولر گازی اسپلیت ۳۶۰۰۰ اینورتر مدل GSH-36INV", latin: "GSH-36INV", brand: "گلدیران", leaf: "split-cooler", supplier: "SUP-ALBORZ",
      price: 78000000, market: 84000000, supplierPrice: 66000000,
      attrs: { btu: "36000", inverter: "true", refrigerant: "R410a", coverage: "40" },
      heavy: true, install: true, warrantyMonths: 60, warrantyProvider: "گلدیران", weight: 58000, featured: true,
      short: "اسپلیت اینورتر ۳۶ هزار با گاز R410a و سرمایش سریع.", stock: 8, supplierStock: 10 },
    { sku: "AC-501", name: "کولر گازی اسپلیت ۲۴۰۰۰ مدل XV-24FIX", latin: "XVISION XV-24FIX", brand: "ایکس‌ویژن", leaf: "split-cooler", supplier: "SUP-ALBORZ",
      price: 39500000, market: 43500000, supplierPrice: 33000000,
      attrs: { btu: "24000", inverter: "false", refrigerant: "R32", coverage: "25" },
      heavy: true, install: true, warrantyMonths: 36, warrantyProvider: "ایکس‌ویژن", weight: 46000,
      short: "اسپلیت ۲۴ هزار با کمپرسور قوی و بدنه ضدخوردگی.", stock: 15, supplierStock: 20 },
    { sku: "FAN-502", name: "پنکه ایستاده مایر ۴ سرعته مدل MF-16ST", latin: "MAYER MF-16ST", brand: "مایر", leaf: "fan", supplier: "SUP-ALBORZ",
      price: 4900000, market: 5400000, supplierPrice: 3800000,
      attrs: { power_w: "65", oscillation: "true", levels: "4" },
      warrantyMonths: 12, warrantyProvider: "مایر", weight: 6500,
      short: "پنکه ایستاده با تایمر ۷.۵ ساعته و کنترل از راه دور.", stock: 40 },
    { sku: "AP-510", name: "تصفیه هوا فیلیپس ۴۰ متر مربع مدل AC1715", latin: "PHILIPS AC1715", brand: "فیلیپس", leaf: "air-purifier", supplier: "SUP-PARS",
      price: 13700000, market: 15200000, supplierPrice: 11400000,
      attrs: { area_m2: "40", filters: "HEPA", cadr: "300" },
      warrantyMonths: 24, warrantyProvider: "فیلیپس", weight: 7600,
      short: "تصفیه هوا با فیلتر HEPA NanoCloud و حسگر هوشمند PM2.5.", stock: 13 },
    { sku: "HT-600", name: "بخاری گازی گلدیران ۲۵ هزار مدل GSH-25", latin: "GOLDIRAN GSH-25", brand: "گلدیران", leaf: "heater", supplier: "SUP-ALBORZ",
      price: 14500000, market: 15900000, supplierPrice: 12100000,
      attrs: { fuel: "گاز شهری", thermal_power: "25000", efficiency: "82", safety_sensor: "true" },
      install: true, warrantyMonths: 36, warrantyProvider: "گلدیران", weight: 14500,
      short: "بخاری گازی پایه‌دار با حسگر ایمنی اکسیژن.", stock: 19, supplierStock: 25 },
    { sku: "HT-601", name: "پکیج دیواری ایران رادیاتور ۲۴ هزار مدل CR-24FF", latin: "IRAN-RADIATOR CR-24FF", brand: "ایران رادیاتور", leaf: "heater", supplier: "SUP-ALBORZ",
      price: 29000000, market: 31500000, supplierPrice: 24500000,
      attrs: { fuel: "گاز شهری", thermal_power: "24000", efficiency: "93", safety_sensor: "true" },
      heavy: true, install: true, warrantyMonths: 60, warrantyProvider: "ایران رادیاتور", weight: 38000,
      short: "پکیج فن‌دار با مبدل استیل و راندمان بالا.", stock: 10, supplierStock: 8 },
    { sku: "HT-602", name: "هیتر برقی دی‌لونگی ۲۰۰۰ وات مدل TRD4-2000T", latin: "DELONGHI TRD4-2000T", brand: "دی‌لونگی", leaf: "heater", supplier: "SUP-ALBORZ",
      price: 6800000, market: 7400000, supplierPrice: 5500000,
      attrs: { fuel: "برقی", thermal_power: "2000", efficiency: "100", safety_sensor: "true" },
      warrantyMonths: 24, warrantyProvider: "دی‌لونگی", weight: 11000,
      short: "هیتر روغنی دی‌لونگی با ترموستات و محافظ بیش‌گرم.", stock: 21 },
    { sku: "IR-700", name: "اتو بخار با مخزن فیلیپس ۲۴۰۰ وات مدل PSG7040", latin: "PHILIPS PSG7040", brand: "فیلیپس", leaf: "iron", supplier: "SUP-PARS",
      price: 11900000, market: 13400000, supplierPrice: 9600000,
      attrs: { power_w: "2400", steam_rate: "140", pressure_bar: "6.5", tank_ml: "1800", soleplate: "سرامیکی" },
      warrantyMonths: 24, warrantyProvider: "فیلیپس", weight: 5900, featured: true,
      short: "سیستم اتوکشی با مخزن جدا و فشار بخار ۶.۵ بار.", stock: 17 },
    { sku: "IR-701", name: "اتو بخار دستی سانویی ۲۰۰۰ وات مدل SD-2000", latin: "SANOEI SD-2000", brand: "سانویی", leaf: "iron", supplier: "SUP-PARS",
      price: 5200000, market: 5900000, supplierPrice: 4100000,
      attrs: { power_w: "2000", steam_rate: "45", pressure_bar: "0", tank_ml: "300", soleplate: "استیل" },
      warrantyMonths: 12, warrantyProvider: "سانویی", weight: 1400,
      short: "اتو بخار دستی با بدنه سرامیکی و کشیدن بدون خمیدگی.", stock: 35 },
  ];

  // بخاری‌های v1.3.0 — داده واقعی ترب (عکس و قیمت)
  P.push(...HEATER_PRODUCTS.map((h) => ({
    sku: h.sku, name: h.name, latin: h.latin, brand: h.brand, leaf: "heater", supplier: "SUP-ALBORZ",
    price: h.cash, market: h.market, supplierPrice: h.supplierPrice,
    attrs: h.attrs as Record<string, string>,
    warrantyMonths: h.warrantyMonths, warrantyProvider: h.brand, weight: h.weight,
    featured: h.featured, short: h.short, stock: h.stock,
  })));
  // قیمت‌های به‌روز ۱۴۰۵ — منبع واحد با catalog-refresh
  for (const p of P) {
    const r = PRICE_REFRESH[p.sku];
    if (r) { p.price = r.cash; p.market = r.market; p.supplierPrice = r.supplier; }
  }

  const products: Record<string, { id: string; priceCash: bigint; name: string; qty: number }> = {};
  for (const p of P) {
    const sup = p.supplier === "SUP-ALBORZ" ? alborz.id : pars.id;
    const prod = await db.product.create({
      data: {
        sku: p.sku, nameFa: p.name, nameLatin: p.latin, model: p.latin,
        brandId: brands[p.brand].id, categoryId: cats[p.leaf].id, supplierId: sup,
        shortDesc: p.short,
        description: `${p.name} — محصولی از ${p.brand} با ضمانت رسمی ${p.warrantyProvider ?? p.brand} به مدت ${p.warrantyMonths} ماه. گارانتی و خدمات پس از فروش در سراسر کشور برقرار است. (شرح کامل در نسخه تولیدی تکمیل می‌شود)`,
        packageContents: "دستگاه اصلی، دفترچه راهنما، کارت ضمانت، لوازم جانبی پایه",
        priceCash: T(p.price), priceMarket: T(p.market ?? p.price * 1.08),
        priceSupplier: T(p.supplierPrice ?? p.price * 0.88),
        status: "PUBLISHED", warrantyMonths: p.warrantyMonths, warrantyProvider: p.warrantyProvider ?? p.brand,
        weightGrams: p.weight ?? 8000, isHeavy: p.heavy ?? false, requiresInstall: p.install ?? false,
        featured: p.featured ?? false, mainImage: `/products/${p.sku}.jpg`,
      },
    });
    products[p.sku] = { id: prod.id, priceCash: T(p.price), name: p.name, qty: p.stock };

    for (const [k, v] of Object.entries(p.attrs)) {
      const attrId = cats[p.leaf].attrIds[k];
      if (!attrId) continue;
      await db.productAttribute.create({ data: { productId: prod.id, attributeId: attrId, value: v } });
    }
    await db.productImage.create({
      data: { productId: prod.id, url: `/products/${p.sku}.svg`, alt: p.name, isMain: true, order: 0 },
    });
    await db.productDocument.create({
      data: { productId: prod.id, title: `دفترچه راهنما ${p.name}`, url: `/products/${p.sku}.svg`, type: "MANUAL" },
    });
    await db.productDocument.create({
      data: { productId: prod.id, title: `برگه ضمانت ${p.warrantyProvider ?? p.brand}`, url: `/products/${p.sku}.svg`, type: "WARRANTY" },
    });

    // موجودی: انبار مرکزی + انبار تأمین‌کننده
    await db.inventoryBalance.create({
      data: { productId: prod.id, warehouseId: whCentral.id, qty: p.stock },
    });
    if (p.supplierStock) {
      const supWh = await db.warehouse.findFirst({ where: { supplierId: sup } });
      if (supWh) await db.inventoryBalance.create({ data: { productId: prod.id, warehouseId: supWh.id, qty: p.supplierStock } });
    }

    // تاریخچه قیمت ۴۵ روزه (داخلی + بازار) — بخش ۱۰ سند
    const rand = rng(p.sku.split("").reduce((a, c) => a + c.charCodeAt(0), 7));
    const pts = 45;
    const walk: bigint[] = [];
    let cur = Number(prod.priceCash) * (1 + (rand() - 0.35) * 0.14);
    for (let i = 0; i < pts; i++) {
      const target = Number(prod.priceCash);
      cur = cur * 0.86 + target * 0.14 * (1 + (rand() - 0.5) * 0.016);
      walk.push(BigInt(Math.round(cur)));
    }
    walk[pts - 1] = prod.priceCash;
    for (let i = 0; i < pts; i++) {
      await db.priceHistory.create({
        data: {
          productId: prod.id, source: "INTERNAL", priceType: "CASH",
          amount: walk[i], recordedAt: day(-(pts - 1 - i)),
          discountPercent: Number(prod.priceCash) > Number(walk[i]) ? Math.round(((Number(prod.priceCash) - Number(walk[i])) / Number(prod.priceCash)) * 100) : 0,
        },
      });
    }
    let mkt = Number(prod.priceMarket ?? prod.priceCash) * (1 + (rand() - 0.5) * 0.05);
    for (let i = 0; i < pts; i++) {
      const target = Number(prod.priceMarket ?? prod.priceCash);
      mkt = mkt * 0.85 + target * 0.15 * (1 + (rand() - 0.5) * 0.02);
      await db.priceHistory.create({
        data: { productId: prod.id, source: "MARKET", priceType: "MARKET", amount: BigInt(Math.round(mkt)), recordedAt: day(-(pts - 1 - i)) },
      });
    }
  }

  console.log("منابع بیرونی (طبق بخش ۹ سند — منوط به قرارداد) ...");
  await db.externalSource.create({
    data: { name: "ترب (Torob)", type: "API", baseUrl: "https://api.torob.com", status: "PENDING_CONTRACT",
      note: "از مسیر مستندات Torob-Sync و دسترسی مورد تأیید ترب؛ جهت اتصال فروشگاه به ترب، نه استخراج آزادانه داده رقبا. مستند: github.com/torob/Torob-Sync" },
  });
  await db.externalSource.create({
    data: { name: "دیجی‌کالا (Seller API)", type: "API", status: "PENDING_CONTRACT",
      note: "نیازمند مستندات رسمی Seller/Partner یا قرارداد/فید توافق‌شده. خزش آزادانه مجاز نیست." },
  });
  await db.externalSource.create({
    data: { name: "باسلام", type: "API", status: "PENDING_CONTRACT",
      note: "نیازمند اتصال رسمی، فید یا فایل مورد توافق." },
  });

  console.log("اعتباردهندگان و طرح‌های اقساط (بخش‌های ۱۳ و ۱۴ سند — نمونه دمو تا عقد قرارداد) ...");
  const tara = await db.creditProvider.create({
    data: { code: "tara", name: "تارا (نمونه دمو)", active: true,
      note: "فعال‌سازی واقعی فقط پس از قرارداد، احراز API و تست sandbox انجام می‌شود.",
      settings: JSON.stringify({ sandbox: true, webhookVerified: false }) },
  });
  const omidpay = await db.creditProvider.create({
    data: { code: "omidpay", name: "امیدپی", active: false,
      note: "گزینه کارفرما؛ هویت حقوقی، ماهیت سرویس، API و قرارداد باید پیش از فعال‌سازی احراز شود." },
  });
  await db.creditProvider.create({
    data: { code: "digipay", name: "دیجی‌پی", active: false,
      note: "نیازمند احراز پذیرندگی، سقف، کارمزد، مسئولیت نکول و API." },
  });
  await db.creditProvider.create({
    data: { code: "snappay", name: "اسنپ‌پی", active: false,
      note: "نیازمند احراز شرایط پذیرش، کالاهای مجاز، تسویه و مرجوعی." },
  });

  const plan1 = await db.installmentPlan.create({
    data: {
      providerId: tara.id, title: "خرید اقساطی استاندارد تارا", minAmount: T(3000000), maxAmount: T(200000000),
      downPaymentPercent: 20, monthsOptions: JSON.stringify([3, 6, 9, 12]), feePercent: 18, serviceFee: T(200000),
      active: true, priority: 10,
    },
  });
  await db.installmentPlan.create({
    data: {
      providerId: tara.id, title: "طرح اقساط کالاهای گران‌قیمت", minAmount: T(80000000), maxAmount: T(500000000),
      downPaymentPercent: 30, monthsOptions: JSON.stringify([6, 12, 18]), feePercent: 24, serviceFee: T(500000),
      active: true, priority: 5,
    },
  });
  await db.installmentPlan.create({
    data: {
      providerId: omidpay.id, title: "طرح امیدپی (غیرفعال تا قرارداد)", minAmount: T(5000000), maxAmount: T(150000000),
      downPaymentPercent: 25, monthsOptions: JSON.stringify([4, 8, 12]), feePercent: 20, serviceFee: T(300000),
      active: false,
    },
  });

  console.log("کد تخفیف ...");
  await db.coupon.create({
    data: { code: "WELCOME10", type: "PERCENT", value: 10, minCart: T(5000000), maxDiscount: T(20000000),
      expiresAt: day(60), usageLimit: 1000 },
  });

  console.log("سفارش‌های نمونه ...");
  const addressJson = JSON.stringify({
    title: "خانه", province: "تهران", city: "تهران",
    line: "سعادت‌آباد، خیابان علامه شمالی، پلاک ۱۲، واحد ۳",
    receiverName: "علی رضایی", receiverPhone: "09120000010",
  });

  // سفارش ۱: نقدی تکمیل‌شده
  const o1 = await db.order.create({
    data: {
      code: "LEV-1001", userId: customer.id, status: "COMPLETED", method: "CASH",
      subtotal: T(24600000), discount: T(2000000), shipping: T(89000), total: T(23489000),
      couponCode: "WELCOME10", addressSnapshot: addressJson, city: "تهران", shippingMethod: "NORMAL",
    },
  });
  await db.orderItem.create({ data: { orderId: o1.id, productId: products["TV-201"].id, sku: "TV-201", nameFa: products["TV-201"].name, unitPrice: T(17900000), qty: 1, lineTotal: T(17900000), supplierId: pars.id, warrantyMonths: 24 } });
  await db.orderItem.create({ data: { orderId: o1.id, productId: products["VC-411"].id, sku: "VC-411", nameFa: products["VC-411"].name, unitPrice: T(6700000), qty: 1, lineTotal: T(6700000), supplierId: pars.id, warrantyMonths: 18 } });
  for (const [from, to, note] of [
    [null, "DRAFT", "ایجاد سفارش"], ["DRAFT", "AWAITING_PAYMENT", "در انتظار پرداخت"],
    ["AWAITING_PAYMENT", "CONFIRMED", "پرداخت موفق زرین‌پال (دمو)"], ["CONFIRMED", "PREPARING", "آماده‌سازی در انبار"],
    ["PREPARING", "READY_TO_SHIP", "بسته‌بندی کامل"], ["READY_TO_SHIP", "SHIPPED", "تحویل به پیک"],
    ["SHIPPED", "DELIVERED", "تحویل به مشتری"], ["DELIVERED", "COMPLETED", "تکمیل سفارش"],
  ] as [string | null, string, string][]) {
    await db.orderStatusHistory.create({ data: { orderId: o1.id, from, to, note, userId: admin.id } });
  }
  await db.payment.create({
    data: { orderId: o1.id, provider: "ZARINPAL", method: "CASH", amount: T(23489000), status: "VERIFIED",
      authority: "A0000DEMO000000000000000000000001", refId: "888777666", intentToken: "demo-intent-0001",
      verifiedAt: day(-9), createdAt: day(-9) },
  });
  const sh1 = await db.shipment.create({ data: { orderId: o1.id, method: "NORMAL", carrierName: "پیک LEVINO", trackingCode: "TRK-88123", status: "DELIVERED", fee: T(89000), city: "تهران" } });
  await db.shipmentEvent.create({ data: { shipmentId: sh1.id, status: "SHIPPED", note: "خروج از انبار مرکزی", occurredAt: day(-6) } });
  await db.shipmentEvent.create({ data: { shipmentId: sh1.id, status: "DELIVERED", note: "تحویل به مشتری", occurredAt: day(-5) } });

  // سفارش ۲: نقدی در انتظار پرداخت
  const o2 = await db.order.create({
    data: {
      code: "LEV-1002", userId: customer.id, status: "AWAITING_PAYMENT", method: "CASH",
      subtotal: T(78000000), discount: 0, shipping: T(3500000), total: T(81500000),
      addressSnapshot: addressJson, city: "تهران", shippingMethod: "CARGO",
    },
  });
  await db.orderItem.create({ data: { orderId: o2.id, productId: products["AC-500"].id, sku: "AC-500", nameFa: products["AC-500"].name, unitPrice: T(78000000), qty: 1, lineTotal: T(78000000), supplierId: alborz.id, warrantyMonths: 60 } });
  await db.orderStatusHistory.create({ data: { orderId: o2.id, from: null, to: "DRAFT", note: "ایجاد سفارش", userId: customer.id } });
  await db.orderStatusHistory.create({ data: { orderId: o2.id, from: "DRAFT", to: "AWAITING_PAYMENT", note: "در انتظار پرداخت درگاه", userId: customer.id } });
  await db.payment.create({
    data: { orderId: o2.id, provider: "ZARINPAL", method: "CASH", amount: T(81500000), status: "REDIRECTED",
      authority: "A0000DEMO000000000000000000000002", intentToken: "demo-intent-0002", createdAt: day(-1) },
  });
  await db.inventoryBalance.updateMany({ where: { productId: products["AC-500"].id, warehouseId: whCentral.id }, data: { reserved: 1 } });

  // سفارش ۳: اقساطی در انتظار تأیید اعتبار
  const o3 = await db.order.create({
    data: {
      code: "LEV-1003", userId: customer.id, status: "AWAITING_CREDIT", method: "INSTALLMENT",
      subtotal: T(38500000), discount: 0, shipping: T(3500000), total: T(38850000),
      addressSnapshot: addressJson, city: "تهران", shippingMethod: "CARGO",
      planId: plan1.id, providerCode: "tara",
    },
  });
  await db.orderItem.create({ data: { orderId: o3.id, productId: products["WM-400"].id, sku: "WM-400", nameFa: products["WM-400"].name, unitPrice: T(38500000), qty: 1, lineTotal: T(38500000), supplierId: pars.id, warrantyMonths: 60 } });
  await db.orderStatusHistory.create({ data: { orderId: o3.id, from: null, to: "DRAFT", note: "ایجاد سفارش اقساطی", userId: customer.id } });
  await db.orderStatusHistory.create({ data: { orderId: o3.id, from: "DRAFT", to: "AWAITING_CREDIT", note: "درخواست اعتبار به تارا ارسال شد", userId: customer.id } });
  await db.creditApplication.create({
    data: {
      orderId: o3.id, providerId: tara.id, planId: plan1.id, userId: customer.id, phone: "09120000010",
      months: 12, downPaymentPercent: 20,
      financedAmount: T(31080000), monthlyInstallment: T(3072867), totalPayable: T(48624004),
      status: "SUBMITTED", externalRef: "TARA-DEMO-1001",
    },
  });
  await db.payment.create({
    data: { orderId: o3.id, provider: "tara", method: "INSTALLMENT", amount: T(38850000), status: "SETTLEMENT_PENDING",
      intentToken: "demo-intent-0003", createdAt: day(-1) },
  });
  await db.inventoryBalance.updateMany({ where: { productId: products["WM-400"].id, warehouseId: whCentral.id }, data: { reserved: 1 } });

  console.log("لاگ ممیزی نمونه ...");
  await db.auditLog.create({ data: { userId: admin.id, userPhone: "09120000001", action: "SEED", entity: "system" } });
  await db.auditLog.create({ data: { userId: admin.id, userPhone: "09120000001", action: "PRICE_UPDATE", entity: "product", entityId: products["TV-200"].id, after: JSON.stringify({ priceCash: T(62000000).toString() }) } });

  console.log("✔ Seed کامل شد:");
  console.log(`  کاربران: ${await db.user.count()} | محصولات: ${await db.product.count()} | سفارش‌ها: ${await db.order.count()}`);
  console.log(`  تاریخچه قیمت: ${await db.priceHistory.count()} رکورد`);
  console.log("  ورود مدیر: 09120000001 | مشتری دمو: 09120000010 (OTP در حالت dev نمایش داده می‌شود)");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());
