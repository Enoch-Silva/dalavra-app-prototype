import { expect, test } from "@playwright/test";
import { BUYER, OUTSIDER, PRODUCER, propose, sendOrder, signIn, stockOf } from "./helpers";

// Os percursos da secção 6 do plano, com duas contas abertas ao mesmo tempo.

test("pagar agora: pago, proposta, contraproposta e entregue", async ({ browser }) => {
  const buyer = await signIn(browser, BUYER, "/");
  const ref = await sendOrder(buyer, { product: "Tomate maduro", receive: "Entrega ao domicílio", pay: /^Pagar agora/ });
  await expect(buyer.getByText("Pagar por Multicaixa Express").filter({ visible: true })).toBeVisible();

  const producer = await signIn(browser, PRODUCER, `/painel/pedidos/${ref}`);
  await producer.getByRole("button", { name: "Marcar como pago" }).filter({ visible: true }).first().click();
  await producer.getByRole("dialog").getByRole("button", { name: "Marcar como pago" }).click();
  await propose(producer, "Propor entrega", "10h–12h");

  // O comprador vê tudo em direto, sem recarregar, e sugere outra hora.
  const offer = buyer.getByRole("article", { name: "Proposta de entrega" });
  await offer.getByRole("button", { name: "Sugerir outra" }).click();
  await propose(buyer, "Sugerir outra", "14h–16h");
  await expect(buyer.getByText("Substituída")).toBeVisible();

  await producer.getByRole("button", { name: "Aceitar" }).filter({ visible: true }).first().click();
  await expect(buyer.getByRole("heading", { name: "Entrega combinada" }).filter({ visible: true })).toBeVisible();
  await expect(buyer.getByRole("article", { name: "Proposta de entrega aceite" })).toContainText("Aceite pelo produtor");

  await buyer.getByRole("button", { name: "Recebi os produtos" }).filter({ visible: true }).click();
  await buyer.getByRole("dialog").getByRole("button", { name: "Recebi os produtos" }).click();
  await expect(buyer.getByRole("region", { name: "Estado do pedido" }).filter({ visible: true })).toContainText("Entregue");
});

test("pagar ao receber: combinado, forma de pagamento e entregue", async ({ browser }) => {
  const buyer = await signIn(browser, BUYER, "/");
  const ref = await sendOrder(buyer, { product: "Brócolos", receive: "Levantar na quinta", pay: /^Pagar no levantamento/ });
  await expect(buyer.getByText(/O produtor propõe o dia no chat/).filter({ visible: true })).toBeVisible();

  const producer = await signIn(browser, PRODUCER, `/painel/pedidos/${ref}`);
  await propose(producer, "Propor levantamento", "8h–10h");
  await buyer.getByRole("button", { name: "Aceitar" }).click();
  await buyer.getByRole("button", { name: "Dinheiro" }).filter({ visible: true }).click();

  await expect(producer.getByText("O cliente paga em dinheiro").filter({ visible: true })).toBeVisible();
  // Só a partir do dia combinado.
  await expect(producer.getByRole("button", { name: "O cliente não apareceu" })).toHaveCount(0);
  const complete = producer.getByRole("button", { name: "Recebi o pagamento e entreguei" }).filter({ visible: true });
  await expect(complete).toBeDisabled();
  await producer.getByLabel("Confirmei os produtos com o cliente").filter({ visible: true }).check();
  await producer.getByLabel(/^Recebi os/).filter({ visible: true }).check();
  await complete.click();

  await expect(producer.getByText("Entregue", { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await expect(buyer.getByRole("region", { name: "Estado do pedido" }).filter({ visible: true })).toContainText("Entregue");
});

test("cancelar repõe o stock", async ({ browser }, info) => {
  // Um produto por projeto: os dois tamanhos correm ao mesmo tempo contra os mesmos dados.
  const product = info.project.name.startsWith("mobile") ? "Pimento" : "Cenoura fresca";
  const buyer = await signIn(browser, BUYER, "/");
  const before = await stockOf(buyer, product);
  const ref = await sendOrder(buyer, { product, receive: "Levantar na quinta", pay: /^Pagar no levantamento/ });
  expect(await stockOf(buyer, product)).toBe(before - 1);

  await buyer.goto(`/pedidos/${ref}`);
  await buyer.getByRole("button", { name: "Mais opções do pedido" }).filter({ visible: true }).click();
  await buyer.getByRole("menuitem", { name: "Cancelar pedido" }).click();
  await buyer.getByRole("dialog").getByRole("button", { name: "Cancelar pedido" }).click();
  await expect(buyer.getByRole("region", { name: "Estado do pedido" }).filter({ visible: true })).toContainText("Cancelado");
  expect(await stockOf(buyer, product)).toBe(before);
});

test("houve um problema: fica registado e mostra o contacto", async ({ browser }) => {
  // TD-1040 já vem pago e combinado nos dados de demonstração.
  const buyer = await signIn(browser, BUYER, "/pedidos/TD-1040");
  await buyer.getByRole("button", { name: /Houve um problema/ }).filter({ visible: true }).click();
  const sheet = buyer.getByRole("dialog");
  await sheet.getByRole("button", { name: "Enviar" }).click();
  await expect(sheet.getByText("Escreva o que aconteceu.")).toBeVisible();
  await sheet.getByLabel("O que aconteceu?").fill("Faltou um cacho de bananas.");
  await sheet.getByRole("button", { name: "Enviar" }).click();
  await expect(sheet.getByRole("link", { name: "Falar no WhatsApp" })).toHaveAttribute("href", /wa\.me\/244900000104/);
});

test("uma terceira conta não abre o pedido", async ({ browser }) => {
  const outsider = await signIn(browser, OUTSIDER, "/pedidos");
  await outsider.goto("/pedidos/TD-1042");
  await expect(outsider.getByText("Ana Domingos")).toHaveCount(0);
  await expect(outsider.getByRole("log")).toHaveCount(0);
});
