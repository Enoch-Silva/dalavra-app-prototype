"use client";

import { Paperclip, Send, WifiOff } from "lucide-react";
import { useId, useRef, useState } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { Notice } from "@/components/ui/Notice";

type Props = {
  attachLabel: string;
  onAttach: (file: File) => void;
  onSend: (body: string) => Promise<boolean>;
};

/** Barra de escrita do chat: clipe, campo e enviar (designs 14, 16, w04, w08). */
export function Composer({ attachLabel, onAttach, onSend }: Props) {
  const id = useId();
  const [text, setText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) {
      inputRef.current?.focus();
      return;
    }
    setText("");
    inputRef.current?.focus();
    const ok = await onSend(body);
    if (!ok) setText(body);
  }

  return (
    <form
      onSubmit={submit}
      className="on-dark m-3.5 mb-[max(0.875rem,env(safe-area-inset-bottom))] flex shrink-0 items-center gap-2 rounded-[26px] bg-bar p-2 lg:m-2.5 lg:rounded-3xl lg:p-[7px]"
    >
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onAttach(f);
        }}
      />
      <IconButton label={attachLabel} className="size-12 rounded-[18px] text-bar-text hover:bg-bar-fill lg:size-[46px] lg:rounded-2xl" onClick={() => fileRef.current?.click()}>
        <Paperclip size={20} aria-hidden />
      </IconButton>
      <label htmlFor={id} className="sr-only">
        Mensagem
      </label>
      <input
        ref={inputRef}
        id={id}
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={2000}
        autoComplete="off"
        enterKeyHint="send"
        placeholder="Escreva uma mensagem…"
        className="h-12 min-w-0 flex-1 rounded-[18px] border-0 bg-bar-fill px-4 text-[16px] text-bar-text outline-none placeholder:text-[14px] placeholder:text-bar-ink focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring lg:h-[46px] lg:rounded-2xl lg:text-[14px]"
      />
      <IconButton type="submit" label="Enviar mensagem" className="size-12 rounded-[18px] bg-sprout text-on-sprout hover:bg-sprout hover:brightness-110 lg:size-[46px] lg:rounded-2xl">
        <Send size={20} aria-hidden />
      </IconButton>
    </form>
  );
}

/** Faixa «Sem internet» do chat (design 27). */
export function OfflineBanner() {
  return (
    <Notice tone="warn" role="status" icon={<WifiOff size={18} aria-hidden className="shrink-0" />} className="mx-3.5 mt-0.5 shrink-0 lg:mt-3">
      <strong className="font-bold">Sem internet.</strong> Pode escrever. As mensagens seguem quando a rede voltar.
    </Notice>
  );
}
