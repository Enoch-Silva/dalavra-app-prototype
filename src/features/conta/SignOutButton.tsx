"use client";

import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { signOut } from "./sign-out";

/** «Terminar sessão» do 08. */
export function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);
  const [navigating, startTransition] = useTransition();
  const leaving = signingOut || navigating;

  async function leave() {
    setSigningOut(true);
    try {
      await signOut(qc);
    } finally {
      setSigningOut(false);
    }
    startTransition(() => {
      router.replace("/");
      router.refresh();
    });
  }

  return (
    <div className={className}>
      <Button variant="danger-text" size="lg" block onClick={leave} loading={leaving} icon={<LogOut size={18} aria-hidden />}>
        Terminar sessão
      </Button>
    </div>
  );
}
