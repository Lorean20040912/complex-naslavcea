"use client";

import { useActionState } from "react";
import { loginAction } from "../actions";

export function LoginForm({ next }: { next?: string }) {
  const [error, action, pending] = useActionState(loginAction, null);
  return (
    <form action={action}>
      {next && <input type="hidden" name="v" value={next} />}
      <label className="fld2">
        Nume
        <input name="username" autoComplete="username" autoCapitalize="none" defaultValue="gazda" required />
      </label>
      <label className="fld2">
        Parola
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      {error && (
        <p role="alert" style={{ color: "var(--red)", fontWeight: 800 }}>
          {error}
        </p>
      )}
      <button className="big yes" style={{ width: "100%" }} disabled={pending}>
        {pending ? "Se verifică…" : "Intră"}
      </button>
    </form>
  );
}
