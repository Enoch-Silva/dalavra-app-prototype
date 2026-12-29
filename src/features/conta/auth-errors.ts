// Erros do Supabase Auth em português. O Auth manda um `code` estável; as versões
// antigas só mandam a mensagem em inglês, por isso também se reconhece pelo texto.

type AuthLikeError = { code?: string | null; message?: string | null; status?: number | null; name?: string | null } | null | undefined;

export type AuthErrorKind =
  | "invalid_credentials"
  | "email_not_confirmed"
  | "email_exists"
  | "weak_password"
  | "same_password"
  | "invalid_email"
  | "rate_limit"
  | "link_expired"
  | "session_missing"
  | "signup_disabled"
  | "network"
  | "unknown";

const MESSAGES: Record<AuthErrorKind, string> = {
  invalid_credentials: "E-mail ou palavra-passe errados.",
  email_not_confirmed: "Ainda não confirmou o e-mail. Abra o link que lhe enviámos.",
  email_exists: "Este e-mail já tem conta. Entre ou recupere a palavra-passe.",
  weak_password: "Palavra-passe fraca. Use pelo menos 8 caracteres, com letras e números.",
  same_password: "A nova palavra-passe tem de ser diferente da anterior.",
  invalid_email: "Indique um e-mail válido.",
  rate_limit: "Demasiadas tentativas. Espere alguns minutos e tente outra vez.",
  link_expired: "O link expirou ou já foi usado. Peça outro.",
  session_missing: "A sessão terminou. Entre outra vez.",
  signup_disabled: "Não é possível criar contas neste momento.",
  network: "Sem ligação. Verifique a rede e tente outra vez.",
  unknown: "Não foi possível concluir. Verifique a ligação e tente outra vez.",
};

const BY_CODE: Record<string, AuthErrorKind> = {
  invalid_credentials: "invalid_credentials",
  email_not_confirmed: "email_not_confirmed",
  user_already_exists: "email_exists",
  email_exists: "email_exists",
  identity_already_exists: "email_exists",
  weak_password: "weak_password",
  same_password: "same_password",
  email_address_invalid: "invalid_email",
  over_email_send_rate_limit: "rate_limit",
  over_request_rate_limit: "rate_limit",
  otp_expired: "link_expired",
  flow_state_expired: "link_expired",
  flow_state_not_found: "link_expired",
  bad_code_verifier: "link_expired",
  session_not_found: "session_missing",
  session_expired: "session_missing",
  refresh_token_not_found: "session_missing",
  signup_disabled: "signup_disabled",
  email_provider_disabled: "signup_disabled",
};

const BY_TEXT: [RegExp, AuthErrorKind][] = [
  [/invalid login credentials/i, "invalid_credentials"],
  [/email not confirmed/i, "email_not_confirmed"],
  [/already (been )?registered|already exists/i, "email_exists"],
  [/password should|weak password|password is known/i, "weak_password"],
  [/should be different from the old/i, "same_password"],
  [/rate limit|too many requests/i, "rate_limit"],
  [/expired|invalid.*(otp|token|link)/i, "link_expired"],
  [/auth session missing/i, "session_missing"],
  [/failed to fetch|network|load failed/i, "network"],
];

export function authErrorKind(error: AuthLikeError): AuthErrorKind {
  if (!error) return "unknown";
  const byCode = error.code ? BY_CODE[error.code] : undefined;
  if (byCode) return byCode;
  if (error.status === 429) return "rate_limit";
  const text = error.message ?? "";
  for (const [re, kind] of BY_TEXT) if (re.test(text)) return kind;
  if (error.name === "AuthRetryableFetchError" || error.status === 0) return "network";
  return "unknown";
}

/** Mensagem para mostrar ao utilizador. */
export function authErrorMessage(error: AuthLikeError): string {
  return MESSAGES[authErrorKind(error)];
}

/**
 * Com a confirmação por e-mail ligada, o Supabase não diz que o e-mail já existe
 * (para não revelar contas): devolve um utilizador sem identidades.
 */
export function isExistingUserSignup(user: { identities?: unknown[] | null } | null | undefined): boolean {
  return !!user && Array.isArray(user.identities) && user.identities.length === 0;
}
