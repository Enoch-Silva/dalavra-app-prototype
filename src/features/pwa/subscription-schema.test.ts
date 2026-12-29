import { describe, expect, it } from "vitest";
import { isPushServiceUrl, subscribeBody, unsubscribeBody } from "./subscription-schema";

const keys = { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" };

describe("subscrição de avisos", () => {
  it("aceita os serviços dos browsers", () => {
    expect(isPushServiceUrl("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isPushServiceUrl("https://updates.push.services.mozilla.com/wpush/v2/abc")).toBe(true);
    expect(isPushServiceUrl("https://web.push.apple.com/QOx")).toBe(true);
    expect(isPushServiceUrl("https://wns2-db5p.notify.windows.com/w/?token=x")).toBe(true);
  });

  it("recusa outros endereços", () => {
    expect(isPushServiceUrl("http://fcm.googleapis.com/fcm/send/abc")).toBe(false);
    expect(isPushServiceUrl("https://exemplo.com/fcm.googleapis.com")).toBe(false);
    expect(isPushServiceUrl("https://googleapis.com.exemplo.com/x")).toBe(false);
    expect(isPushServiceUrl("https://169.254.169.254/latest")).toBe(false);
    expect(isPushServiceUrl("lixo")).toBe(false);
  });

  it("valida o corpo", () => {
    expect(subscribeBody.safeParse({ endpoint: "https://fcm.googleapis.com/fcm/send/abc", expirationTime: null, keys }).success).toBe(true);
    expect(subscribeBody.safeParse({ endpoint: "https://fcm.googleapis.com/fcm/send/abc" }).success).toBe(false);
    expect(subscribeBody.safeParse({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "", auth: "a" } }).success).toBe(false);
    expect(unsubscribeBody.safeParse({ endpoint: "https://web.push.apple.com/x" }).success).toBe(true);
    expect(unsubscribeBody.safeParse({}).success).toBe(false);
  });
});
