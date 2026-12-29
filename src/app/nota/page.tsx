import Link from "next/link";
import { db, requireRole, rp } from "../../lib";

export default async function Page() {
  await requireRole("admin", "sales");
  const [payments, projects] = await Promise.all([
    db.payment.findMany({ orderBy: { id: "desc" } }),
    db.project.findMany({ where: { status: { notIn: ["draft", "cancelled"] } }, orderBy: { id: "desc" } }),
  ]);
  return (<>
    <h1>Invoice proyek</h1>
    <ul className="mb-6">{projects.map((p) => <li key={p.id}><Link className="underline" href={`/invoice/${p.id}`}>INV-{p.id} · {p.client} · {rp(p.total)}</Link></li>)}</ul>
    <h1>Nota pembayaran</h1>
    <ul>{payments.map((p) => <li key={p.id}><Link className="underline" href={`/nota/${p.id}`}>NT-{p.id} · {p.kind} · {rp(p.amount)}</Link></li>)}</ul>
  </>);
}