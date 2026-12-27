import { z } from "zod";
import { db, requireRole, rp, run, TEAMS, type Role } from "../../lib";
import { cansNeeded } from "../../services/calc";
import { moveStock } from "../../services/stock";

const FOREMAN_TEAM = 1; // shortcut: satu akun mandor = Tim Budi, pakai tabel User bila akun bertambah
// State machine proyek: status asal -> tombol, status tujuan, peran yang boleh.
const NEXT: Record<string, { label: string; to: string; roles: Role[] }> = {
  draft: { label: "Terbitkan tagihan DP", to: "dp_pending", roles: ["admin", "sales"] },
  dp_pending: { label: "Catat DP 50% & kunci stok", to: "dp_paid", roles: ["admin", "sales"] },
  dp_paid: { label: "Mulai kerja", to: "in_progress", roles: ["admin", "foreman"] },
  in_progress: { label: "Kirim ke QC", to: "qc_review", roles: ["admin", "foreman"] },
  qc_review: { label: "Lolos QC", to: "completed", roles: ["admin"] },
  completed: { label: "Catat pelunasan", to: "paid", roles: ["admin", "sales"] },
};
const CANCELABLE = ["draft", "dp_pending", "dp_paid", "in_progress"];

async function create(f: FormData) {
  "use server";
  await requireRole("admin", "sales");
  await run("/projects", async () => {
    const d = z.object({ client: z.string().trim().min(1), area: z.coerce.number().positive(), teamId: z.coerce.number().refine((n) => n in TEAMS), productId: z.coerce.number().int(), labor: z.coerce.number().int().min(0) }).parse(Object.fromEntries(f));
    const { labor, ...data } = d;
    const p = await db.product.findUniqueOrThrow({ where: { id: d.productId } });
    const cans = cansNeeded(d.area, p.m2PerLiter, p.litersCan);
    await db.project.create({ data: { ...data, cans, total: cans * p.price + labor } });
  });
}
async function advance(f: FormData) {
  "use server";
  const role = await requireRole();
  await run("/projects", () => db.$transaction(async (tx) => {
    const p = await tx.project.findUniqueOrThrow({ where: { id: Number(f.get("id")) } });
    const cancel = f.get("cancel") === "1";
    const step = NEXT[p.status];
    const allowed: Role[] = cancel ? ["admin", "sales"] : step?.roles ?? [];
    if (!allowed.includes(role) || (cancel && !CANCELABLE.includes(p.status)) || (role === "foreman" && p.teamId !== FOREMAN_TEAM))
      throw new Error("Aksi tidak diizinkan");
    const to = cancel ? "cancelled" : step.to;
    // Cek status di WHERE mencegah klik ganda memproses dua kali.
    const moved = await tx.project.updateMany({ where: { id: p.id, status: p.status }, data: { status: to } });
    if (!moved.count) throw new Error("Status sudah berubah, muat ulang");
    const ref = `proyek-${p.id}`, dp = Math.round(p.total / 2);
    if (to === "dp_paid") {
      await moveStock(tx, p.productId, 0, p.cans, "reserve", ref);
      await tx.payment.create({ data: { kind: "DP", amount: dp, projectId: p.id } });
    }
    if (cancel && ["dp_paid", "in_progress"].includes(p.status)) await moveStock(tx, p.productId, 0, -p.cans, "release", ref);
    if (to === "qc_review") {
      const used = z.coerce.number().int().min(0).parse(f.get("used") || undefined);
      await moveStock(tx, p.productId, 0, -p.cans, "release", ref);
      await moveStock(tx, p.productId, -used, 0, "out", ref);
      await tx.project.update({ where: { id: p.id }, data: { used } });
    }
    if (to === "paid") await tx.payment.create({ data: { kind: "Pelunasan", amount: p.total - dp, projectId: p.id } });
  }));
}
export default async function Page({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  const role = await requireRole("admin", "sales", "foreman");
  const { err } = await searchParams;
  const [projects, products] = await Promise.all([
    db.project.findMany({ where: role === "foreman" ? { teamId: FOREMAN_TEAM } : {}, include: { product: true }, orderBy: { id: "desc" } }),
    db.product.findMany(),
  ]);
  return (<>
    <h1>Proyek pengecatan</h1>
    {err && <p role="alert" className="text-red-700">{err}</p>}
    {role !== "foreman" && <form action={create} className="mb-6 flex flex-wrap gap-2">
      <input name="client" aria-label="Klien" placeholder="Nama klien" required />
      <input name="area" aria-label="Luas m2" placeholder="Luas (m²)" type="number" step="0.1" min="0.1" required />
      <select name="productId" aria-label="Cat">{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      <select name="teamId" aria-label="Tim">{Object.entries(TEAMS).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
      <input name="labor" aria-label="Biaya jasa" placeholder="Biaya jasa (Rp)" type="number" min="0" required />
      <button>Buat RAB</button>
    </form>}
    {!projects.length ? <p>Belum ada proyek.</p> : <table><thead><tr><th>Klien</th><th>Material</th><th>Total</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
      {projects.map((p) => <tr key={p.id}><td>{p.client}<br />{TEAMS[p.teamId]}</td>
        <td>{p.cans} × {p.product.name}{p.used !== null && `, terpakai ${p.used}`}</td><td>{rp(p.total)}</td><td>{p.status}</td>
        <td><form action={advance} className="flex flex-wrap gap-2"><input type="hidden" name="id" value={p.id} />
          {p.status === "in_progress" && NEXT.in_progress.roles.includes(role) && <input name="used" type="number" min="0" aria-label="Kaleng terpakai" placeholder="Terpakai" className="w-24" />}
          {NEXT[p.status]?.roles.includes(role) && <button>{NEXT[p.status].label}</button>}
          {role !== "foreman" && CANCELABLE.includes(p.status) && <button name="cancel" value="1" className="!bg-red-800">Batalkan</button>}
        </form></td></tr>)}
    </tbody></table>}
  </>);
}
