// Lógica pura do chat: fusão das mensagens do servidor com as locais (fila), «Visto»,
// separadores de dia e o que ir buscar ao voltar à app. Sem React nem Supabase: testável.

import { addDays, formatChatDay, formatLongDate, luandaDate, weekdayName } from "@/lib/dates";
import type { Tables } from "@/lib/supabase/database.types";

export type MessageRow = Tables<"order_messages">;

/** Estado de uma mensagem que ainda não chegou ao servidor. */
export type LocalState = "sending" | "queued" | "failed";

export type ChatMessage = MessageRow & {
  /** Só nas mensagens escritas aqui que o servidor ainda não confirmou. */
  local?: { state: LocalState; error?: string | null; imageUrl?: string | null };
};

const time = (iso: string) => Date.parse(iso);

/** Ordem do servidor: created_at e, no empate, o id. */
export function byCreatedAt(a: Pick<MessageRow, "created_at" | "id">, b: Pick<MessageRow, "created_at" | "id">): number {
  const d = time(a.created_at) - time(b.created_at);
  if (d !== 0) return d;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Junta linhas recebidas (carga inicial, Realtime, recuperação) às que já existem, pelo id.
 * O read_at só avança: uma cópia antiga sem «visto» não apaga um «visto» já recebido.
 */
export function upsertRows(current: Record<string, MessageRow>, rows: readonly MessageRow[]): Record<string, MessageRow> {
  if (rows.length === 0) return current;
  const next = { ...current };
  for (const row of rows) {
    const prev = next[row.id];
    next[row.id] = prev && prev.read_at && !row.read_at ? { ...row, read_at: prev.read_at } : row;
  }
  return next;
}

/**
 * Lista final do chat: as do servidor por ordem de created_at e, depois, as locais que o servidor
 * ainda não tem, pela ordem da fila. Uma mensagem local que já chegou ao servidor não se repete.
 */
export function mergeMessages(server: readonly MessageRow[], local: readonly ChatMessage[]): ChatMessage[] {
  const confirmed = new Map<string, MessageRow>();
  for (const m of server) confirmed.set(m.id, m);
  const sorted: ChatMessage[] = [...confirmed.values()].sort(byCreatedAt);
  const seen = new Set(confirmed.keys());
  for (const m of local) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    sorted.push(m);
  }
  return sorted;
}

/**
 * Desde quando ir buscar mensagens ao voltar à app ou à rede: a última recebida, ou a mais antiga
 * das minhas ainda sem «visto» (para o «Visto» se atualizar). null = ir buscar tudo.
 */
export function catchUpSince(server: readonly MessageRow[], userId: string): string | null {
  let since: string | null = null;
  for (const m of server) if (since === null || time(m.created_at) > time(since)) since = m.created_at;
  for (const m of server) {
    if (m.sender_id === userId && !m.read_at && since !== null && time(m.created_at) < time(since)) since = m.created_at;
  }
  return since;
}

export type DeliveryMark = "seen" | "sent";

/**
 * Marcas nas minhas mensagens (design 14 e 27): «Visto» na última que a outra parte leu e
 * «Enviada» na última que enviei, se for outra. As anteriores ficam sem marca.
 */
export function deliveryMarks(messages: readonly ChatMessage[], userId: string): Record<string, DeliveryMark> {
  let lastOwn: ChatMessage | null = null;
  let lastSeen: ChatMessage | null = null;
  for (const m of messages) {
    if (m.local || m.sender_id !== userId) continue;
    lastOwn = m;
    if (m.read_at) lastSeen = m;
  }
  const marks: Record<string, DeliveryMark> = {};
  if (lastSeen) marks[lastSeen.id] = "seen";
  if (lastOwn && lastOwn !== lastSeen) marks[lastOwn.id] = "sent";
  return marks;
}

/** A última mensagem da outra parte ainda por ler (para chamar mark_messages_read). */
export function lastUnreadFromOther(messages: readonly ChatMessage[], userId: string): string | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (!m.local && m.sender_id && m.sender_id !== userId && !m.read_at) return m.id;
  }
  return null;
}

export type ChatEntry = { type: "day"; key: string; label: string } | { type: "message"; key: string; message: ChatMessage };

/** Separadores «Hoje», «Ontem», «Sábado, 21 nov» antes da primeira mensagem de cada dia (Luanda). */
export function withDaySeparators(messages: readonly ChatMessage[], now: Date = new Date()): ChatEntry[] {
  const out: ChatEntry[] = [];
  let day: string | null = null;
  for (const m of messages) {
    const d = luandaDate(m.created_at);
    if (d !== day) {
      day = d;
      out.push({ type: "day", key: `dia-${d}`, label: formatChatDay(m.created_at, now) });
    }
    out.push({ type: "message", key: m.id, message: m });
  }
  return out;
}

/**
 * «Entrega combinada para 21/11, 10h–12h» (escrito pela base de dados) → «… para sábado, 10h–12h» (20).
 * A mais de seis dias o dia da semana já é ambíguo: «… para sábado, 28 nov, 10h–12h».
 */
export function agreedText(body: string, sentAt: string): string {
  return body.replace(/(\d{2})\/(\d{2})(?=,)/, (_, day: string, month: string) => {
    const sent = luandaDate(sentAt);
    const year = Number(sent.slice(0, 4));
    const sameYear = `${year}-${month}-${day}`;
    const date = sameYear >= sent ? sameYear : `${year + 1}-${month}-${day}`;
    if (date <= addDays(sent, 6)) return weekdayName(date);
    const long = formatLongDate(date);
    return long[0].toLowerCase() + long.slice(1);
  });
}
