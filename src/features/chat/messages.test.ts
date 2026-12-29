import { describe, expect, it } from "vitest";
import {
  agreedText,
  catchUpSince,
  deliveryMarks,
  lastUnreadFromOther,
  mergeMessages,
  upsertRows,
  withDaySeparators,
  type ChatMessage,
  type MessageRow,
} from "./messages";

const ANA = "ana";
const QUINTA = "quinta";

function row(id: string, at: string, extra: Partial<MessageRow> = {}): MessageRow {
  return {
    id,
    order_id: "p1",
    sender_id: ANA,
    kind: "text",
    body: id,
    image_path: null,
    is_payment_proof: false,
    proposal_id: null,
    created_at: at,
    read_at: null,
    ...extra,
  };
}

const local = (id: string, at: string, state: "sending" | "queued" | "failed" = "queued"): ChatMessage => ({
  ...row(id, at),
  local: { state },
});

describe("fusão das mensagens", () => {
  it("ordena as do servidor por created_at, mesmo com formatos de hora diferentes", () => {
    const out = mergeMessages(
      [row("b", "2026-12-24T09:36:00.000000+00:00"), row("a", "2026-12-24T10:35:00+01:00"), row("c", "2026-12-24T09:41:00Z")],
      [],
    );
    expect(out.map((m) => m.id)).toEqual(["a", "b", "c"]);
  });

  it("não repete a mensagem otimista que o servidor já confirmou e põe as pendentes no fim", () => {
    const server = [row("a", "2026-12-24T09:35:00Z"), row("x", "2026-12-24T09:50:00Z", { sender_id: QUINTA })];
    const pending = [local("x", "2026-12-24T09:40:00Z", "sending"), local("y", "2026-12-24T09:41:00Z"), local("z", "2026-12-24T09:42:00Z")];
    const out = mergeMessages(server, pending);
    expect(out.map((m) => m.id)).toEqual(["a", "x", "y", "z"]);
    expect(out[1].local).toBeUndefined();
    expect(out[2].local?.state).toBe("queued");
  });

  it("o mesmo id vindo duas vezes do servidor (Realtime e recuperação) fica uma vez", () => {
    let map = upsertRows({}, [row("a", "2026-12-24T09:35:00Z")]);
    map = upsertRows(map, [row("a", "2026-12-24T09:35:00Z"), row("b", "2026-12-24T09:36:00Z")]);
    expect(mergeMessages(Object.values(map), []).map((m) => m.id)).toEqual(["a", "b"]);
  });

  it("o «visto» não volta atrás com uma cópia antiga", () => {
    let map = upsertRows({}, [row("a", "2026-12-24T09:35:00Z", { read_at: "2026-12-24T09:40:00Z" })]);
    map = upsertRows(map, [row("a", "2026-12-24T09:35:00Z")]);
    expect(map.a.read_at).toBe("2026-12-24T09:40:00Z");
    // A imagem apagada (image_path a null) passa.
    map = upsertRows(map, [row("a", "2026-12-24T09:35:00Z", { kind: "image", image_path: null })]);
    expect(map.a.kind).toBe("image");
  });
});

describe("«Visto» e não lidas", () => {
  const msgs: ChatMessage[] = [
    row("1", "2026-12-24T09:35:00Z", { sender_id: QUINTA, read_at: "2026-12-24T09:36:00Z" }),
    row("2", "2026-12-24T09:36:00Z", { read_at: "2026-12-24T09:37:00Z" }),
    row("3", "2026-12-24T09:41:00Z", { read_at: "2026-12-24T09:42:00Z" }),
    row("4", "2026-12-24T09:45:00Z"),
    local("5", "2026-12-24T09:52:00Z"),
  ];

  it("«Visto» na última lida e «Enviada» na última enviada", () => {
    expect(deliveryMarks(msgs, ANA)).toEqual({ "3": "seen", "4": "sent" });
    expect(deliveryMarks(msgs.slice(0, 3), ANA)).toEqual({ "3": "seen" });
  });

  it("a última da outra parte por ler", () => {
    expect(lastUnreadFromOther(msgs, ANA)).toBeNull();
    expect(lastUnreadFromOther(msgs, QUINTA)).toBe("4");
    // Mensagens de sistema (sender_id null) não contam.
    expect(lastUnreadFromOther([row("s", "2026-12-24T09:00:00Z", { sender_id: null, kind: "system" })], ANA)).toBeNull();
  });

  it("ao voltar, vai buscar desde a última recebida ou desde a minha mais antiga por ver", () => {
    const server = msgs.filter((m) => !m.local) as MessageRow[];
    expect(catchUpSince(server, QUINTA)).toBe("2026-12-24T09:45:00Z");
    expect(catchUpSince(server, ANA)).toBe("2026-12-24T09:45:00Z");
    const unseen = [...server, row("6", "2026-12-24T09:50:00Z", { sender_id: QUINTA })];
    expect(catchUpSince(unseen, ANA)).toBe("2026-12-24T09:45:00Z");
    expect(catchUpSince([row("7", "2026-12-24T09:30:00Z"), row("8", "2026-12-24T09:55:00Z", { sender_id: QUINTA })], ANA)).toBe(
      "2026-12-24T09:30:00Z",
    );
    expect(catchUpSince([], ANA)).toBeNull();
  });
});

describe("separadores de dia", () => {
  it("põe «Ontem» e «Hoje» na hora de Luanda", () => {
    const now = new Date("2026-12-24T12:00:00Z");
    const entries = withDaySeparators(
      [
        row("a", "2026-12-22T22:30:00Z"), // 23:30 em Luanda, dia 22
        row("b", "2026-12-23T23:30:00Z"), // 00:30 de dia 24 em Luanda
        row("c", "2026-12-24T09:00:00Z"),
      ],
      now,
    );
    expect(entries.map((e) => (e.type === "day" ? e.label : e.message.id))).toEqual(["Terça, 22 dez", "a", "Hoje", "b", "c"]);
  });
});

describe("entrega combinada (design 20)", () => {
  const sent = "2026-11-20T10:10:00Z"; // sexta
  it("escreve o dia da semana quando é nos próximos dias", () => {
    expect(agreedText("Entrega combinada para 21/11, 10h–12h", sent)).toBe("Entrega combinada para sábado, 10h–12h");
    expect(agreedText("Levantamento combinado para 23/11, 8h–10h", sent)).toBe("Levantamento combinado para segunda, 8h–10h");
  });
  it("junta a data quando é mais tarde", () => {
    expect(agreedText("Entrega combinada para 28/11, 10h–12h", sent)).toBe("Entrega combinada para sábado, 28 nov, 10h–12h");
  });
  it("passa o fim do ano", () => {
    expect(agreedText("Entrega combinada para 02/01, 8h–10h", "2026-12-30T10:00:00Z")).toBe("Entrega combinada para sábado, 8h–10h");
  });
});
