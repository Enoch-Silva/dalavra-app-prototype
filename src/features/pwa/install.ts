// Quando sugerir instalar a app (23, 24) e ativar avisos (25). Funções puras: o estado é lido
// do browser em prompts-state.ts e decide-se aqui, para se poder testar.

export type Platform = "android" | "ios-safari" | "ios-other" | "other";
export type Prompt = "push" | "install-android" | "install-ios";

/**
 * - `android`: Android (Chrome, Samsung Internet, Edge…). Instala-se com `beforeinstallprompt`.
 * - `ios-safari`: iPhone no Safari. Instala-se com os três passos do 24.
 * - `ios-other`: iPhone noutro browser ou dentro de outra app (WhatsApp, Facebook…).
 * - `other`: computador, iPad e o resto. Os passos do 24 falam da barra do Safari em baixo,
 *   que no iPad está em cima: não se mostram.
 */
export function detectPlatform(userAgent: string): Platform {
  if (/iPhone|iPod/.test(userAgent)) {
    if (/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|FBAN|FBAV|Instagram|Line\/|WhatsApp|DuckDuckGo/.test(userAgent)) return "ios-other";
    return /Version\/[\d.]+.*Safari\//.test(userAgent) ? "ios-safari" : "ios-other";
  }
  if (/Android/.test(userAgent)) return "android";
  return "other";
}

export function isIOS(platform: Platform) {
  return platform === "ios-safari" || platform === "ios-other";
}

/**
 * Visitas: conta-se uma por dia (data de Luanda), não por sessão. No telemóvel um separador
 * do browser fica aberto dias seguidos e cada abertura da app instalada é uma sessão nova,
 * por isso «sessão» mede mal o regresso. «Voltou noutro dia» é o sinal de interesse que se quer.
 */
export type Visits = { count: number; last: string };

export function nextVisits(previous: Visits | null, today: string): Visits {
  if (!previous || !Number.isFinite(previous.count) || previous.count < 1) return { count: 1, last: today };
  if (previous.last === today) return previous;
  return { count: previous.count + 1, last: today };
}

export function parseVisits(raw: string | null): Visits | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<Visits>;
    if (typeof v.count === "number" && typeof v.last === "string") return { count: v.count, last: v.last };
  } catch {
    // valor antigo ou estragado: recomeça
  }
  return null;
}

export type PushSupport = "supported" | "needs-install" | "unsupported";

export type PromptState = {
  platform: Platform;
  /** Já instalada: `display-mode: standalone` ou `navigator.standalone`. */
  standalone: boolean;
  /** O Chrome deu o `beforeinstallprompt` (guardado para o botão «Instalar»). */
  canPromptInstall: boolean;
  /** Dias diferentes em que abriu a app. */
  visits: number;
  /** Já enviou pelo menos um pedido. */
  orderSent: boolean;
  /** Tocou em «Agora não» / «Percebi» no convite de instalar. */
  installDismissed: boolean;
  signedIn: boolean;
  push: {
    support: PushSupport;
    permission: NotificationPermission;
    subscribed: boolean;
    /** Tocou em «Agora não» no 25. */
    dismissed: boolean;
  };
};

/** Convite de instalar: a partir da 2.ª visita ou depois do primeiro pedido, se ainda não estiver instalada. */
export function installPrompt(s: PromptState): "install-android" | "install-ios" | null {
  if (s.standalone || s.installDismissed) return null;
  if (s.visits < 2 && !s.orderSent) return null;
  if (s.platform === "android" && s.canPromptInstall) return "install-android";
  if (s.platform === "ios-safari") return "install-ios";
  return null;
}

/**
 * Convite de avisos: só depois de um pedido enviado, com sessão, e sem resposta anterior.
 * No iPhone só com a app no ecrã principal (antes disso o Safari não tem avisos).
 */
export function pushPrompt(s: PromptState): boolean {
  if (!s.orderSent || !s.signedIn) return false;
  if (s.push.support !== "supported") return false;
  if (isIOS(s.platform) && !s.standalone) return false;
  if (s.push.permission === "denied" || s.push.subscribed || s.push.dismissed) return false;
  return true;
}

/** Um convite de cada vez: avisos primeiro (é o que o 25 mostra depois de enviar), depois instalar. */
export function choosePrompt(s: PromptState): Prompt | null {
  if (pushPrompt(s)) return "push";
  return installPrompt(s);
}

/** Pode valer a pena perguntar ao servidor se já há pedidos (o iPhone instalado tem outro armazenamento). */
export function needsServerOrderCheck(s: PromptState): boolean {
  return !s.orderSent && pushPrompt({ ...s, orderSent: true });
}
