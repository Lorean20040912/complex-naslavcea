import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/auth";
import { loadAdminData } from "@/lib/admin";
import { currentRevs } from "@/lib/rev";
import { tgStatus } from "@/lib/telegram";
import { AdminApp } from "./AdminApp";

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<p style={{ padding: 24 }}>Se încarcă…</p>}>
      <Panel searchParams={searchParams} />
    </Suspense>
  );
}

async function Panel({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  await connection();
  // The button in the Telegram message opens the bookings straight away (?v=rez), also after signing in.
  const start = (await searchParams).v === "rez" ? "rez" : "home";
  const admin = await currentAdmin();
  if (!admin) redirect(start === "rez" ? "/admin/intrare?v=rez" : "/admin/intrare");
  const revs = currentRevs(); // taken before the data: a change in between is simply fetched again
  const tg = await tgStatus();
  return <AdminApp initial={await loadAdminData()} revs={revs} who={admin.displayName} start={start} tg={tg.chats.length > 0 || tg.fromEnv} />;
}
