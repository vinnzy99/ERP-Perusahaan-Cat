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
  const [products, payments, projects, orders] = await Promise.all([
    db.product.findMany({ orderBy: { id: "asc" } }),
    db.payment.findMany(),
    db.project.findMany(),
    db.purchaseOrder.findMany(),
  ]);
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  const paidIn = (...kinds: string[]) => sum(payments.filter((p) => kinds.includes(p.kind)).map((p) => p.amount));
  const pos = paidIn("POS");
  const project = paidIn("DP", "Pelunasan");
  const owed = (paid: boolean) => sum(orders.filter((o) => o.received && o.paid === paid).map((o) => o.qty * o.cost));
  const receivableDp = sum(projects.filter((p) => p.status === "dp_pending").map((p) => Math.round(p.total / 2)));
  const receivableFinal = sum(projects.filter((p) => ["dp_paid", "in_progress", "qc_review", "completed"].includes(p.status)).map((p) => p.total - Math.round(p.total / 2)));
  const active = projects.filter((p) => ["dp_paid", "in_progress", "qc_review"].includes(p.status)).length;
  const low = products.filter((p) => p.physical - p.reserved < 5).length;

  const cards = [
    ["Omzet POS", rp(pos)], ["Omzet proyek", rp(project)], ["Proyek aktif", active], ["Stok menipis", `${low} produk`],
    ["Piutang DP", rp(receivableDp)], ["Sisa pelunasan", rp(receivableFinal)], ["Utang supplier", rp(owed(false))],
  ];
  const bars = [["Pemasukan", pos + project], ["Pengeluaran (PO lunas)", owed(true)]] as const;
  const max = Math.max(1, ...bars.map(([, v]) => v));

  return (<>
    <h1>Dashboard</h1>
    {err && <p role="alert" className="text-red-700">{err}</p>}
    {role !== "foreman" && <>
      <dl className="mb-6 grid grid-cols-2 gap-px border border-stone-200 bg-stone-200 md:grid-cols-4">
        {cards.map(([label, value]) => <div key={label} className="bg-white p-3">
          <dt className="text-sm text-stone-600">{label}</dt><dd className="text-lg font-semibold">{value}</dd>
        </div>)}
        <div className="bg-white" />
      </dl>
      <div className="mb-6 space-y-2">
        {bars.map(([label, v]) => <div key={label}>
          <p className="text-sm">{label}: {rp(v)}</p>
          <div className="h-3 bg-teal-800" style={{ width: `${(v / max) * 100}%` }} />
        </div>)}
      </div>
    </>}
    <table><thead><tr><th>Produk</th><th>Fisik</th><th>Dikunci</th><th>Tersedia</th></tr></thead><tbody>
      {products.map((p) => <tr key={p.id}><td>{p.name}</td><td>{p.physical}</td><td>{p.reserved}</td>
        <td>{p.physical - p.reserved}{p.physical - p.reserved < 5 && " (menipis)"}</td></tr>)}
    </tbody></table>
    {role === "admin" && process.env.DEMO_MODE === "true" && <form action={reset}><button>Reset Demo Data</button></form>}
  </>);
}