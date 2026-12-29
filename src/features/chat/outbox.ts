"use client";

// Fila de mensagens do chat (Fase 10, ecrã 27), em IndexedDB com `idb`.
// Todas as mensagens escritas passam por aqui: ficam guardadas antes de seguir, por ordem e por
// utilizador, e só saem da fila quando o servidor as aceita. Como o id da mensagem é gerado no
// cliente, reenviar não duplica (o servidor responde 23505 e conta como enviada).
// Envia-se nos eventos `online` e `visibilitychange` e ao abrir a app (OutboxSync): não se usa
// Background Sync, que o iPhone não tem.

import { openDB, type DBSchema, type IDBPDatabase } from "idb";

export type OutboxImage = {
  /** ArrayBuffer e não Blob: o Safari antigo perdia Blobs guardados em IndexedDB. */
  data: ArrayBuffer;
  type: "image/webp" | "image/jpeg";
  ext: "webp" | "jpg";
};

export type OutboxItem = {
  /** Ordem de chegada à fila (chave do IndexedDB). */
  seq: number;
  /** Id da mensagem (order_messages.id), gerado no cliente. */
  id: string;
  userId: string;
  orderId: string;
  kind: "text" | "image";
  body: string | null;
  isPaymentProof: boolean;
  image: OutboxImage | null;
  /** Caminho no Storage depois de a imagem ter subido (não volta a subir ao repetir). */
  imagePath: string | null;
  /** Hora do telemóvel quando foi escrita (o servidor põe a sua ao inserir). */
  createdAt: string;
  /** Tentativas falhadas por falta de rede. */
  attempts: number;
  /** Erro definitivo (a pessoa toca para repetir). */
  error: string | null;
};

export type NewOutboxItem = Omit<OutboxItem, "seq" | "attempts" | "error" | "imagePath">;

export type SendResult<Row = unknown> =
  | { status: "sent"; row?: Row | null }
  | { status: "retry" }
  | { status: "failed"; error: string };

export type FlushResult = { sent: number; failed: number; retry: boolean };

export type OutboxEvent = { type: "change" } | { type: "sent"; item: OutboxItem; row: unknown };

interface Schema extends DBSchema {
  outbox: {
    key: number;
    value: OutboxItem;
    indexes: { id: string; userId: string };
  };
}

const DB_NAME = "dalavra-chat";
const STORE = "outbox";
/** Marca em localStorage para não abrir o IndexedDB ao arrancar quando a fila está vazia. */
const FLAG = "dalavra:outbox";

let dbPromise: Promise<IDBPDatabase<Schema>> | null = null;

function db(): Promise<IDBPDatabase<Schema>> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB indisponível"));
  dbPromise ??= openDB<Schema>(DB_NAME, 1, {
    upgrade(database) {
      const store = database.createObjectStore(STORE, { keyPath: "seq", autoIncrement: true });
      store.createIndex("id", "id", { unique: true });
      store.createIndex("userId", "userId");
    },
    blocking() {
      // Outra aba quer uma versão nova: fecha esta ligação para não a bloquear.
      void dbPromise?.then((d) => d.close());
      dbPromise = null;
    },
    terminated() {
      dbPromise = null;
    },
  }).catch((e) => {
    dbPromise = null;
    throw e;
  });
  return dbPromise;
}

const listeners = new Set<(e: OutboxEvent) => void>();

/** Avisa quando a fila muda (o chat volta a ler os itens da sua conversa). */
export function subscribeOutbox(cb: (e: OutboxEvent) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function emit(e: OutboxEvent) {
  for (const cb of listeners) {
    try {
      cb(e);
    } catch {
      // um ouvinte com erro não impede os outros
    }
  }
}

function setFlag(on: boolean) {
  try {
    if (on) localStorage.setItem(FLAG, "1");
    else localStorage.removeItem(FLAG);
  } catch {
    // localStorage indisponível: a fila continua a funcionar
  }
}

/** false só quando se sabe que a fila está vazia (evita trabalho ao abrir a app). */
export function outboxMayHaveItems(): boolean {
  try {
    return localStorage.getItem(FLAG) === "1";
  } catch {
    return true;
  }
}

/** Põe uma mensagem na fila. Repetir o mesmo id não cria outra. */
export async function enqueue(input: NewOutboxItem): Promise<OutboxItem> {
  const d = await db();
  const tx = d.transaction(STORE, "readwrite");
  const existing = await tx.store.index("id").get(input.id);
  if (existing) {
    await tx.done;
    return existing;
  }
  const draft = { ...input, attempts: 0, error: null, imagePath: null } as Omit<OutboxItem, "seq">;
  // keyPath autoIncrement: o IndexedDB atribui o seq.
  const seq = await tx.store.add(draft as OutboxItem);
  await tx.done;
  setFlag(true);
  emit({ type: "change" });
  return { ...draft, seq };
}

/** Itens de um utilizador (e, se indicado, de um pedido), pela ordem em que foram escritos. */
export async function listOutbox(userId: string, orderId?: string): Promise<OutboxItem[]> {
  const d = await db();
  const items = await d.getAllFromIndex(STORE, "userId", userId);
  if (items.length > 0) setFlag(true);
  return items.filter((i) => !orderId || i.orderId === orderId).sort((a, b) => a.seq - b.seq);
}

async function getById(id: string): Promise<OutboxItem | undefined> {
  const d = await db();
  return d.getFromIndex(STORE, "id", id);
}

/** Atualiza campos de um item (por exemplo o caminho da imagem depois de subir). */
export async function updateOutboxItem(id: string, patch: Partial<Pick<OutboxItem, "imagePath" | "attempts" | "error">>) {
  const d = await db();
  const tx = d.transaction(STORE, "readwrite");
  const item = await tx.store.index("id").get(id);
  if (item) await tx.store.put({ ...item, ...patch });
  await tx.done;
  if (item) emit({ type: "change" });
}

/** «Tocar para repetir»: tira o erro para o item voltar a seguir no próximo envio. */
export async function retryOutboxItem(id: string) {
  await updateOutboxItem(id, { error: null, attempts: 0 });
}

async function removeItem(item: OutboxItem) {
  const d = await db();
  await d.delete(STORE, item.seq);
  if ((await d.count(STORE)) === 0) setFlag(false);
}

/**
 * Esvazia a fila: só a de um utilizador, ou toda (ao terminar sessão, signOut chama sem argumentos).
 * Mantém-se este export: é usado por src/features/conta/sign-out.ts.
 */
export async function clearOutbox(userId?: string): Promise<void> {
  let d: IDBPDatabase<Schema>;
  try {
    d = await db();
  } catch {
    setFlag(false);
    return;
  }
  const tx = d.transaction(STORE, "readwrite");
  if (userId) {
    let cursor = await tx.store.index("userId").openCursor(userId);
    while (cursor) {
      await cursor.delete();
      cursor = await cursor.continue();
    }
  } else {
    await tx.store.clear();
  }
  await tx.done;
  if ((await d.count(STORE)) === 0) setFlag(false);
  emit({ type: "change" });
}

let running: Promise<FlushResult> | null = null;
let again = false;

/**
 * Envia a fila de um utilizador, por ordem. Uma falta de rede pára o envio (o resto espera pela
 * próxima vez, pela mesma ordem); um erro definitivo marca o item e segue para o seguinte.
 * Chamadas ao mesmo tempo (online + visibilitychange) juntam-se num só envio.
 */
export function flushOutbox<Row>(userId: string, send: (item: OutboxItem) => Promise<SendResult<Row>>): Promise<FlushResult> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    const total: FlushResult = { sent: 0, failed: 0, retry: false };
    try {
      do {
        again = false;
        const r = await flushOnce(userId, send);
        total.sent += r.sent;
        total.failed += r.failed;
        total.retry = r.retry;
        if (r.retry) break;
      } while (again);
    } finally {
      running = null;
    }
    return total;
  })();
  return running;
}

async function flushOnce<Row>(userId: string, send: (item: OutboxItem) => Promise<SendResult<Row>>): Promise<FlushResult> {
  const result: FlushResult = { sent: 0, failed: 0, retry: false };
  const items = await listOutbox(userId);
  for (const listed of items) {
    if (listed.error) continue;
    // Relê: outro envio (outra aba) pode já o ter tirado ou mudado.
    const item = await getById(listed.id);
    if (!item || item.error) continue;
    let r: SendResult<Row>;
    try {
      r = await send(item);
    } catch {
      r = { status: "retry" };
    }
    if (r.status === "sent") {
      await removeItem(item);
      result.sent++;
      emit({ type: "sent", item, row: r.row ?? null });
    } else if (r.status === "retry") {
      await updateOutboxItem(item.id, { attempts: item.attempts + 1 });
      result.retry = true;
      return result;
    } else {
      await updateOutboxItem(item.id, { error: r.error });
      result.failed++;
    }
  }
  return result;
}
