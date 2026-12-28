import { z } from "zod";
import { db, requireRole, rp, run } from "../../lib";
import { moveStock } from "../../services/stock";

async function create(f: FormData) {
  "use server";
  await requireRole("admin", "warehouse");
  await run("/purchasing", async () => {
    const data = z.object({
      supplier: z.string().trim().min(1),
      productId: z.coerce.number().int(),
      qty: z.coerce.number().int().positive(),
      cost: z.coerce.number().int().positive(),
    }).parse(Object.fromEntries(f));
    await db.purchaseOrder.create({ data });
  });
}

async function receive(f: FormData) {
  "use server";
  await requireRole("admin", "warehouse");
  await run("/purchasing", () => db.$transaction(async (tx) => {
    const id = z.coerce.number().int().parse(f.get("id"));
    // Syarat received: false mencegah stok bertambah dua kali.
    const moved = await tx.purchaseOrder.updateMany({ where: { id, received: false }, data: { received: true } });
    if (!moved.count) throw new Error("PO sudah diterima");
    const po = await tx.purchaseOrder.findUniqueOrThrow({ where: { id } });
    await moveStock(tx, po.productId, po.qty, 0, "in", `PO-${id}`);
  }));
}

async function pay(f: FormData) {
  "use server";
  await requireRole("admin");
  await run("/purchasing", () =>
    db.purchaseOrder.update({ where: { id: z.coerce.number().int().parse(f.get("id")) }, data: { paid: true } }));
}

export default async function Page({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  const role = await requireRole("admin", "warehouse");
  const { err } = await searchParams;
  const [orders, products] = await Promise.all([
    db.purchaseOrder.findMany({ include: { product: true }, orderBy: { id: "desc" } }),
    db.product.findMany({ orderBy: { id: "asc" } }),
  ]);
  const debt = orders.filter((o) => o.received && !o.paid).reduce((s, o) => s + o.qty * o.cost, 0);
  return (<>
    <h1>Pembelian</h1>
    {err && <p role="alert" className="text-red-700">{err}</p>}
    <p className="mb-3">Utang supplier: {rp(debt)}</p>
    <form action={create} className="mb-6 flex flex-wrap gap-2">
      <input name="supplier" aria-label="Supplier" placeholder="Nama supplier" required />
      <select name="productId" aria-label="Produk">{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      <input name="qty" aria-label="Jumlah kaleng" placeholder="Jumlah kaleng" type="number" min="1" required />
      <input name="cost" aria-label="Harga beli per kaleng" placeholder="Harga beli per kaleng" type="number" min="1" required />
      <button>Buat PO</button>
    </form>
    {!orders.length ? <p>Belum ada PO.</p> : <table>
      <thead><tr><th>PO</th><th>Supplier</th><th>Barang</th><th>Total</th><th>Status</th><th>Aksi</th></tr></thead>
      <tbody>{orders.map((o) => <tr key={o.id}>
        <td>{o.id}</td><td>{o.supplier}</td><td>{o.qty} × {o.product.name}</td><td>{rp(o.qty * o.cost)}</td>
        <td>{o.received ? "Diterima" : "Dipesan"}, {o.paid ? "lunas" : "belum dibayar"}</td>
        <td><div className="flex gap-2">
          {!o.received && <form action={receive}><input type="hidden" name="id" value={o.id} /><button>Terima barang</button></form>}
          {o.received && !o.paid && role === "admin" && <form action={pay}><input type="hidden" name="id" value={o.id} /><button>Tandai lunas</button></form>}
        </div></td>
      </tr>)}</tbody>
    </table>}
  </>);
}