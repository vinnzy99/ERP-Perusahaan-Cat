"use client";
export default function Error({ reset }: { reset: () => void }) {
  return <div role="alert"><p>Gagal memuat data. Periksa koneksi database.</p><button onClick={reset}>Coba lagi</button></div>;
}
