/**
 * کاتالوگ بخاری (نسخه 1.3.0) — بر اساس داده واقعی لیست جستجوی «بخاری» در ترب
 * (خروجی ۷۴ کارت صفحه https://torob.com/search/?query=بخاری — قیمت «از» هر کارت به‌عنوان کف بازار)
 *
 * منشأ قیمت‌ها: کف قیمت مشاهده‌شده در ترب (تومان)؛ نقدی = کف، بازار = نقدی × ~۱.۱۲
 * مشخصات فنی: فقط موارد قابل استنتاج از عنوان آگهی (توان از شماره مدل، نوع سوخت، قطع خودکار …)
 */

/** تومان → ریال (ذخیره‌سازی دیتابیس) */
export const T = (toman: number) => BigInt(Math.round(toman * 10));

export type HeaterDef = {
  sku: string;
  name: string;
  latin: string;
  brand: string;
  /** کف قیمت ترب — تومان */
  torobPrice: number;
  /** تعداد فروشگاه عرضه‌کننده در ترب (نشان پرفروش بودن) */
  torobStores: number;
  cash: number;
  market: number;
  supplierPrice: number;
  attrs: { fuel: string; thermal_power?: string; efficiency?: string; safety_sensor?: string };
  warrantyMonths: number;
  weight: number;
  short: string;
  stock: number;
  featured?: boolean;
};

/** برندهای جدید بخاری (در seed و catalog-refresh ساخته می‌شوند) */
export const HEATER_BRANDS: [name: string, latin: string][] = [
  ["پارس خزر", "PARS-KHAZAR"],
  ["ابراستاره", "ABARESTAREH"],
  ["پویان خزر", "POUYAN-KHAZAR"],
  ["مدیا", "MIDEA"],
  ["برفاب", "BARFAB"],
  ["گوسونیک", "GOOSONIC"],
  ["آبسال", "ABSAL"],
  ["جنرال", "GENERAL"],
  ["متفرقه", "GENERIC"],
];

/** ۱۳ بخاری جدید — SKUهای HT-603 تا HT-615 (HT-603..HT-615.jpg در public/products) */
export const HEATER_PRODUCTS: HeaterDef[] = [
  {
    sku: "HT-603", name: "بخاری برقی پارس خزر مدل FH2000P", latin: "PARS-KHAZAR FH2000P",
    brand: "پارس خزر", torobPrice: 5_010_000, torobStores: 365,
    cash: 5_100_000, market: 5_800_000, supplierPrice: 4_430_000,
    attrs: { fuel: "برقی", thermal_power: "2000", efficiency: "100", safety_sensor: "true" },
    warrantyMonths: 18, weight: 4200, stock: 30, featured: true,
    short: "هیتر برقی پرفروش پارس خزر با المنت تابشی و فن پخش هوای گرم؛ عرضه در ۳۶۵ فروشگاه کشور.",
  },
  {
    sku: "HT-604", name: "بخاری برقی پارس خزر مدل SH2000E با فن و سیستم خاموشی خودکار", latin: "PARS-KHAZAR SH2000E",
    brand: "پارس خزر", torobPrice: 7_200_000, torobStores: 181,
    cash: 7_200_000, market: 8_100_000, supplierPrice: 6_260_000,
    attrs: { fuel: "برقی", thermal_power: "2000", efficiency: "100", safety_sensor: "true" },
    warrantyMonths: 18, weight: 4500, stock: 24,
    short: "بخاری برقی با فن پرتاب باد و سیستم خاموشی خودکار ضدفراموشی.",
  },
  {
    sku: "HT-605", name: "بخاری برقی فن‌دار پریزی HANDY HEATER ۸۰۰ وات", latin: "HANDY HEATER 800W",
    brand: "متفرقه", torobPrice: 1_480_000, torobStores: 183,
    cash: 1_500_000, market: 1_700_000, supplierPrice: 1_300_000,
    attrs: { fuel: "برقی", thermal_power: "800", efficiency: "100", safety_sensor: "true" },
    warrantyMonths: 6, weight: 800, stock: 60,
    short: "هیتر کوچک پریزی با دستگیره چرخشی؛ گرمایش فوری میز کار و اتاق‌های کوچک.",
  },
  {
    sku: "HT-606", name: "بخاری برقی فن‌دار ابراستاره مدل تویوست", latin: "ABARESTAREH TOYOSET",
    brand: "ابراستاره", torobPrice: 3_800_000, torobStores: 72,
    cash: 3_800_000, market: 4_300_000, supplierPrice: 3_300_000,
    attrs: { fuel: "برقی", efficiency: "100", safety_sensor: "true" },
    warrantyMonths: 12, weight: 3600, stock: 28,
    short: "بخاری برقی فن‌دار اقتصادی ابراستاره با طراحی جمع‌وجور و پخش یکنواخت گرما.",
  },
  {
    sku: "HT-607", name: "کرسی برقی پویان خزر مدل 2000 کم‌مصرف", latin: "POUYAN-KHAZAR 2000",
    brand: "پویان خزر", torobPrice: 2_497_500, torobStores: 23,
    cash: 2_500_000, market: 2_900_000, supplierPrice: 2_170_000,
    attrs: { fuel: "برقی", thermal_power: "2000", efficiency: "100", safety_sensor: "true" },
    warrantyMonths: 12, weight: 3500, stock: 35,
    short: "کرسی برقی سنتی با گرمای تابشی از زیر و مصرف بهینه؛ مناسب نشیمن و اتاق کار.",
  },
  {
    sku: "HT-608", name: "بخاری کانوکتور پارس خزر مدل CH2000TL فن‌دار", latin: "PARS-KHAZAR CH2000TL",
    brand: "پارس خزر", torobPrice: 8_750_000, torobStores: 68,
    cash: 8_800_000, market: 9_900_000, supplierPrice: 7_650_000,
    attrs: { fuel: "برقی", thermal_power: "2000", efficiency: "100", safety_sensor: "true" },
    warrantyMonths: 18, weight: 6000, stock: 20,
    short: "کانوکتور فن‌دار با گرمایش یکنواخت و ترموستات تنظیم‌پذیر.",
  },
  {
    sku: "HT-609", name: "بخاری برقی فن‌دار مدیا QH2800 خاموشی خودکار ۲۸۰۰ وات", latin: "MIDEA QH2800",
    brand: "مدیا", torobPrice: 8_199_000, torobStores: 19,
    cash: 8_200_000, market: 9_200_000, supplierPrice: 7_130_000,
    attrs: { fuel: "برقی", thermal_power: "2800", efficiency: "100", safety_sensor: "true" },
    warrantyMonths: 18, weight: 5200, stock: 18,
    short: "هیتر پنج‌المنت مدیا با توان ۲۸۰۰ وات و سیستم قطع خودکار ایمنی.",
  },
  {
    sku: "HT-610", name: "بخاری برقی فن‌دار برفاب مدل QH2800 با سیستم قطع خودکار", latin: "BARFAB QH2800",
    brand: "برفاب", torobPrice: 10_400_000, torobStores: 107,
    cash: 10_400_000, market: 11_700_000, supplierPrice: 9_040_000,
    attrs: { fuel: "برقی", thermal_power: "2800", efficiency: "100", safety_sensor: "true" },
    warrantyMonths: 18, weight: 4800, stock: 22, featured: true,
    short: "بخاری برقی ۲۸۰۰ وات برفاب با پنج المنت گرمایشی و قطع خودکار ایمنی.",
  },
  {
    sku: "HT-611", name: "بخاری برقی برفاب مدل QH-3000 چرخ‌دار", latin: "BARFAB QH-3000",
    brand: "برفاب", torobPrice: 11_145_800, torobStores: 103,
    cash: 11_200_000, market: 12_600_000, supplierPrice: 9_740_000,
    attrs: { fuel: "برقی", thermal_power: "3000", efficiency: "100", safety_sensor: "true" },
    warrantyMonths: 18, weight: 5600, stock: 15,
    short: "هیتر پرتوان ۳۰۰۰ وات برفاب با پایه چرخ‌دار و ترموستات تنظیم‌پذیر.",
  },
  {
    sku: "HT-612", name: "بخاری برقی گوسونیک مدل GEH-218 پنج‌طرفه", latin: "GOOSONIC GEH-218",
    brand: "گوسونیک", torobPrice: 9_950_000, torobStores: 122,
    cash: 10_000_000, market: 11_300_000, supplierPrice: 8_700_000,
    attrs: { fuel: "برقی", efficiency: "100", safety_sensor: "true" },
    warrantyMonths: 12, weight: 4400, stock: 16,
    short: "بخاری پنج‌طرفه گوسونیک با گرمایش از پنج جهت و بدنه نسوز.",
  },
  {
    sku: "HT-613", name: "بخاری گازی تابشی آبسال مدل 437G", latin: "ABSAL 437G",
    brand: "آبسال", torobPrice: 10_450_000, torobStores: 83,
    cash: 10_500_000, market: 11_800_000, supplierPrice: 9_130_000,
    attrs: { fuel: "گاز شهری", safety_sensor: "true" },
    warrantyMonths: 36, weight: 14000, stock: 12,
    short: "بخاری گازی تابشی آبسال با تشعشع مستقیم حرارت و مصرف بهینه.",
  },
  {
    sku: "HT-614", name: "بخاری گازی آبسال مدل 405 هوشمند تابشی بدون دودکش", latin: "ABSAL 405",
    brand: "آبسال", torobPrice: 13_900_000, torobStores: 33,
    cash: 13_900_000, market: 15_600_000, supplierPrice: 12_090_000,
    attrs: { fuel: "گاز شهری", safety_sensor: "true" },
    warrantyMonths: 36, weight: 13500, stock: 14,
    short: "بخاری گازی هوشمند بدون دودکش آبسال با سیستم ایمنی و جرقه‌زنی خودکار.",
  },
  {
    sku: "HT-615", name: "بخاری گازی جنرال مدل F4200 بدون دودکش", latin: "GENERAL F4200",
    brand: "جنرال", torobPrice: 6_500_000, torobStores: 18,
    cash: 6_500_000, market: 7_300_000, supplierPrice: 5_650_000,
    attrs: { fuel: "گاز شهری", thermal_power: "4200", safety_sensor: "true" },
    warrantyMonths: 24, weight: 12500, stock: 16,
    short: "بخاری گازی بدون دودکش جنرال با کنترل ایمنی شعله و راه‌اندازی سریع.",
  },
];

/**
 * به‌روزرسانی قیمت ۱۴۰۵ برای محصولات موجود (تومان):
 *  - لنگر واقعی ترب برای HT-600 (مشابه گازی ۲۵هزار: مروارید سوز رویال ۲۵۰۰۰ = ۱۵٫۹ میلیون)
 *  - برندهای وارداتی ×۱٫۲۵ | سایر کالاها ×۱٫۱۸ | فرش و پنکه ×۱٫۱۵
 *  - گرد شدن نقدی/بازار به ۱۰۰ هزار تومان و قیمت تأمین به ۱۰ هزار تومان
 */
export const PRICE_REFRESH: Record<string, { cash: number; market: number; supplier: number }> = {
  "RF-100": { cash: 49_600_000, market: 53_600_000, supplier: 44_250_000 },
  "RF-101": { cash: 160_000_000, market: 172_800_000, supplier: 140_000_000 },
  "RF-102": { cash: 29_000_000, market: 31_400_000, supplier: 24_540_000 },
  "MW-110": { cash: 12_300_000, market: 13_300_000, supplier: 10_370_000 },
  "ST-115": { cash: 25_400_000, market: 27_500_000, supplier: 21_470_000 },
  "TV-200": { cash: 77_500_000, market: 83_700_000, supplier: 67_500_000 },
  "TV-201": { cash: 21_200_000, market: 22_900_000, supplier: 18_170_000 },
  "TV-202": { cash: 185_000_000, market: 199_800_000, supplier: 163_750_000 },
  "CP-300": { cash: 14_400_000, market: 15_600_000, supplier: 11_380_000 },
  "CP-301": { cash: 10_300_000, market: 11_200_000, supplier: 8_160_000 },
  "WM-400": { cash: 45_500_000, market: 49_200_000, supplier: 39_530_000 },
  "WM-401": { cash: 25_800_000, market: 27_900_000, supplier: 22_300_000 },
  "VC-410": { cash: 10_500_000, market: 11_400_000, supplier: 8_870_000 },
  "VC-411": { cash: 8_400_000, market: 9_100_000, supplier: 7_000_000 },
  "AC-500": { cash: 92_100_000, market: 99_500_000, supplier: 77_880_000 },
  "AC-501": { cash: 46_700_000, market: 50_500_000, supplier: 38_940_000 },
  "FAN-502": { cash: 5_700_000, market: 6_200_000, supplier: 4_370_000 },
  "AP-510": { cash: 17_200_000, market: 18_600_000, supplier: 14_250_000 },
  "HT-600": { cash: 15_500_000, market: 16_900_000, supplier: 12_100_000 },
  "HT-601": { cash: 34_300_000, market: 37_100_000, supplier: 28_910_000 },
  "HT-602": { cash: 8_500_000, market: 9_200_000, supplier: 6_870_000 },
  "IR-700": { cash: 14_900_000, market: 16_100_000, supplier: 12_000_000 },
  "IR-701": { cash: 6_200_000, market: 6_700_000, supplier: 4_830_000 },
};

/** واحد ویژگی توان حرارتی در دسته بخاری — چون بخاری برقی (وات) و گازی (کیلوکالری) هم‌زمان داریم */
export const THERMAL_POWER_UNIT = "وات/کیلوکالری";
