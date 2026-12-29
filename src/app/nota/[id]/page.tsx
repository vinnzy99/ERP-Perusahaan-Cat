import { notFound } from "next/navigation";
import { db, requireRole, rp } from "../../../lib";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin", "sales");
  const id = Number((await params).id);
  const pay = Number.isInteger(id) ? await db.payment.findUnique({ where: { id }, include: { project: true } }) : null;
  if (!pay) notFound();
  const items = (pay.items ?? []) as { name: string; qty: number; price: number }[];
  return (<article className="max-w-lg">
    <h1>Nota NT-{pay.id}</h1>
    <p>{pay.createdAt.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" })} · {pay.kind}</p>
    {pay.project && <p>{pay.project.client} (INV-{pay.project.id})</p>}
    {items.length > 0 && <table><tbody>{items.map((i) => <tr key={i.name}><td>{i.name}</td><td>{i.qty} × {rp(i.price)}</td><td>{rp(i.qty * i.price)}</td></tr>)}</tbody></table>}
    <p className="mt-3 text-lg font-semibold">Dibayar: {rp(pay.amount)}</p>
    <p className="mt-4 text-sm print:hidden">Tekan Ctrl + P untuk mencetak.</p>
  </article>);
}