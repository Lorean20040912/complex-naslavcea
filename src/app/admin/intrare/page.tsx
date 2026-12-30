import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

export default function LoginPage({ searchParams }: PageProps<"/admin/intrare">) {
  return (
    <main className="login">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="llogo" src="/logo.png" width="900" height="561" alt="Complex Turistic Rural Naslavcea" />
      <h1>Panoul gazdei</h1>
      <p>Scrieți numele și parola primite.</p>
      <Suspense fallback={<LoginForm />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/admin/intrare">["searchParams"] }) {
  const v = (await searchParams).v;
  return <LoginForm next={v === "rez" ? "rez" : undefined} />;
}
