import { expect, type Browser, type Page } from "@playwright/test";

/** Contas de scripts/demo-data.mjs (as mesmas de `npm run seed:demo`). */
export const BUYER = "ana.domingos@dalavra.test";
export const PRODUCER = "quinta.nova@dalavra.test";
export const OUTSIDER = "horta.manuel@dalavra.test";
const PASSWORD = "daLavra-demo-2026";

export async function signIn(browser: Browser, email: string, next: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  // Os convites (avisos, instalar) aparecem uns segundos depois do primeiro pedido e tapam os botões.
  const dismiss = page.getByRole("dialog").getByRole("button", { name: /^(Agora não|Percebi)$/ });
  await page.addLocatorHandler(dismiss, () => dismiss.click());
  await page.goto(`/entrar?next=${encodeURIComponent(next)}`);
  // Antes da hidratação, o React ainda não ouve o formulário.
  await expect(async () => {
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Palavra-passe", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await page.waitForURL((url) => url.pathname === next, { timeout: 5_000 });
  }).toPass({ timeout: 30_000 });
  return page;
}

type Order = { product: string; receive: "Levantar na quinta" | "Entrega ao domicílio"; pay: RegExp };

/** Compra uma unidade pela cesta e devolve a referência do pedido (TD-…). */
export async function sendOrder(page: Page, { product, receive, pay }: Order): Promise<string> {
  await page.goto(`/?q=${encodeURIComponent(product)}`);
  await page.getByRole("button", { name: `Adicionar ${product} à cesta` }).click();
  await page.getByRole("button", { name: "Ver cesta" }).click();
  await page.getByRole("radio", { name: receive }).check();
  await page.getByRole("radio", { name: pay }).check();
  await page.getByRole("button", { name: "Enviar 1 pedido" }).click();
  // Telemóvel: «Pedidos enviados». Web: a lista, com a faixa verde e o pedido novo em primeiro.
  await page.waitForURL(/\/pedidos/);
  const link = page.locator('a[href^="/pedidos/TD-"]:visible').first();
  await expect(page.getByText(/pedidos? enviados?/i).filter({ visible: true }).first()).toBeVisible();
  const ref = (await link.getAttribute("href"))!.split("/").pop()!;
  await page.goto(`/pedidos/${ref}`);
  return ref;
}

export async function stockOf(page: Page, product: string): Promise<number> {
  await page.goto(`/?q=${encodeURIComponent(product)}`);
  await page.getByRole("link", { name: product }).first().click();
  const text = await page.getByText(/^\d+ .*(disponíve(l|is))$/).filter({ visible: true }).first().innerText();
  return parseInt(text, 10);
}

/** «Propor entrega» / «Propor levantamento»: folha no telemóvel, cartão no web. */
export async function propose(page: Page, button: string, window: string) {
  const submit = page.getByRole("button", { name: "Enviar proposta" });
  // Espera por um dos dois: o cartão só aparece quando o estado do pedido muda.
  await expect(submit.or(page.getByRole("button", { name: button })).filter({ visible: true }).first()).toBeVisible();
  if (!(await submit.isVisible())) await page.getByRole("button", { name: button }).filter({ visible: true }).first().click();
  await expect(submit).toBeDisabled();
  // Um dia que não é hoje, para nenhum horário estar fechado.
  await page.getByRole("group", { name: "Dia" }).getByRole("button").nth(1).click();
  await page.getByRole("group", { name: "Hora" }).getByRole("button", { name: window }).click();
  await submit.click();
  await expect(submit).toBeHidden();
}
