import { redirect } from "next/navigation";
import { z } from "zod";
import { db, requireRole, rp, run } from "../../lib";
import { moveStock } from "../../services/stock";

async function checkout(f: FormData) {
  "use server";
  await requireRole("admin", "sales");
  let id = 0;
  try {
    id = await db.$transaction(async (tx) => {
      const items: { name: string; qty: number; price: number }[] = [];
      for (const p of await tx.product.findMany({ orderBy: { id: "asc" } })) {
        const qty = z.coerce.number().int().min(0).parse(f.get(`q${p.id}`) ?? 0);
        if (!qty) continue;
        await moveStock(tx, p.id, -qty, 0, "out", "POS");
        items.push({ name: p.name, qty, price: p.price });
      }
      if (!items.length) throw new Error("Keranjang kosong");
      const amount = items.reduce((s, i) => s + i.qty * i.price, 0);
      return (await tx.payment.create({ data: { kind: "POS", amount, items } })).id;
    }, { timeout: 30000 });
  } catch (e) {
    await run("/pos", async () => { throw e; });
  }
  redirect(`/nota/${id}`);
}

export default async function Page({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  await requireRole("admin", "sales");
  const { err } = await searchParams;
  const products = await db.product.findMany({ orderBy: { id: "asc" } });
  return (<form action={checkout}>
    <h1>Penjualan langsung</h1>
    {err && <p role="alert" className="text-red-700">{err}</p>}
    <table><thead><tr><th>Produk</th><th>Harga</th><th>Tersedia</th><th>Jumlah</th></tr></thead><tbody>
      {products.map((p) => <tr key={p.id}><td>{p.name}</td><td>{rp(p.price)}</td><td>{p.physical - p.reserved}</td>
        <td><input aria-label={`Jumlah ${p.name}`} name={`q${p.id}`} type="number" min="0" max={p.physical - p.reserved} defaultValue="0" className="w-20" /></td></tr>)}
    </tbody></table>
    <button>Bayar</button>
  </form>);
}