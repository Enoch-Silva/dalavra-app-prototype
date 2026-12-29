import { describe, expect, it, vi } from "vitest";
import { isAuthorizedCron } from "./cron-auth";
import { dispatchNotifications, isGoneStatus, type DispatchDeps, type PendingNotification, type StoredSubscription } from "./dispatch";
import { cleanupCutoff, cleanupOrderImages, type CleanupDeps, type ExpiredImage } from "./image-cleanup";

const SECRET = "um-segredo-com-mais-de-16-caracteres";

describe("autorização por CRON_SECRET", () => {
  it("aceita o Bearer certo", () => {
    expect(isAuthorizedCron(`Bearer ${SECRET}`, SECRET)).toBe(true);
    expect(isAuthorizedCron(`bearer ${SECRET}`, SECRET)).toBe(true);
  });

  it("recusa o resto", () => {
    expect(isAuthorizedCron(null, SECRET)).toBe(false);
    expect(isAuthorizedCron("", SECRET)).toBe(false);
    expect(isAuthorizedCron(SECRET, SECRET)).toBe(false);
    expect(isAuthorizedCron(`Bearer ${SECRET}x`, SECRET)).toBe(false);
    expect(isAuthorizedCron(`Bearer ${SECRET.slice(0, -1)}`, SECRET)).toBe(false);
    expect(isAuthorizedCron("Bearer ", SECRET)).toBe(false);
    expect(isAuthorizedCron(`Basic ${SECRET}`, SECRET)).toBe(false);
  });

  it("sem segredo configurado nunca autoriza", () => {
    expect(isAuthorizedCron("Bearer ", "")).toBe(false);
    expect(isAuthorizedCron("Bearer undefined", undefined)).toBe(false);
  });
});

const NOW = new Date("2026-12-24T10:00:00Z");

function notification(id: string, user: string, url = `/pedidos/TD-${id}`, created = "2026-12-24T09:59:00Z"): PendingNotification {
  return { id, user_id: user, title: "Nova mensagem", body: "Olá", url, created_at: created };
}

function sub(endpoint: string, user: string): StoredSubscription {
  return { endpoint, user_id: user, p256dh: "k", auth: "a" };
}

function deps(batches: PendingNotification[][], subscriptions: StoredSubscription[], statuses: Record<string, number | "ok">) {
  const queue = [...batches];
  const sent: { endpoint: string; payload: unknown }[] = [];
  const removed: string[] = [];
  const d: DispatchDeps = {
    claim: vi.fn(async () => queue.shift() ?? []),
    subscriptionsFor: vi.fn(async (ids: string[]) => subscriptions.filter((s) => ids.includes(s.user_id))),
    send: vi.fn(async (s: StoredSubscription, payload: string) => {
      sent.push({ endpoint: s.endpoint, payload: JSON.parse(payload) });
      const status = statuses[s.endpoint] ?? "ok";
      return status === "ok" ? { ok: true as const } : { ok: false as const, statusCode: status };
    }),
    removeSubscriptions: vi.fn(async (endpoints: string[]) => {
      removed.push(...endpoints);
    }),
    now: () => NOW,
  };
  return { d, sent, removed };
}

describe("envio dos avisos", () => {
  it("envia para todas as subscrições do utilizador, com a referência do pedido como tag", async () => {
    const { d, sent } = deps([[notification("1042", "ana")]], [sub("e1", "ana"), sub("e2", "ana"), sub("e3", "rui")], {});
    const result = await dispatchNotifications(d);
    expect(sent.map((s) => s.endpoint)).toEqual(["e1", "e2"]);
    expect(sent[0].payload).toEqual({ title: "Nova mensagem", body: "Olá", url: "/pedidos/TD-1042", tag: "TD-1042" });
    expect(result).toMatchObject({ claimed: 1, sent: 2, failed: 0, removedSubscriptions: 0 });
  });

  it("apaga as subscrições que respondem 404 ou 410", async () => {
    const { d, removed } = deps(
      [[notification("1", "ana"), notification("2", "ana")]],
      [sub("vivo", "ana"), sub("morto", "ana"), sub("sumido", "ana"), sub("lento", "ana")],
      { morto: 410, sumido: 404, lento: 500 },
    );
    const result = await dispatchNotifications(d);
    expect(removed.sort()).toEqual(["morto", "sumido"]);
    expect(result.removedSubscriptions).toBe(2);
    expect(result.sent).toBe(2);
    expect(result.failed).toBeGreaterThanOrEqual(4);
  });

  it("conta quem não tem subscrição e reclama sem enviar os avisos antigos", async () => {
    const { d, sent } = deps([[notification("1", "sem"), notification("2", "ana", "/pedidos/TD-2", "2026-12-20T10:00:00Z")]], [sub("e1", "ana")], {});
    const result = await dispatchNotifications(d);
    expect(sent).toHaveLength(0);
    expect(result).toMatchObject({ claimed: 2, expired: 1, withoutSubscription: 1, sent: 0 });
  });

  it("um erro de rede conta como falha, sem parar o lote", async () => {
    const { d } = deps([[notification("1", "ana")]], [sub("e1", "ana"), sub("e2", "ana")], {});
    d.send = vi.fn().mockRejectedValueOnce(new Error("rede")).mockResolvedValueOnce({ ok: true });
    const result = await dispatchNotifications(d);
    expect(result).toMatchObject({ sent: 1, failed: 1, removedSubscriptions: 0 });
  });

  it("processa vários lotes até esvaziar", async () => {
    const { d } = deps([[notification("1", "ana"), notification("2", "ana")], [notification("3", "ana")]], [sub("e1", "ana")], {});
    const result = await dispatchNotifications(d, { batchSize: 2 });
    expect(d.claim).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ claimed: 3, sent: 3 });
  });

  it("404 e 410 são subscrições mortas; o resto não", () => {
    expect(isGoneStatus(404)).toBe(true);
    expect(isGoneStatus(410)).toBe(true);
    expect(isGoneStatus(429)).toBe(false);
    expect(isGoneStatus(null)).toBe(false);
  });
});

describe("limpeza das imagens do chat", () => {
  it("corta aos 30 dias", () => {
    expect(cleanupCutoff(NOW)).toBe("2026-11-24T10:00:00.000Z");
  });

  function cleanupDeps(batches: ExpiredImage[][]) {
    const queue = [...batches];
    const d: CleanupDeps = {
      findExpired: vi.fn(async () => queue.shift() ?? []),
      removeFiles: vi.fn(async () => {}),
      clearImagePaths: vi.fn(async () => {}),
      now: () => NOW,
    };
    return d;
  }

  it("apaga os ficheiros e limpa image_path, por lotes", async () => {
    const d = cleanupDeps([
      [
        { id: "m1", image_path: "o1/a.webp" },
        { id: "m2", image_path: "o1/b.webp" },
      ],
      [{ id: "m3", image_path: "o2/c.webp" }],
    ]);
    const result = await cleanupOrderImages(d, { batchSize: 2 });
    expect(d.findExpired).toHaveBeenCalledWith("2026-11-24T10:00:00.000Z", 2);
    expect(d.removeFiles).toHaveBeenNthCalledWith(1, ["o1/a.webp", "o1/b.webp"]);
    expect(d.clearImagePaths).toHaveBeenNthCalledWith(1, ["m1", "m2"]);
    expect(d.clearImagePaths).toHaveBeenNthCalledWith(2, ["m3"]);
    expect(result).toMatchObject({ messages: 3, files: 3, failedBatches: 0 });
  });

  it("se o Storage falhar, não limpa image_path e pára", async () => {
    const d = cleanupDeps([[{ id: "m1", image_path: "o1/a.webp" }]]);
    d.removeFiles = vi.fn(async () => {
      throw new Error("storage");
    });
    const result = await cleanupOrderImages(d);
    expect(d.clearImagePaths).not.toHaveBeenCalled();
    expect(result).toMatchObject({ messages: 0, failedBatches: 1 });
  });
});
