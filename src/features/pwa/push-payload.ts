// Conteúdo dos avisos: montado no servidor (/api/push/dispatch) e lido no service worker.
// Puro, sem dependências do browser nem do Node.

export type PushPayload = {
  title: string;
  body: string;
  /** Caminho interno a abrir ao tocar no aviso, ex.: /pedidos/TD-1042. */
  url: string;
  /** Agrupa os avisos do mesmo pedido: um aviso novo substitui o anterior. */
  tag: string;
};

export const DEFAULT_TAG = "dalavra";
export const NOTIFICATION_ICON = "/icons/icon-192.png";
export const NOTIFICATION_BADGE = "/icons/badge-96.png";

/** Só caminhos internos («/…», nunca «//…» nem URLs de fora). */
export function safePath(url: unknown): string {
  if (typeof url !== "string") return "/";
  const trimmed = url.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) return "/";
  return trimmed;
}

/**
 * Referência do pedido a partir do `url` da notificação:
 * `/pedidos/TD-1042` → `TD-1042`, `/painel/pedidos/TD-1042?x=1` → `TD-1042`.
 */
export function tagFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const path = url.split(/[?#]/, 1)[0];
  const match = /\/pedidos\/([^/]+)\/?$/.exec(path);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

/** Aviso a enviar para uma linha de `notifications`. */
export function buildPushPayload(n: { title: string; body: string; url: string }): PushPayload {
  const url = safePath(n.url);
  return { title: n.title, body: n.body, url, tag: tagFromUrl(url) ?? DEFAULT_TAG };
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

/** Lê os dados de um evento `push` sem confiar neles. */
export function parsePushPayload(raw: unknown): PushPayload {
  const data = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const url = safePath(data.url);
  const tag = text(data.tag, 64) || tagFromUrl(url) || DEFAULT_TAG;
  return {
    title: text(data.title, 120) || "daLavra",
    body: text(data.body, 300),
    url,
    tag,
  };
}
