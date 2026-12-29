import { beforeEach, describe, expect, it } from "vitest";
import {
  clearOutbox,
  enqueue,
  flushOutbox,
  listOutbox,
  outboxMayHaveItems,
  retryOutboxItem,
  subscribeOutbox,
  type NewOutboxItem,
  type OutboxItem,
  type SendResult,
} from "./outbox";

let n = 0;
function item(userId: string, orderId: string, body: string, extra: Partial<NewOutboxItem> = {}): NewOutboxItem {
  n++;
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    userId,
    orderId,
    kind: "text",
    body,
    isPaymentProof: false,
    image: null,
    createdAt: new Date(2026, 11, 24, 10, n).toISOString(),
    ...extra,
  };
}

/** Servidor de mentira: guarda por id, como a chave primária de order_messages. */
function fakeServer() {
  const rows = new Map<string, string>();
  const order: string[] = [];
  let offline = false;
  const failIds = new Set<string>();
  const send = async (i: OutboxItem): Promise<SendResult<{ id: string }>> => {
    if (offline) return { status: "retry" };
    if (failIds.has(i.id)) return { status: "failed", error: "recusada" };
    if (rows.has(i.id)) return { status: "sent", row: { id: i.id } }; // 23505: já existe, conta como enviada
    rows.set(i.id, i.body ?? "");
    order.push(i.body ?? "");
    return { status: "sent", row: { id: i.id } };
  };
  return {
    send,
    rows,
    order,
    failIds,
    setOffline: (v: boolean) => {
      offline = v;
    },
  };
}

describe("fila sem rede", () => {
  beforeEach(async () => {
    await clearOutbox();
  });

  it("guarda e envia pela ordem em que se escreveu", async () => {
    await enqueue(item("ana", "p1", "um"));
    await enqueue(item("ana", "p1", "dois"));
    await enqueue(item("ana", "p2", "três"));
    expect((await listOutbox("ana", "p1")).map((i) => i.body)).toEqual(["um", "dois"]);

    const server = fakeServer();
    const r = await flushOutbox("ana", server.send);
    expect(r).toEqual({ sent: 3, failed: 0, retry: false });
    expect(server.order).toEqual(["um", "dois", "três"]);
    expect(await listOutbox("ana")).toEqual([]);
    expect(outboxMayHaveItems()).toBe(false);
  });

  it("sem rede pára, mantém a ordem e reenvia depois sem duplicar", async () => {
    const a = item("ana", "p1", "a");
    const b = item("ana", "p1", "b");
    const c = item("ana", "p1", "c");
    await enqueue(a);
    await enqueue(b);
    await enqueue(c);

    const server = fakeServer();
    // A primeira chega ao servidor, mas a resposta perde-se: fica na fila.
    server.rows.set(a.id, "a");
    server.order.push("a");
    server.setOffline(true);
    const r1 = await flushOutbox("ana", server.send);
    expect(r1.retry).toBe(true);
    const waiting = await listOutbox("ana");
    expect(waiting.map((i) => i.body)).toEqual(["a", "b", "c"]);
    expect(waiting[0].attempts).toBe(1);
    expect(outboxMayHaveItems()).toBe(true);

    server.setOffline(false);
    const r2 = await flushOutbox("ana", server.send);
    expect(r2).toEqual({ sent: 3, failed: 0, retry: false });
    expect(server.order).toEqual(["a", "b", "c"]);
    expect(server.rows.size).toBe(3);
  });

  it("o mesmo id não entra duas vezes na fila", async () => {
    const a = item("ana", "p1", "a");
    await enqueue(a);
    await enqueue(a);
    expect(await listOutbox("ana")).toHaveLength(1);
  });

  it("um erro definitivo marca o item, segue para os outros e repete-se ao tocar", async () => {
    const a = item("ana", "p1", "a");
    const b = item("ana", "p1", "b");
    await enqueue(a);
    await enqueue(b);
    const server = fakeServer();
    server.failIds.add(a.id);
    const r = await flushOutbox("ana", server.send);
    expect(r).toEqual({ sent: 1, failed: 1, retry: false });
    const left = await listOutbox("ana");
    expect(left.map((i) => [i.body, i.error])).toEqual([["a", "recusada"]]);

    // Sem tocar, não volta a tentar.
    await flushOutbox("ana", server.send);
    expect(server.order).toEqual(["b"]);

    server.failIds.clear();
    await retryOutboxItem(a.id);
    await flushOutbox("ana", server.send);
    expect(server.order).toEqual(["b", "a"]);
    expect(await listOutbox("ana")).toEqual([]);
  });

  it("cada utilizador só envia e limpa o que é seu", async () => {
    await enqueue(item("ana", "p1", "da ana"));
    await enqueue(item("rui", "p9", "do rui"));
    const server = fakeServer();
    await flushOutbox("ana", server.send);
    expect(server.order).toEqual(["da ana"]);
    expect((await listOutbox("rui")).map((i) => i.body)).toEqual(["do rui"]);

    await enqueue(item("ana", "p1", "outra"));
    await clearOutbox("rui");
    expect(await listOutbox("rui")).toEqual([]);
    expect((await listOutbox("ana")).map((i) => i.body)).toEqual(["outra"]);

    await clearOutbox();
    expect(await listOutbox("ana")).toEqual([]);
    expect(outboxMayHaveItems()).toBe(false);
  });

  it("guarda a imagem comprimida para enviar quando houver rede", async () => {
    const data = new Uint8Array([1, 2, 3, 4]).buffer;
    await enqueue(item("ana", "p1", null as unknown as string, { kind: "image", image: { data, type: "image/webp", ext: "webp" } }));
    const [saved] = await listOutbox("ana");
    expect(saved.kind).toBe("image");
    expect(new Uint8Array(saved.image!.data)).toEqual(new Uint8Array([1, 2, 3, 4]));
  });

  it("avisa o chat quando uma mensagem segue", async () => {
    const events: string[] = [];
    const off = subscribeOutbox((e) => events.push(e.type === "sent" ? `sent:${e.item.body}` : e.type));
    await enqueue(item("ana", "p1", "olá"));
    await flushOutbox("ana", fakeServer().send);
    off();
    expect(events).toEqual(["change", "sent:olá"]);
  });

  it("envios ao mesmo tempo juntam-se e não repetem mensagens", async () => {
    await enqueue(item("ana", "p1", "x"));
    await enqueue(item("ana", "p1", "y"));
    const server = fakeServer();
    let calls = 0;
    const send = async (i: OutboxItem) => {
      calls++;
      return server.send(i);
    };
    await Promise.all([flushOutbox("ana", send), flushOutbox("ana", send), flushOutbox("ana", send)]);
    expect(server.order).toEqual(["x", "y"]);
    expect(calls).toBe(2);
  });
});
