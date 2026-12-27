import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { roles, sign } from "../../lib";

async function login(f: FormData) {
  "use server";
  const role = roles.find((r) => r === f.get("role"));
  if (!role || !process.env.DEMO_PASSWORD || f.get("password") !== process.env.DEMO_PASSWORD) redirect("/login?err=1");
  (await cookies()).set("s", `${role}.${sign(role)}`, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 28800 });
  redirect("/");
}
export default async function Page({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  return (<form action={login} className="flex max-w-xs flex-col gap-3">
    <h1>Masuk</h1>
    {(await searchParams).err && <p role="alert" className="text-red-700">Kata sandi salah.</p>}
    <label className="grid">Peran<select name="role">{roles.map((r) => <option key={r}>{r}</option>)}</select></label>
    <label className="grid">Kata sandi<input name="password" type="password" required /></label>
    <button>Masuk</button>
  </form>);
}
