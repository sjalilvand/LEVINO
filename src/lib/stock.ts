import { db } from "./db";

type StockItem = { productId: string; qty: number };

/** تخصیص موجودی بین انبارها (اول انبار مرکزی) — بخش ۴ سند (ماژول انبار) */
async function allocate(items: StockItem[], refType: string, refId: string, type: "RESERVE" | "RELEASE" | "DEDUCT" | "RESTOCK" | "RETURN") {
  for (const item of items) {
    const balances = await db.inventoryBalance.findMany({
      where: { productId: item.productId, warehouse: { isCentral: true } },
    });
    let remaining = item.qty;
    for (const b of balances) {
      if (remaining <= 0) break;
      if (type === "RESERVE") {
        const avail = b.qty - b.reserved;
        const take = Math.min(avail, remaining);
        if (take > 0) {
          await db.inventoryBalance.update({ where: { id: b.id }, data: { reserved: { increment: take } } });
          remaining -= take;
        }
      } else if (type === "RELEASE") {
        const take = Math.min(b.reserved, remaining);
        if (take > 0) {
          await db.inventoryBalance.update({ where: { id: b.id }, data: { reserved: { decrement: take } } });
          remaining -= take;
        }
      } else if (type === "DEDUCT") {
        const take = Math.min(b.reserved, remaining);
        if (take > 0) {
          await db.inventoryBalance.update({
            where: { id: b.id },
            data: { qty: { decrement: take }, reserved: { decrement: take } },
          });
          remaining -= take;
        }
      } else {
        const take = remaining;
        await db.inventoryBalance.update({ where: { id: b.id }, data: { qty: { increment: take } } });
        remaining -= take;
      }
    }
    // اگر انبار مرکزی کافی نبود، از سایر انبارها
    if (remaining > 0) {
      const others = await db.inventoryBalance.findMany({
        where: { productId: item.productId, warehouse: { isCentral: false } },
      });
      for (const b of others) {
        if (remaining <= 0) break;
        if (type === "RESERVE") {
          const avail = b.qty - b.reserved;
          const take = Math.min(avail, remaining);
          if (take > 0) {
            await db.inventoryBalance.update({ where: { id: b.id }, data: { reserved: { increment: take } } });
            remaining -= take;
          }
        } else if (type === "RELEASE") {
          const take = Math.min(b.reserved, remaining);
          if (take > 0) {
            await db.inventoryBalance.update({ where: { id: b.id }, data: { reserved: { decrement: take } } });
            remaining -= take;
          }
        } else if (type === "DEDUCT") {
          const take = Math.min(b.reserved, remaining);
          if (take > 0) {
            await db.inventoryBalance.update({
              where: { id: b.id },
              data: { qty: { decrement: take }, reserved: { decrement: take } },
            });
            remaining -= take;
          }
        } else {
          await db.inventoryBalance.update({ where: { id: b.id }, data: { qty: { increment: remaining } } });
          remaining = 0;
        }
      }
    }
    await db.stockMovement.create({
      data: {
        productId: item.productId,
        warehouseId: balances[0]?.warehouseId ?? "unknown",
        qty: item.qty,
        type,
        refType,
        refId,
      },
    });
    if (remaining > 0 && type === "RESERVE") {
      throw new Error(`موجودی کافی برای رزرو یافت نشد (${item.productId})`);
    }
  }
}

/** رزرو موجودی هنگام ایجاد سفارش */
export async function reserveStock(items: StockItem[], refId: string, refType = "ORDER") {
  await allocate(items, refType, refId, "RESERVE");
}

/** آزادسازی رزرو هنگام لغو/انقضا */
export async function releaseStock(items: StockItem[], refId: string, refType = "ORDER") {
  await allocate(items, refType, refId, "RELEASE");
}

/** کسر از موجودی هنگام تحویل (رزرو → فروش قطعی) */
export async function deductStock(items: StockItem[], refId: string, refType = "ORDER") {
  await allocate(items, refType, refId, "DEDUCT");
}

/** برگشت به موجودی هنگام مرجوعی تأییدشده */
export async function restoreStock(items: StockItem[], refId: string, refType = "RETURN") {
  await allocate(items, refType, refId, "RETURN");
}

export async function availableQty(productId: string): Promise<number> {
  const balances = await db.inventoryBalance.findMany({ where: { productId } });
  return balances.reduce((a, b) => a + Math.max(0, b.qty - b.reserved), 0);
}
