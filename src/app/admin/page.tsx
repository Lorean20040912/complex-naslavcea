import { Suspense } from "react";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { loadAdminData } from "@/lib/admin";
import { currentRevs } from "@/lib/rev";
import { AdminApp } from "./AdminApp";

export default function AdminPage() {
  return (
    <Suspense fallback={<p style={{ padding: 24 }}>Se încarcă…</p>}>
      <Panel />
    </Suspense>
  );
}

async function Panel() {
  await connection();
  const admin = await requireAdmin();
  const revs = currentRevs(); // taken before the data: a change in between is simply fetched again
  return <AdminApp initial={await loadAdminData()} revs={revs} who={admin.displayName} />;
}
