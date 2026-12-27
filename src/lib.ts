import { PrismaClient } from "@prisma/client";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const g = globalThis as unknown as { db?: PrismaClient };
export const db = (g.db ??= new PrismaClient());
export const roles = ["admin", "sales", "warehouse", "foreman"] as const;
export type Role = (typeof roles)[number];
export const TEAMS: Record<number, string> = { 1: "Tim Budi", 2: "Tim Sari" };
export const rp = (n: number) => "Rp" + n.toLocaleString("id-ID");

export function sign(value: string) {
  const key = process.env.SESSION_SECRET;
  if (!key) throw new Error("SESSION_SECRET belum diisi");
  return createHmac("sha256", key).update(value).digest("hex");
}
export async function requireRole(...allowed: Role[]): Promise<Role> {
  const [role, mac = ""] = ((await cookies()).get("s")?.value ?? "").split(".");
  const ok = mac.length === 64 && timingSafeEqual(Buffer.from(mac), Buffer.from(sign(role)));
  if (!ok) redirect("/login");
  if (allowed.length && !allowed.includes(role as Role)) redirect("/?err=Akses+ditolak");
  return role as Role;
}
// Pesan error dibawa lewat URL; redirect harus di luar try.
export async function run(path: string, fn: () => Promise<unknown>) {
  let err = "";
  try { await fn(); } catch (e) {
    console.error(e);
    err = e instanceof Error && e.name === "Error" ? e.message : "Data tidak valid";
  }
  redirect(err ? `${path}?err=${encodeURIComponent(err)}` : path);
}
