import type { Prisma } from "@prisma/client";
type Tx = Prisma.TransactionClient;

// UPDATE bersyarat mengunci baris, jadi dua transaksi tidak bisa memakai stok yang sama.
// available = physical - reserved dan tidak boleh negatif.
export async function moveStock(tx: Tx, id: number, physical: number, reserved: number, type: string, ref: string) {
  const n = await tx.$executeRaw`UPDATE "Product"
    SET physical = physical + ${physical}::int, reserved = reserved + ${reserved}::int
    WHERE id = ${id} AND physical + ${physical}::int >= reserved + ${reserved}::int`;
  if (n !== 1) throw new Error("Stok tersedia tidak cukup");
  await tx.stockMovement.create({ data: { productId: id, type, qty: physical || reserved, ref } });
}
