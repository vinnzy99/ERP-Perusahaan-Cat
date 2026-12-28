import { db, requireRole, rp, run } from "../lib";
import { seed } from "../services/seed";

async function reset() {
  "use server";
  await requireRole("admin");
  await run("/", async () => {
    if (process.env.DEMO_MODE !== "true") throw new Error("Demo mode nonaktif");
    await db.$transaction(seed, { timeout: 30000 });
  });
}
export default async function Page({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  const role = await requireRole();
  const { err } = await searchParams;
  const [products, income] = await Promise.all([
    db.product.findMany({ orderBy: { id: "asc" } }),
    db.payment.groupBy({ by: ["kind"], _sum: { amount: true } }),
  ]);
  return (<>
    <h1>Stok dan pemasukan</h1>
    {err && <p role="alert" className="text-red-700">{err}</p>}
    {role !== "foreman" && <p className="mb-3">{income.length ? income.map((i) => `${i.kind}: ${rp(i._sum.amount ?? 0)}`).join(" · ") : "Belum ada pemasukan."}</p>}
    <table><thead><tr><th>Produk</th><th>Fisik</th><th>Dikunci</th><th>Tersedia</th></tr></thead><tbody>
      {products.map((p) => <tr key={p.id}><td>{p.name}</td><td>{p.physical}</td><td>{p.reserved}</td>
        <td>{p.physical - p.reserved}{p.physical - p.reserved < 5 && " (menipis)"}</td></tr>)}
    </tbody></table>
    {role === "admin" && process.env.DEMO_MODE === "true" && <form action={reset}><button>Reset Demo Data</button></form>}
  </>);
}
