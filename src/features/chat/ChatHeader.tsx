"use client";

import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { IconButton, IconLink } from "@/components/ui/IconButton";

type Back = { label: string } & ({ href: string; onClick?: never } | { onClick: () => void; href?: never });

type Props = {
  /** mobile: designs 14, 16, 27 (só abaixo de lg). web: w04, w08 (só a partir de lg). */
  variant: "mobile" | "web";
  name: string;
  subtitle: string;
  back?: Back;
  actions?: ReactNode;
};

/** Cabeçalho do chat: avatar da outra parte, nome, pedido e ações. */
export function ChatHeader({ variant, name, subtitle, back, actions }: Props) {
  if (variant === "web") {
    return (
      <div className="hidden shrink-0 items-center gap-3 border-b border-line px-4 py-3.5 lg:flex">
        <Avatar name={name} />
        <div className="min-w-0 flex-1">
          <h2 className="m-0 truncate text-[16px] leading-[1.22] font-semibold">{name}</h2>
          <div className="truncate text-[12px] text-ink3">{subtitle}</div>
        </div>
        {actions}
      </div>
    );
  }
  const chevron = <ChevronLeft size={20} aria-hidden />;
  return (
    <header className="flex shrink-0 items-center gap-3 px-3 pt-3.5 pb-2.5 lg:hidden">
      {back &&
        (back.href ? (
          <IconLink href={back.href} label={back.label} variant="soft">
            {chevron}
          </IconLink>
        ) : (
          <IconButton label={back.label} variant="soft" onClick={back.onClick}>
            {chevron}
          </IconButton>
        ))}
      <Avatar name={name} />
      <div className="flex min-w-0 flex-1 flex-col">
        <h1 className="m-0 truncate text-[15px] leading-[23px] font-semibold">{name}</h1>
        <span className="truncate text-[12px] text-ink3">{subtitle}</span>
      </div>
      {actions}
    </header>
  );
}
