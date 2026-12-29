"use client";

import { useState } from "react";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { authErrorMessage } from "./auth-errors";
import { usePendingEmail } from "./pending-email";
import { confirmRedirectUrl, currentNext } from "./redirects";

/** Texto com o e-mail para onde foi o link (lido da sessão do browser). */
export function PendingEmailText() {
  const email = usePendingEmail();
  return (
    <p className="m-0 text-[14px] leading-[21px] text-ink3">
      {email ? (
        <>
          Enviámos um link para <strong className="font-semibold break-all text-ink">{email}</strong>. Abra-o para ativar a conta.
        </>
      ) : (
        "Enviámos-lhe um link por e-mail. Abra-o para ativar a conta."
      )}
    </p>
  );
}

/** «Enviar outra vez» o e-mail de confirmação. */
export function ResendConfirmation() {
  const email = usePendingEmail();
  const toast = useToast();
  const [sending, setSending] = useState(false);
  if (!email) return null;

  async function resend() {
    if (!email) return;
    setSending(true);
    const { error } = await createClient().auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: confirmRedirectUrl(publicEnv().NEXT_PUBLIC_SITE_URL, currentNext("/")) },
    });
    setSending(false);
    if (error) toast.error(authErrorMessage(error));
    else toast.success("Enviámos outra vez o e-mail de confirmação.");
  }

  return (
    <Button variant="soft" size="lg" block loading={sending} onClick={resend}>
      Enviar outra vez
    </Button>
  );
}
