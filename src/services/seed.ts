import type { Prisma } from "@prisma/client";
export async function seed(tx: Prisma.TransactionClient) {
  await tx.payment.deleteMany();
  await tx.project.deleteMany();
  await tx.stockMovement.deleteMany();
  await tx.purchaseOrder.deleteMany();
  await tx.product.deleteMany();
  for (const [name, litersCan, m2PerLiter, price, physical] of [
    ["Tembok Interior Putih 5L", 5, 11, 185000, 40],
    ["Eksterior Weathershield Abu 20L", 20, 10, 1250000, 12],
    ["Cat Kayu Cokelat 1L", 1, 12, 78000, 4],
  ] as const) {
    const p = await tx.product.create({ data: { name, litersCan, m2PerLiter, price, physical } });
    await tx.stockMovement.create({ data: { productId: p.id, type: "in", qty: physical, ref: "seed" } });
  }
}
