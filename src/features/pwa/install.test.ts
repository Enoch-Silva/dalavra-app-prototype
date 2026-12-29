import { describe, expect, it } from "vitest";
import { choosePrompt, detectPlatform, installPrompt, needsServerOrderCheck, nextVisits, parseVisits, pushPrompt, type PromptState } from "./install";

const UA = {
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1",
  iphoneStandalone: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  android:
    "Mozilla/5.0 (Linux; Android 14; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
  desktop: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  ipad: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
};

function state(extra: Partial<PromptState> = {}, push: Partial<PromptState["push"]> = {}): PromptState {
  return {
    platform: "android",
    standalone: false,
    canPromptInstall: true,
    visits: 1,
    orderSent: false,
    installDismissed: false,
    signedIn: true,
    ...extra,
    push: { support: "supported", permission: "default", subscribed: false, dismissed: false, ...push },
  };
}

describe("detectPlatform", () => {
  it("distingue Android, Safari do iPhone e o resto", () => {
    expect(detectPlatform(UA.android)).toBe("android");
    expect(detectPlatform(UA.iphoneSafari)).toBe("ios-safari");
    expect(detectPlatform(UA.iphoneChrome)).toBe("ios-other");
    expect(detectPlatform(UA.iphoneStandalone)).toBe("ios-other");
    expect(detectPlatform(UA.desktop)).toBe("other");
    expect(detectPlatform(UA.ipad)).toBe("other");
  });
});

describe("visitas", () => {
  it("conta uma por dia", () => {
    const a = nextVisits(null, "2026-12-24");
    expect(a).toEqual({ count: 1, last: "2026-12-24" });
    expect(nextVisits(a, "2026-12-24")).toEqual({ count: 1, last: "2026-12-24" });
    expect(nextVisits(a, "2026-12-25")).toEqual({ count: 2, last: "2026-12-25" });
  });

  it("recomeça com valores estragados", () => {
    expect(parseVisits("{x")).toBeNull();
    expect(parseVisits(JSON.stringify({ count: 3, last: "2026-12-01" }))).toEqual({ count: 3, last: "2026-12-01" });
    expect(nextVisits({ count: Number.NaN, last: "" }, "2026-12-24")).toEqual({ count: 1, last: "2026-12-24" });
  });
});

describe("convite de instalar", () => {
  it("não aparece na 1.ª visita sem pedidos", () => {
    expect(installPrompt(state({ visits: 1 }))).toBeNull();
  });

  it("aparece na 2.ª visita", () => {
    expect(installPrompt(state({ visits: 2 }))).toBe("install-android");
    expect(installPrompt(state({ visits: 2, platform: "ios-safari", canPromptInstall: false }))).toBe("install-ios");
  });

  it("aparece depois do primeiro pedido, mesmo na 1.ª visita", () => {
    expect(installPrompt(state({ visits: 1, orderSent: true }))).toBe("install-android");
  });

  it("não aparece se já estiver instalada", () => {
    expect(installPrompt(state({ visits: 5, standalone: true }))).toBeNull();
    expect(installPrompt(state({ visits: 5, platform: "ios-other", standalone: true }))).toBeNull();
  });

  it("não aparece depois de dispensado", () => {
    expect(installPrompt(state({ visits: 5, installDismissed: true }))).toBeNull();
  });

  it("no Android precisa do beforeinstallprompt; noutros browsers não aparece", () => {
    expect(installPrompt(state({ visits: 5, canPromptInstall: false }))).toBeNull();
    expect(installPrompt(state({ visits: 5, platform: "ios-other" }))).toBeNull();
    expect(installPrompt(state({ visits: 5, platform: "other" }))).toBeNull();
  });
});

describe("convite de avisos", () => {
  it("só depois de um pedido enviado e com sessão", () => {
    expect(pushPrompt(state())).toBe(false);
    expect(pushPrompt(state({ orderSent: true }))).toBe(true);
    expect(pushPrompt(state({ orderSent: true, signedIn: false }))).toBe(false);
  });

  it("no iPhone só com a app no ecrã principal", () => {
    expect(pushPrompt(state({ orderSent: true, platform: "ios-safari" }, { support: "needs-install" }))).toBe(false);
    expect(pushPrompt(state({ orderSent: true, platform: "ios-safari" }))).toBe(false);
    expect(pushPrompt(state({ orderSent: true, platform: "ios-other", standalone: true }))).toBe(true);
  });

  it("não volta a perguntar", () => {
    expect(pushPrompt(state({ orderSent: true }, { permission: "denied" }))).toBe(false);
    expect(pushPrompt(state({ orderSent: true }, { subscribed: true }))).toBe(false);
    expect(pushPrompt(state({ orderSent: true }, { dismissed: true }))).toBe(false);
    expect(pushPrompt(state({ orderSent: true }, { support: "unsupported" }))).toBe(false);
  });
});

describe("choosePrompt", () => {
  it("depois do primeiro pedido no Android: avisos primeiro", () => {
    expect(choosePrompt(state({ orderSent: true }))).toBe("push");
  });

  it("no Safari do iPhone, depois do pedido: instalar (os avisos precisam da app instalada)", () => {
    expect(choosePrompt(state({ orderSent: true, platform: "ios-safari", canPromptInstall: false }, { support: "needs-install" }))).toBe("install-ios");
  });

  it("avisos já respondidos: instalar", () => {
    expect(choosePrompt(state({ orderSent: true }, { dismissed: true }))).toBe("install-android");
  });

  it("nada a sugerir", () => {
    expect(choosePrompt(state({ visits: 1 }))).toBeNull();
  });

  it("pergunta ao servidor só quando o pedido é o que falta", () => {
    expect(needsServerOrderCheck(state({ platform: "ios-other", standalone: true }))).toBe(true);
    expect(needsServerOrderCheck(state({ orderSent: true }))).toBe(false);
    expect(needsServerOrderCheck(state({ signedIn: false }))).toBe(false);
    expect(needsServerOrderCheck(state({}, { dismissed: true }))).toBe(false);
  });
});
