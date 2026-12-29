import { notFound } from "next/navigation";
import { db, requireRole, rp } from "../../../lib";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin", "sales");
  const id = Number((await params).id);
  const p = Number.isInteger(id) ? await db.project.findUnique({ where: { id }, include: { product: true, payments: true } }) : null;
  if (!p || p.status === "draft" || p.status === "cancelled") notFound();
  const paid = p.payments.reduce((s, x) => s + x.amount, 0);
  const due = p.status === "dp_pending" ? Math.round(p.total / 2) : p.total - paid;
  return (<article className="max-w-lg">
    <h1>Invoice INV-{p.id}</h1>
    <p>Kepada: {p.client}</p>
    <p>Pengecatan {p.area} m², {p.cans} × {p.product.name}</p>
    <table className="mt-3"><tbody>
      <tr><th>Total proyek</th><td>{rp(p.total)}</td></tr>
      <tr><th>Sudah dibayar</th><td>{rp(paid)}</td></tr>
      <tr><th>{p.status === "dp_pending" ? "Tagihan DP 50%" : "Sisa tagihan"}</th><td>{rp(due)}</td></tr>
    </tbody></table>
    <p className="text-sm print:hidden">Tekan Ctrl + P untuk mencetak.</p>
  </article>);
}