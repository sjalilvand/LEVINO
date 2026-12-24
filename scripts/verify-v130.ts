import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  const j = (o: unknown) => JSON.stringify(o, (_, v) => (typeof v === "bigint" ? v.toString() : v));
  console.log("محصولات:", await db.product.count());
  const h = await db.product.findUnique({ where: { sku: "HT-603" }, select: { mainImage: true, priceCash: true } });
  console.log("HT-603:", j(h));
  const ir = await db.product.findUnique({ where: { sku: "IR-701" }, select: { mainImage: true, priceCash: true } });
  console.log("IR-701:", j(ir));
  const tv = await db.product.findUnique({ where: { sku: "TV-200" }, select: { priceCash: true, priceMarket: true } });
  console.log("TV-200:", j(tv));
  console.log("رکورد TOROB در تاریخچه:", await db.priceHistory.count({ where: { source: "TOROB" } }));
  console.log("لاگ PRICE_UPDATE:", await db.auditLog.count({ where: { action: "PRICE_UPDATE" } }));
  const unit = await db.categoryAttribute.findFirst({ where: { key: "thermal_power" }, select: { unit: true } });
  console.log("واحد توان:", unit?.unit);
  const heaters = await db.product.count({ where: { category: { slug: "heater" }, status: "PUBLISHED" } });
  console.log("محصولات دسته بخاری:", heaters);
  console.log("برندها:", await db.brand.count());
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());
