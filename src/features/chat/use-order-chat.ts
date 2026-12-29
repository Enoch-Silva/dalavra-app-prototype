"use client";

import { useEffect, useEffectEvent, useMemo, useReducer, useRef, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { createClient } from "@/lib/supabase/client";
import { useOnline } from "@/lib/use-online";
import { outboxImageUrl, rememberSentImage } from "./chat-images";
import {
  catchUpSince,
  deliveryMarks,
  lastUnreadFromOther,
  mergeMessages,
  upsertRows,
  type ChatMessage,
  type MessageRow,
} from "./messages";
import { enqueue, listOutbox, retryOutboxItem, subscribeOutbox, type NewOutboxItem, type OutboxImage, type OutboxItem } from "./outbox";
import { flushPendingOutbox, sendOutboxItem } from "./send";

type State = { server: Record<string, MessageRow>; outbox: OutboxItem[] };
type Action = { type: "upsert"; rows: readonly MessageRow[] } | { type: "outbox"; items: OutboxItem[] };

function reducer(state: State, action: Action): State {
  if (action.type === "outbox") return { ...state, outbox: action.items };
  const server = upsertRows(state.server, action.rows);
  return server === state.server ? state : { ...state, server };
}

/**
 * Nome único por subscrição: ao voltar de <Activity> (ou no StrictMode) o canal anterior ainda pode
 * estar a fechar, e supabase.channel() devolveria esse mesmo canal já subscrito.
 */
let channelSeq = 0;

function toChatMessage(item: OutboxItem, online: boolean): ChatMessage {
  return {
    id: item.id,
    order_id: item.orderId,
    sender_id: item.userId,
    kind: item.kind,
    body: item.body,
    image_path: item.imagePath,
    is_payment_proof: item.isPaymentProof,
    proposal_id: null,
    created_at: item.createdAt,
    read_at: null,
    local: {
      state: item.error ? "failed" : online && item.attempts === 0 ? "sending" : "queued",
      error: item.error,
      imageUrl: outboxImageUrl(item.id, item.image),
    },
  };
}

type Options = {
  orderId: string;
  userId: string;
  /** Mensagens lidas no servidor (e de novo a cada router.refresh). */
  initialMessages: MessageRow[];
  /** O chat está à vista (no telemóvel do produtor pode estar no separador «Pedido»). */
  active: boolean;
  /** O pedido ou uma proposta mudou: a página volta a ler os dados do topo. */
  onOrderChange: () => void;
  /** Mensagens marcadas como lidas: as listas atualizam a contagem de não lidas. */
  onRead?: () => void;
};

export type SendImageInput = { image: OutboxImage; caption: string; isPaymentProof: boolean };

/**
 * Conversa de um pedido: histórico, Realtime (postgres_changes filtrado pelo pedido), recuperação do
 * que falta ao voltar à app ou à rede, «Visto» e envio pela fila (id gerado no cliente).
 */
export function useOrderChat({ orderId, userId, initialMessages, active, onOrderChange, onRead }: Options) {
  const [supabase] = useState(createClient);
  const online = useOnline();
  const toast = useToast();
  const [state, dispatch] = useReducer(reducer, initialMessages, (rows) => ({ server: upsertRows({}, rows), outbox: [] }));

  // A página voltou a ler os dados no servidor: junta as mensagens que vierem.
  const [lastInitial, setLastInitial] = useState(initialMessages);
  if (lastInitial !== initialMessages) {
    setLastInitial(initialMessages);
    dispatch({ type: "upsert", rows: initialMessages });
  }

  // Mensagens deste pedido que estão na fila (a enviar, sem rede ou com erro).
  useEffect(() => {
    let alive = true;
    const load = () => {
      listOutbox(userId, orderId).then(
        (items) => {
          if (alive) dispatch({ type: "outbox", items });
        },
        () => {},
      );
    };
    load();
    const off = subscribeOutbox((e) => {
      if (e.type === "sent" && e.item.orderId === orderId && e.row) {
        const row = e.row as MessageRow;
        rememberSentImage(row.id, row.image_path);
        dispatch({ type: "upsert", rows: [row] });
      }
      load();
    });
    return () => {
      alive = false;
      off();
    };
  }, [userId, orderId]);

  // Vai buscar o que falta desde a última mensagem recebida (e o «Visto» das minhas por ver).
  const catchUp = useEffectEvent(async () => {
    const since = catchUpSince(Object.values(state.server), userId);
    let query = supabase.from("order_messages").select("*").eq("order_id", orderId);
    if (since) query = query.gte("created_at", since);
    const { data } = await query.order("created_at", { ascending: true }).limit(500);
    if (data?.length) dispatch({ type: "upsert", rows: data });
  });
  const orderChanged = useEffectEvent(() => onOrderChange());
  const messagesRead = useEffectEvent(() => onRead?.());

  useEffect(() => {
    const filter = `order_id=eq.${orderId}`;
    const onRow = (payload: { new: unknown }) => {
      const row = payload.new as MessageRow | null;
      if (row?.id) dispatch({ type: "upsert", rows: [row] });
    };
    const channel = supabase
      .channel(`pedido:${orderId}:${++channelSeq}`, { config: { postgres_changes_options: { wait: true } } })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "order_messages", filter }, onRow)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "order_messages", filter }, onRow)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${orderId}` }, () => orderChanged())
      .on("postgres_changes", { event: "*", schema: "public", table: "delivery_proposals", filter }, () => orderChanged())
      .subscribe((status) => {
        // Também depois de cada nova ligação: recupera o que passou enquanto esteve em baixo.
        if (status === "SUBSCRIBED") void catchUp();
      });

    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      void catchUp();
      if (hiddenAt && Date.now() - hiddenAt > 30_000) orderChanged();
    };
    const onOnline = () => {
      void catchUp();
      orderChanged();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);
    // As rotas ficam escondidas em <Activity>: o canal fecha aqui e reabre quando a página volta.
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
      void supabase.removeChannel(channel);
    };
  }, [supabase, orderId]);

  const messages = useMemo(
    () => mergeMessages(Object.values(state.server), state.outbox.map((i) => toChatMessage(i, online))),
    [state, online],
  );
  const marks = useMemo(() => deliveryMarks(messages, userId), [messages, userId]);
  const unreadId = useMemo(() => lastUnreadFromOther(messages, userId), [messages, userId]);

  // «Visto»: ao abrir o chat e quando chegam mensagens com a janela visível.
  const markedRef = useRef<string | null>(null);
  const markRead = useEffectEvent(() => {
    if (!unreadId || markedRef.current === unreadId || document.visibilityState !== "visible") return;
    markedRef.current = unreadId;
    void supabase.rpc("mark_messages_read", { p_order: orderId }).then(({ error }) => {
      if (error) markedRef.current = null;
      else messagesRead();
    });
  });
  useEffect(() => {
    if (!active || !unreadId) return;
    markRead();
    const onVisibility = () => markRead();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [active, unreadId]);

  async function send(input: Pick<NewOutboxItem, "kind" | "body" | "isPaymentProof" | "image">): Promise<boolean> {
    const draft: NewOutboxItem = { ...input, id: crypto.randomUUID(), userId, orderId, createdAt: new Date().toISOString() };
    try {
      await enqueue(draft);
    } catch {
      // Sem IndexedDB (modo privado de browsers antigos): envia já, sem fila.
      const r = await sendOutboxItem(supabase, { ...draft, seq: 0, attempts: 0, error: null, imagePath: null });
      if (r.status === "sent") {
        if (r.row) dispatch({ type: "upsert", rows: [r.row] });
        return true;
      }
      toast.error(r.status === "failed" ? r.error : "Sem internet. Tente outra vez quando houver rede.");
      return false;
    }
    void flushPendingOutbox();
    return true;
  }

  return {
    messages,
    marks,
    online,
    sendText: (body: string) => send({ kind: "text", body, isPaymentProof: false, image: null }),
    sendImage: ({ image, caption, isPaymentProof }: SendImageInput) =>
      send({ kind: "image", body: caption.trim() || null, isPaymentProof, image }),
    retry: async (id: string) => {
      await retryOutboxItem(id).catch(() => {});
      void flushPendingOutbox();
    },
  };
}

export type OrderChat = ReturnType<typeof useOrderChat>;
