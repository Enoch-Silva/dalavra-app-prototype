import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui";
import { ORDER_SENT_EVENT } from "./events";
import type { PromptState } from "./install";
import { PwaPrompts } from "./PwaPrompts";

const mocks = vi.hoisted(() => ({
  state: null as PromptState | null,
  enablePush: vi.fn(),
  dismissPush: vi.fn(),
  dismissInstall: vi.fn(),
}));

vi.mock("@/features/conta/use-session", () => ({ useSession: () => ({ userId: "u1", loading: false }) }));
vi.mock("./push", () => ({ enablePush: mocks.enablePush }));
vi.mock("./prompts-state", () => ({
  readPromptState: async () => mocks.state,
  recordVisit: () => 1,
  shownThisSession: () => false,
  markShownThisSession: () => {},
  dismissPush: mocks.dismissPush,
  dismissInstall: mocks.dismissInstall,
}));

function baseState(extra: Partial<PromptState> = {}): PromptState {
  return {
    platform: "android",
    standalone: false,
    canPromptInstall: false,
    visits: 1,
    orderSent: true,
    installDismissed: false,
    signedIn: true,
    push: { support: "supported", permission: "default", subscribed: false, dismissed: false },
    ...extra,
  };
}

beforeAll(() => {
  // O jsdom não tem showModal/close no <dialog>.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});

beforeEach(() => {
  mocks.state = baseState();
  mocks.enablePush.mockReset();
  mocks.dismissPush.mockReset();
  mocks.dismissInstall.mockReset();
});

afterEach(() => {
  cleanup();
});

function setup() {
  render(
    <ToastProvider>
      <PwaPrompts />
    </ToastProvider>,
  );
}

async function sendOrder() {
  await act(async () => {
    window.dispatchEvent(new Event(ORDER_SENT_EVENT));
  });
}

describe("PwaPrompts", () => {
  it("depois de enviar um pedido pergunta pelos avisos e só pede permissão ao tocar em «Ativar avisos»", async () => {
    mocks.enablePush.mockResolvedValue("subscribed");
    setup();
    await sendOrder();
    const title = await screen.findByText("Quer ser avisado?", undefined, { timeout: 3000 });
    // O título entra na página um instante antes de o efeito abrir a folha: numa máquina lenta dá para ver a diferença.
    await waitFor(() => expect(title.closest("dialog")?.hasAttribute("open")).toBe(true));
    expect(mocks.enablePush).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Ativar avisos", hidden: true }));
    expect(mocks.enablePush).toHaveBeenCalledTimes(1);
    await screen.findByText("Avisos ativados.");
    await waitFor(() => expect(screen.queryByText("Quer ser avisado?")).toBeNull());
  });

  it("«Agora não» lembra a escolha", async () => {
    setup();
    await sendOrder();
    const title = await screen.findByText("Quer ser avisado?", undefined, { timeout: 3000 });
    const sheet = within(title.closest("dialog") as HTMLElement);
    await userEvent.click(sheet.getByRole("button", { name: "Agora não", hidden: true }));
    expect(mocks.dismissPush).toHaveBeenCalledTimes(1);
    expect(mocks.enablePush).not.toHaveBeenCalled();
  });

  it("no Safari do iPhone mostra os três passos para instalar", async () => {
    mocks.state = baseState({ platform: "ios-safari", push: { support: "needs-install", permission: "default", subscribed: false, dismissed: false } });
    setup();
    await sendOrder();
    await screen.findByText("Adicionar ao ecrã principal", undefined, { timeout: 3000 });
    expect(screen.getByText("Toque no botão Partilhar")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Percebi", hidden: true }));
    expect(mocks.dismissInstall).toHaveBeenCalledTimes(1);
  });
});
