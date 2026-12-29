"use client";

import { useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Tables } from "@/lib/supabase/database.types";
import { ImageViewer } from "./ChatImage";
import { ChatLog } from "./ChatLog";
import { Composer, OfflineBanner } from "./Composer";
import { ImageSheet } from "./ImageSheet";
import type { ProposalActions } from "./ProposalMessage";
import type { OrderChat } from "./use-order-chat";

type Props = {
  chat: OrderChat;
  order: Tables<"orders">;
  proposals: Tables<"delivery_proposals">[];
  userId: string;
  viewer: "buyer" | "producer";
  /** Cabeçalho (o do telemóvel e o do web, cada um com a sua classe lg:). */
  header: ReactNode;
  /** Topo do pedido por cima da conversa (só no telemóvel). */
  top?: ReactNode;
  /** Avisos no fim da conversa. */
  footer?: ReactNode;
  /** Pode marcar a imagem como comprovativo (comprador, a pagar agora, por pagar). */
  canSendProof: boolean;
  proposalActions: ProposalActions;
  className?: string;
};

/** Coluna do chat: cabeçalho, faixa sem rede, topo, mensagens e barra de escrita. */
export function ChatPanel({ chat, order, proposals, userId, viewer, header, top, footer, canSendProof, proposalActions, className }: Props) {
  const [file, setFile] = useState<{ file: File; key: number } | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const viewing = useMemo(() => (viewingId ? (chat.messages.find((m) => m.id === viewingId) ?? null) : null), [chat.messages, viewingId]);

  return (
    <section
      aria-label={`Chat do pedido ${order.ref}`}
      className={cn("flex min-h-0 min-w-0 flex-col overflow-hidden bg-bg lg:rounded-[26px] lg:bg-surface", className)}
    >
      {header}
      {!chat.online && <OfflineBanner />}
      {top}
      <ChatLog
        messages={chat.messages}
        marks={chat.marks}
        userId={userId}
        viewer={viewer}
        order={order}
        proposalActions={proposalActions}
        proposals={proposals}
        footer={footer}
        onOpenImage={(m) => setViewingId(m.id)}
        onRetry={chat.retry}
      />
      <Composer
        attachLabel={canSendProof ? "Anexar imagem ou comprovativo" : "Anexar imagem"}
        onAttach={(f) => setFile((prev) => ({ file: f, key: (prev?.key ?? 0) + 1 }))}
        onSend={chat.sendText}
      />
      {file && (
        <ImageSheet
          key={file.key}
          file={file.file}
          onClose={() => setFile(null)}
          canBeProof={canSendProof}
          proofByDefault={!order.proof_sent_at}
          onSend={chat.sendImage}
        />
      )}
      <ImageViewer message={viewing} onClose={() => setViewingId(null)} />
    </section>
  );
}
