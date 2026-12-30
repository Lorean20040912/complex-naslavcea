"use client";

import { useActionState, useState } from "react";
import { loginAction } from "../actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(loginAction, null);
  // Kept here, so the name and password stay filled in when the code is asked for.
  const [user, setUser] = useState("gazda");
  const [pw, setPw] = useState("");
  const [code, setCode] = useState("");
  const need = !!state?.needCode;
  return (
    <form action={action}>
      {next && <input type="hidden" name="v" value={next} />}
      <label className="fld2" hidden={need}>
        Nume
        <input name="username" autoComplete="username" autoCapitalize="none" value={user} onChange={(e) => setUser(e.target.value)} required />
      </label>
      <label className="fld2" hidden={need}>
        Parola
        <input name="password" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required />
      </label>
      {need && (
        <label className="fld2">
          Codul din Google Authenticator
          <small>Deschideți aplicația pe telefon și scrieți cele 6 cifre de la „Naslavcea”.</small>
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoFocus
            required
            style={{ fontSize: "1.6rem", letterSpacing: ".3em", textAlign: "center" }}
          />
        </label>
      )}
      {state?.error && (
        <p role="alert" style={{ color: "var(--red)", fontWeight: 800 }}>
          {state.error}
        </p>
      )}
      <button className="big yes" style={{ width: "100%" }} disabled={pending}>
        {pending ? "Se verifică…" : "Intră"}
      </button>
    </form>
  );
}
