"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, type ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { Notice } from "@/components/ui/Notice";
import { authErrorMessage } from "./auth-errors";
import { authHref } from "./redirects";

type LinkProps = Omit<ComponentProps<typeof Link>, "href"> & { href: string };

function AuthLinkWithNext({ href, ...props }: LinkProps) {
  const next = useSearchParams().get("next");
  return <Link href={authHref(href, next)} {...props} />;
}

/**
 * Ligação entre páginas de acesso que leva o `?next=` consigo.
 * Sem o Suspense a página inteira deixava de ser pré-desenhada (useSearchParams).
 */
export function AuthLink(props: LinkProps) {
  return (
    <Suspense fallback={<Link {...props} />}>
      <AuthLinkWithNext {...props} />
    </Suspense>
  );
}

/** Separadores «Entrar» / «Criar conta» do w05 (só no web; no telemóvel são ecrãs separados). */
export function AuthTabs({ current }: { current: "entrar" | "criar-conta" }) {
  const tab = (href: string, label: string, active: boolean) => (
    <AuthLink
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center justify-center rounded-xl text-[13px] no-underline",
        active ? "bg-seg font-semibold text-ink" : "font-medium text-ink3 hover:text-ink",
      )}
    >
      {label}
    </AuthLink>
  );
  return (
    <nav aria-label="Acesso" className="hidden grid-cols-2 gap-1 rounded-2xl bg-fill p-1 lg:grid">
      {tab("/entrar", "Entrar", current === "entrar")}
      {tab("/criar-conta", "Criar conta", current === "criar-conta")}
    </nav>
  );
}

function LinkErrorInner({ className }: { className?: string }) {
  const erro = useSearchParams().get("erro");
  if (erro !== "link") return null;
  return (
    <Notice tone="danger" role="alert" className={className}>
      {authErrorMessage({ code: "otp_expired" })}
    </Notice>
  );
}

/** /entrar?erro=link: o link do e-mail expirou ou já foi usado (vem de /auth/confirm). */
export function LinkErrorNotice({ className }: { className?: string }) {
  return (
    <Suspense fallback={null}>
      <LinkErrorInner className={className} />
    </Suspense>
  );
}
