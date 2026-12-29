import type { Prisma } from "@prisma/client";

export async function seed(tx: Prisma.TransactionClient) {
  await tx.payment.deleteMany();
  await tx.project.deleteMany();
  await tx.stockMovement.deleteMany();
  await tx.purchaseOrder.deleteMany();
  await tx.product.deleteMany();

  const ids: number[] = [];
  for (const [name, litersCan, m2PerLiter, price, physical, reserved] of [
    ["Tembok Interior Putih 5L", 5, 11, 185000, 40, 2],
    ["Eksterior Weathershield Abu 20L", 20, 10, 1250000, 12, 0],
    ["Cat Kayu Cokelat 1L", 1, 12, 78000, 4, 0],
  ] as const) {
    const p = await tx.product.create({ data: { name, litersCan, m2PerLiter, price, physical, reserved } });
    ids.push(p.id);
    await tx.stockMovement.create({ data: { productId: p.id, type: "in", qty: physical, ref: "seed" } });
  }

  // Proyek aktif: DP sudah masuk, 2 kaleng masih dikunci.
  const active = await tx.project.create({ data: {
    client: "Ibu Ratna", area: 100, teamId: 1, productId: ids[0], cans: 2, total: 870000, status: "in_progress",
    payments: { create: { kind: "DP", amount: 435000 } },
  } });
  await tx.stockMovement.create({ data: { productId: ids[0], type: "reserve", qty: 2, ref: `proyek-${active.id}` } });

  // Proyek selesai dan lunas.
  await tx.project.create({ data: {
    client: "Toko Sinar Jaya", area: 380, teamId: 2, productId: ids[1], cans: 2, used: 2, total: 4000000, status: "paid",
    payments: { create: [{ kind: "DP", amount: 2000000 }, { kind: "Pelunasan", amount: 2000000 }] },
  } });

  await tx.payment.create({ data: { kind: "POS", amount: 370000 } });
}