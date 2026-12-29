import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";
import { LoginForm } from "./LoginForm";
import { SignupForm } from "./SignupForm";

const router = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() };
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const auth = { signInWithPassword: vi.fn(), signUp: vi.fn(), resend: vi.fn() };
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ auth }) }));

beforeAll(() => {
  process.env.NEXT_PUBLIC_SITE_URL = "https://dalavra.ao";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://exemplo.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_teste";
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "vapid";
});

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
});
afterEach(cleanup);

function wrap(ui: ReactNode) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

describe("LoginForm", () => {
  it("volta ao next interno depois de entrar", async () => {
    window.history.replaceState(null, "", "/entrar?next=%2Fcesta");
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: null });
    wrap(<LoginForm />);
    await userEvent.type(screen.getByLabelText("E-mail"), "ana@exemplo.ao");
    await userEvent.type(screen.getByLabelText("Palavra-passe"), "segredo123");
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: "ana@exemplo.ao", password: "segredo123" });
    expect(router.replace).toHaveBeenCalledWith("/cesta");
    expect(router.refresh).toHaveBeenCalled();
  });

  it("ignora next para fora do site", async () => {
    window.history.replaceState(null, "", "/entrar?next=https%3A%2F%2Fmau.example");
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: null });
    wrap(<LoginForm />);
    await userEvent.type(screen.getByLabelText("E-mail"), "ana@exemplo.ao");
    await userEvent.type(screen.getByLabelText("Palavra-passe"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(router.replace).toHaveBeenCalledWith("/");
  });

  it("mostra o erro do Supabase em português e oferece reenviar a confirmação", async () => {
    window.history.replaceState(null, "", "/entrar");
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: { code: "email_not_confirmed", message: "Email not confirmed", status: 400 } });
    wrap(<LoginForm />);
    await userEvent.type(screen.getByLabelText("E-mail"), "ana@exemplo.ao");
    await userEvent.type(screen.getByLabelText("Palavra-passe"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(screen.getByRole("alert").textContent).toMatch(/Ainda não confirmou o e-mail/);
    expect(router.replace).not.toHaveBeenCalled();
    auth.resend.mockResolvedValue({ error: null });
    await userEvent.click(screen.getByRole("button", { name: "Enviar o e-mail outra vez" }));
    expect(auth.resend).toHaveBeenCalledWith({
      type: "signup",
      email: "ana@exemplo.ao",
      options: { emailRedirectTo: "https://dalavra.ao/auth/confirm?next=%2F" },
    });
  });

  it("valida antes de chamar o Supabase", async () => {
    wrap(<LoginForm />);
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByText("Indique o e-mail.")).toBeTruthy();
    expect(screen.getByText("Indique a palavra-passe.")).toBeTruthy();
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });
});

describe("SignupForm", () => {
  async function fill() {
    await userEvent.type(screen.getByLabelText("Nome completo"), "Ana Domingos");
    await userEvent.type(screen.getByLabelText("Telemóvel (WhatsApp)"), "923 456 789");
    await userEvent.type(screen.getByLabelText("E-mail"), "ana@exemplo.ao");
    await userEvent.type(screen.getByLabelText("Palavra-passe"), "segredo123");
  }

  it("guarda nome, telefone normalizado e termos em options.data e vai para «Confirme o seu e-mail»", async () => {
    window.history.replaceState(null, "", "/criar-conta?next=%2Fcesta");
    auth.signUp.mockResolvedValue({ data: { user: { identities: [{}] }, session: null }, error: null });
    wrap(<SignupForm />);
    await fill();
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));
    expect(auth.signUp).toHaveBeenCalledWith({
      email: "ana@exemplo.ao",
      password: "segredo123",
      options: {
        emailRedirectTo: "https://dalavra.ao/auth/confirm?next=%2Fcesta",
        data: { full_name: "Ana Domingos", phone: "+244923456789", terms: true },
      },
    });
    expect(router.push).toHaveBeenCalledWith("/confirmar-email?next=%2Fcesta");
    expect(sessionStorage.getItem("dalavra:email-por-confirmar")).toBe("ana@exemplo.ao");
  });

  it("exige os termos", async () => {
    wrap(<SignupForm />);
    await fill();
    await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));
    expect(await screen.findByText("Aceite os termos para continuar.")).toBeTruthy();
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it("e-mail já registado (utilizador sem identidades)", async () => {
    window.history.replaceState(null, "", "/criar-conta");
    auth.signUp.mockResolvedValue({ data: { user: { identities: [] }, session: null }, error: null });
    wrap(<SignupForm />);
    await fill();
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));
    expect(screen.getByRole("alert").textContent).toMatch(/já tem conta/);
    expect(router.push).not.toHaveBeenCalled();
  });

  it("palavra-passe fraca vinda do Supabase", async () => {
    window.history.replaceState(null, "", "/criar-conta");
    auth.signUp.mockResolvedValue({ data: { user: null, session: null }, error: { code: "weak_password", message: "weak", status: 422 } });
    wrap(<SignupForm />);
    await fill();
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));
    expect(screen.getByRole("alert").textContent).toMatch(/Palavra-passe fraca/);
  });
});
