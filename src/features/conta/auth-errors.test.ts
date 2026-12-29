import { describe, expect, it } from "vitest";
import { authErrorKind, authErrorMessage, isExistingUserSignup } from "./auth-errors";

describe("authErrorMessage", () => {
  it("credenciais erradas", () => {
    expect(authErrorMessage({ code: "invalid_credentials", message: "Invalid login credentials" })).toBe(
      "E-mail ou palavra-passe errados.",
    );
    expect(authErrorKind({ message: "Invalid login credentials", status: 400 })).toBe("invalid_credentials");
  });

  it("e-mail por confirmar", () => {
    expect(authErrorKind({ code: "email_not_confirmed" })).toBe("email_not_confirmed");
    expect(authErrorKind({ message: "Email not confirmed" })).toBe("email_not_confirmed");
    expect(authErrorMessage({ code: "email_not_confirmed" })).toMatch(/confirmou o e-mail/);
  });

  it("e-mail já registado", () => {
    expect(authErrorKind({ code: "user_already_exists" })).toBe("email_exists");
    expect(authErrorKind({ code: "email_exists" })).toBe("email_exists");
    expect(authErrorKind({ message: "User already registered" })).toBe("email_exists");
    expect(authErrorMessage({ code: "email_exists" })).toMatch(/já tem conta/);
  });

  it("palavra-passe fraca", () => {
    expect(authErrorKind({ code: "weak_password" })).toBe("weak_password");
    expect(authErrorKind({ message: "Password should be at least 8 characters." })).toBe("weak_password");
    expect(authErrorMessage({ code: "weak_password" })).toMatch(/8 caracteres/);
  });

  it("limites, links e rede", () => {
    expect(authErrorKind({ code: "over_email_send_rate_limit" })).toBe("rate_limit");
    expect(authErrorKind({ status: 429, message: "x" })).toBe("rate_limit");
    expect(authErrorKind({ code: "otp_expired" })).toBe("link_expired");
    expect(authErrorKind({ name: "AuthRetryableFetchError", message: "Failed to fetch", status: 0 })).toBe("network");
  });

  it("o resto tem uma mensagem genérica em português", () => {
    expect(authErrorKind({ message: "Something odd" })).toBe("unknown");
    expect(authErrorMessage(null)).toMatch(/Não foi possível/);
  });
});

describe("isExistingUserSignup", () => {
  it("utilizador sem identidades = e-mail já registado", () => {
    expect(isExistingUserSignup({ identities: [] })).toBe(true);
    expect(isExistingUserSignup({ identities: [{}] })).toBe(false);
    expect(isExistingUserSignup(null)).toBe(false);
    expect(isExistingUserSignup({})).toBe(false);
  });
});
