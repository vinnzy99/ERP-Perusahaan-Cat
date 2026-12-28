import "./globals.css";
import Link from "next/link";
export const metadata = { title: "ERP Cat" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (<html lang="id"><body>
    <nav className="flex gap-4 border-b border-stone-300 bg-white p-3">
      <Link href="/">Stok</Link><Link href="/pos">POS</Link><Link href="/projects">Proyek</Link>
      <Link href="/purchasing">Pembelian</Link>
      <Link href="/login" className="ml-auto">Ganti akun</Link>
    </nav>
    <main className="mx-auto max-w-5xl overflow-x-auto p-4">{children}</main>
  </body></html>);
}
