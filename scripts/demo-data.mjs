// Dados estáticos de demonstração, partilhados por:
//   scripts/seed-demo.mjs   (envia-os para um projeto Supabase de desenvolvimento)
//   scripts/demo-server.mjs (serve-os sem projeto Supabase, com `npm run dev:demo`)
// Nomes, preços e telefones são os exemplos do design. Não usar em produção.

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PASSWORD = "daLavra-demo-2026";

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** Fotos do design e, depois, as da demonstração (origem e licença em scripts/demo-fotos/CREDITOS.md). */
const PHOTO_DIRS = [path.join(HERE, "..", "design", "fotos"), path.join(HERE, "demo-fotos")];

/** Lê uma foto pelo nome do ficheiro, na primeira pasta que a tiver. */
export async function readPhoto(file) {
  for (const dir of PHOTO_DIRS) {
    try {
      return await readFile(path.join(dir, path.basename(file)));
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
  }
  throw new Error(`Falta a foto ${file}`);
}

// ─── Dados (nomes e municípios do design e de supabase/seed.sql) ───────────

export const LUANDA = { viana: 101, cacuaco: 102, belas: 103, kilamba: 105 };
export const CATETE = 201; // Icolo e Bengo
const CAT = { legumes: 1, frutas: 2, verduras: 3, ovos: 4, frutosVermelhos: 5, graos: 6 };

export const PRODUCERS = [
  {
    email: "quinta.nova@dalavra.test",
    full_name: "Esperança Mateus",
    phone: "+244900000101",
    producer: {
      name: "Quinta Nova Esperança",
      description: "Hortícolas de Viana, colhidos durante a semana e sem pressa.",
      municipality_id: LUANDA.viana,
      neighborhood: "Kikuxi",
      pickup_enabled: true,
      pickup_address: "Kikuxi, junto à escola primária",
      pickup_hours: "Seg–Sáb, 7h–15h",
      delivery_enabled: true,
      delivery_fee: 1000,
    },
    zones: [LUANDA.viana, LUANDA.belas, LUANDA.cacuaco],
    products: [
      {
        name: "Tomate maduro",
        category_id: CAT.legumes,
        price: 1500,
        unit: "kg",
        stock: 40,
        delivery_available: true,
        description: "Tomate colhido esta semana em Viana, maduro e firme. Bom para molhos, guisados e saladas.",
        photos: ["tomate.jpg", "tomate-hero.jpg"],
      },
      {
        name: "Cenoura fresca",
        category_id: CAT.legumes,
        price: 1200,
        unit: "kg",
        stock: 25,
        delivery_available: true,
        photos: ["cenoura.jpg"],
      },
      { name: "Pimento", category_id: CAT.legumes, price: 2000, unit: "kg", stock: 12, delivery_available: true, photos: ["pimento.jpg"] },
      {
        name: "Brócolos",
        category_id: CAT.verduras,
        price: 1800,
        unit: "un",
        stock: 8,
        delivery_available: false,
        photos: ["brocolos.jpg"],
      },
      {
        name: "Tomate (caixa)",
        category_id: CAT.legumes,
        price: 9000,
        unit: "caixa",
        stock: 6,
        delivery_available: true,
        photos: ["tomate-caixa.jpg"],
      },
      {
        name: "Morango",
        category_id: CAT.frutosVermelhos,
        price: 2500,
        unit: "caixa",
        stock: 0,
        delivery_available: false,
        is_active: false,
        photos: ["morango.jpg"],
      },
    ],
  },
  {
    email: "horta.manuel@dalavra.test",
    full_name: "Manuel Sebastião",
    phone: "+244900000102",
    producer: {
      name: "Horta do Sr. Manuel",
      description: "Verduras de folha regadas com água do poço, em Cacuaco.",
      municipality_id: LUANDA.cacuaco,
      neighborhood: "Kikolo",
      pickup_enabled: true,
      pickup_address: "Kikolo, junto ao mercado",
      pickup_hours: "Seg–Sex, 8h–16h",
      delivery_enabled: false,
      delivery_fee: 0,
    },
    zones: [],
    products: [
      {
        name: "Alface crespa",
        category_id: CAT.verduras,
        price: 300,
        unit: "un",
        stock: 30,
        delivery_available: false,
        photos: ["alface.jpg"],
      },
      {
        name: "Couve",
        category_id: CAT.verduras,
        price: 400,
        unit: "molho",
        stock: 20,
        delivery_available: false,
        photos: ["verduras-couve.jpg"],
      },
      {
        name: "Quiabo",
        category_id: CAT.legumes,
        price: 1000,
        unit: "kg",
        stock: 18,
        delivery_available: false,
        description: "Quiabo tenro, apanhado de manhã. Bom para calulu e muamba.",
        photos: ["quiabo.jpg"],
      },
      {
        name: "Espinafre",
        category_id: CAT.verduras,
        price: 350,
        unit: "molho",
        stock: 24,
        delivery_available: false,
        description: "Folhas novas, lavadas e atadas em molhos.",
        photos: ["espinafre.jpg"],
      },
      {
        name: "Pepino",
        category_id: CAT.legumes,
        price: 800,
        unit: "kg",
        stock: 22,
        delivery_available: false,
        description: "Pepino firme e fresco, para saladas.",
        photos: ["pepino.jpg"],
      },
      {
        name: "Gindungo",
        category_id: CAT.legumes,
        price: 500,
        unit: "molho",
        stock: 35,
        delivery_available: false,
        description: "Gindungo vermelho e bem picante.",
        photos: ["gindungo.jpg"],
      },
    ],
  },
  {
    email: "granja.sol@dalavra.test",
    full_name: "Teresa Gomes",
    phone: "+244900000103",
    producer: {
      name: "Granja Sol Nascente",
      description: "Ovos de galinhas criadas ao ar livre, em Catete.",
      municipality_id: CATETE,
      neighborhood: null,
      pickup_enabled: true,
      pickup_address: "Estrada de Catete, km 12",
      pickup_hours: "Todos os dias, 7h–12h",
      delivery_enabled: true,
      delivery_fee: 1500,
    },
    zones: [CATETE, LUANDA.viana],
    products: [
      {
        name: "Ovos de quintal",
        category_id: CAT.ovos,
        price: 2800,
        unit: "dz",
        stock: 15,
        delivery_available: true,
        photos: ["ovos.jpg"],
      },
      {
        name: "Ovos (cartão de 30)",
        category_id: CAT.ovos,
        price: 6500,
        unit: "un",
        stock: 12,
        delivery_available: true,
        description: "Cartão com 30 ovos castanhos de galinhas criadas ao ar livre.",
        photos: ["ovos-cartao.jpg"],
      },
      {
        name: "Milho em grão",
        category_id: CAT.graos,
        price: 9500,
        unit: "saco",
        stock: 10,
        delivery_available: true,
        description: "Saco de 25 kg de milho seco, limpo e escolhido.",
        photos: ["milho-seco.jpg"],
      },
      {
        name: "Ovos de codorniz",
        category_id: CAT.ovos,
        price: 1800,
        unit: "dz",
        stock: 20,
        delivery_available: false,
        description: "Ovos frescos, recolhidos todos os dias.",
        photos: ["ovos-codorniz.jpg"],
      },
    ],
  },
  {
    email: "fazenda.bengo@dalavra.test",
    full_name: "Paulo Cristóvão",
    phone: "+244900000104",
    producer: {
      name: "Fazenda Rio Bengo",
      description: "Bananeiras à beira do rio Bengo.",
      municipality_id: CATETE,
      neighborhood: null,
      pickup_enabled: false,
      pickup_address: null,
      pickup_hours: null,
      delivery_enabled: true,
      delivery_fee: 2000,
    },
    zones: [CATETE, LUANDA.viana, LUANDA.cacuaco],
    products: [
      {
        name: "Banana madura",
        category_id: CAT.frutas,
        price: 900,
        unit: "kg",
        stock: 60,
        delivery_available: true,
        photos: ["banana.jpg"],
      },
      {
        name: "Manga",
        category_id: CAT.frutas,
        price: 1300,
        unit: "kg",
        stock: 45,
        delivery_available: true,
        description: "Manga madura e doce, colhida à mão.",
        photos: ["manga.jpg"],
      },
      {
        name: "Mandioca",
        category_id: CAT.legumes,
        price: 600,
        unit: "kg",
        stock: 80,
        delivery_available: true,
        description: "Mandioca fresca, arrancada na véspera da entrega.",
        photos: ["mandioca.jpg"],
      },
      {
        name: "Melancia",
        category_id: CAT.frutas,
        price: 2500,
        unit: "un",
        stock: 14,
        delivery_available: true,
        description: "Melancia grande e doce, com cerca de 6 kg.",
        photos: ["melancia.jpg"],
      },
      {
        name: "Mamão",
        category_id: CAT.frutas,
        price: 1100,
        unit: "un",
        stock: 18,
        delivery_available: true,
        description: "Mamão maduro, pronto a comer.",
        photos: ["mamao.jpg"],
      },
      {
        name: "Batata-doce",
        category_id: CAT.legumes,
        price: 700,
        unit: "kg",
        stock: 55,
        delivery_available: true,
        description: "Batata-doce de casca rosada, boa para cozer ou assar.",
        photos: ["batata-doce.jpg"],
      },
      {
        name: "Abacaxi",
        category_id: CAT.frutas,
        price: 1500,
        unit: "un",
        stock: 25,
        delivery_available: true,
        description: "Abacaxi sumarento, colhido no ponto.",
        photos: ["abacaxi.jpg"],
      },
    ],
  },
  {
    email: "roca.boaterra@dalavra.test",
    full_name: "Domingos Paulino",
    phone: "+244900000105",
    producer: {
      name: "Roça Boa Terra",
      description: "Fruta e hortícolas de Belas, cultivadas em família.",
      municipality_id: LUANDA.belas,
      neighborhood: "Barra do Cuanza",
      pickup_enabled: true,
      pickup_address: "Barra do Cuanza, à entrada da vila",
      pickup_hours: "Ter–Dom, 8h–17h",
      delivery_enabled: true,
      delivery_fee: 1500,
    },
    zones: [LUANDA.belas, LUANDA.kilamba, LUANDA.viana],
    products: [
      {
        name: "Abacate",
        category_id: CAT.frutas,
        price: 1600,
        unit: "kg",
        stock: 30,
        delivery_available: true,
        description: "Abacate cremoso. Diga no chat se o quer para hoje ou para daqui a dias.",
        photos: ["abacate.jpg"],
      },
      {
        name: "Cebola roxa",
        category_id: CAT.legumes,
        price: 1400,
        unit: "kg",
        stock: 40,
        delivery_available: true,
        description: "Cebola roxa pequena, de sabor suave.",
        photos: ["cebola.jpg"],
      },
      {
        name: "Maracujá",
        category_id: CAT.frutas,
        price: 1900,
        unit: "kg",
        stock: 16,
        delivery_available: true,
        description: "Maracujá roxo, muito aromático. Bom para sumos.",
        photos: ["maracuja.jpg"],
      },
      {
        name: "Batata rena",
        category_id: CAT.legumes,
        price: 1100,
        unit: "kg",
        stock: 70,
        delivery_available: true,
        description: "Batata lavada, boa para cozer e fritar.",
        photos: ["batata.jpg"],
      },
      {
        name: "Amoras",
        category_id: CAT.frutosVermelhos,
        price: 2200,
        unit: "caixa",
        stock: 9,
        delivery_available: true,
        description: "Caixa de amoras maduras, colhidas no próprio dia.",
        photos: ["amora.jpg"],
      },
      {
        name: "Alho",
        category_id: CAT.legumes,
        price: 3200,
        unit: "kg",
        stock: 11,
        delivery_available: true,
        description: "Alho seco, de cabeça grande.",
        photos: ["alho.jpg"],
      },
    ],
  },
  {
    email: "lavra.rosa@dalavra.test",
    full_name: "Rosa Chilombo",
    phone: "+244900000106",
    producer: {
      name: "Lavra da Dona Rosa",
      description: "Ginguba, feijão e folhas da lavra, sem pressa e sem químicos.",
      municipality_id: LUANDA.kilamba,
      neighborhood: null,
      pickup_enabled: true,
      pickup_address: "Kilamba Kiaxi, junto à praça",
      pickup_hours: "Seg–Sáb, 6h–13h",
      delivery_enabled: true,
      delivery_fee: 800,
    },
    zones: [LUANDA.kilamba, LUANDA.belas],
    products: [
      {
        name: "Ginguba",
        category_id: CAT.graos,
        price: 1700,
        unit: "kg",
        stock: 28,
        delivery_available: true,
        description: "Ginguba com casca, seca ao sol.",
        photos: ["ginguba.jpg"],
      },
      {
        name: "Quizaca",
        category_id: CAT.verduras,
        price: 400,
        unit: "molho",
        stock: 26,
        delivery_available: true,
        description: "Folhas de mandioqueira novas, prontas a pisar.",
        photos: ["quizaca.jpg"],
      },
      {
        name: "Feijão manteiga",
        category_id: CAT.graos,
        price: 2100,
        unit: "kg",
        stock: 33,
        delivery_available: true,
        description: "Feijão da última colheita, escolhido à mão.",
        photos: ["feijao-manteiga.jpg"],
      },
      {
        name: "Milho verde",
        category_id: CAT.legumes,
        price: 300,
        unit: "un",
        stock: 60,
        delivery_available: true,
        description: "Maçarocas tenras, para assar ou cozer.",
        photos: ["milho.jpg"],
      },
      {
        name: "Abóbora",
        category_id: CAT.legumes,
        price: 1800,
        unit: "un",
        stock: 15,
        delivery_available: true,
        description: "Abóbora inteira, com cerca de 4 kg.",
        photos: ["abobora.jpg"],
      },
      {
        name: "Feijão encarnado",
        category_id: CAT.graos,
        price: 1900,
        unit: "kg",
        stock: 27,
        delivery_available: true,
        description: "Feijão encarnado seco, bom para feijoada.",
        photos: ["feijao-encarnado.jpg"],
      },
    ],
  },
];

export const BUYER = {
  email: "ana.domingos@dalavra.test",
  full_name: "Ana Domingos",
  phone: "+244900000303",
  address: {
    label: "Casa",
    street: "Rua 12, Casa 34, Kikuxi",
    municipality_id: LUANDA.viana,
    reference: "Portão verde ao lado da cantina",
    is_default: true,
  },
};


// ─── Só para o servidor de demonstração ────────────────────────────────────

/** Mais clientes, para o painel do produtor ter pedidos de várias pessoas (design 10). */
export const OTHER_BUYERS = [
  { email: "joao.kiala@dalavra.test", full_name: "João Kiala", phone: "+244900000404" },
  { email: "marta.neto@dalavra.test", full_name: "Marta Neto", phone: "+244900000505" },
];

const QUINTA = "quinta.nova@dalavra.test";
const HORTA = "horta.manuel@dalavra.test";
const GRANJA = "granja.sol@dalavra.test";
const BENGO = "fazenda.bengo@dalavra.test";
const ANA = BUYER.email;
const JOAO = "joao.kiala@dalavra.test";
const MARTA = "marta.neto@dalavra.test";

/**
 * Um pedido por cada estado da secção 6 do plano. As horas são minutos antes de agora (`ago`) e os
 * dias combinados são dias a partir de hoje (`in`), para a demonstração nunca parecer antiga.
 * chat: { from: "buyer" | "producer" | "system", ago, text | proof | proposal: "open" | "accepted" }
 */
export const ORDERS = [
  // Pagar agora, por pagar (14)
  {
    ref: "TD-1046", buyer: ANA, producer: QUINTA, timing: "prepaid", fulfillment: "delivery", ago: 12,
    items: [["Pimento", 1], ["Cenoura fresca", 2]],
    chat: [
      { from: "producer", ago: 8, text: "Bom dia, Ana! Os produtos estão separados." },
    ],
  },
  // Ao receber, pendente: falta o produtor propor o dia (04, 18)
  {
    ref: "TD-1045", buyer: MARTA, producer: QUINTA, timing: "on_delivery", fulfillment: "pickup", ago: 25,
    items: [["Brócolos", 2]],
    chat: [{ from: "buyer", ago: 24, text: "Boa tarde! Quando posso passar na quinta?" }],
  },
  // Comprovativo enviado, a aguardar o produtor (14, 16)
  {
    ref: "TD-1044", buyer: JOAO, producer: QUINTA, timing: "prepaid", fulfillment: "pickup", ago: 60, proofAgo: 40,
    items: [["Tomate maduro", 3]],
    chat: [
      { from: "producer", ago: 55, text: "Olá, João. Assim que confirmar o pagamento, combinamos o dia." },
      { from: "buyer", ago: 45, text: "Combinado, vou pagar agora." },
      { from: "buyer", ago: 40, proof: true },
    ],
  },
  // Ao receber, combinado (21)
  {
    ref: "TD-1043", buyer: ANA, producer: HORTA, timing: "on_delivery", fulfillment: "pickup", ago: 180, status: "confirmed", confirmedAgo: 120,
    schedule: { in: 2, window: "8h–10h" }, payMethod: "cash",
    items: [["Couve", 2]],
    chat: [
      { from: "producer", ago: 150, proposal: "accepted" },
      { from: "system", ago: 120, agreed: true },
      { from: "producer", ago: 118, text: "Pode vir de manhã. Se puder, traga um saco.", unread: true },
    ],
  },
  // Pago, com uma proposta à espera de resposta (19, w11)
  {
    ref: "TD-1042", buyer: ANA, producer: QUINTA, timing: "prepaid", fulfillment: "delivery", ago: 200, proofAgo: 190, paidAgo: 170,
    schedule: { in: 1, window: "10h–12h", note: "Ligo quando estiver a chegar." },
    items: [["Tomate maduro", 2], ["Cenoura fresca", 1]],
    chat: [
      { from: "buyer", ago: 195, text: "Combinado, vou pagar agora." },
      { from: "buyer", ago: 190, proof: true },
      { from: "system", ago: 170, text: "Pagamento confirmado pelo produtor" },
      { from: "producer", ago: 165, proposal: "open", unread: true },
    ],
  },
  // Pago, falta propor o dia (18, w12)
  {
    ref: "TD-1041", buyer: MARTA, producer: QUINTA, timing: "prepaid", fulfillment: "pickup", ago: 300, proofAgo: 280, paidAgo: 240,
    items: [["Tomate (caixa)", 1]],
    chat: [
      { from: "buyer", ago: 280, proof: true },
      { from: "system", ago: 240, text: "Pagamento confirmado pelo produtor" },
    ],
  },
  // Pago e combinado (20)
  {
    ref: "TD-1040", buyer: ANA, producer: BENGO, timing: "prepaid", fulfillment: "delivery", ago: 1500, proofAgo: 1480, paidAgo: 1450,
    status: "confirmed", confirmedAgo: 1400, schedule: { in: 1, window: "14h–16h" },
    items: [["Banana madura", 3]],
    chat: [
      { from: "buyer", ago: 1480, proof: true },
      { from: "system", ago: 1450, text: "Pagamento confirmado pelo produtor" },
      { from: "producer", ago: 1440, proposal: "accepted" },
      { from: "system", ago: 1400, agreed: true },
      { from: "producer", ago: 1398, text: "Obrigado, Ana! Até amanhã." },
      { from: "buyer", ago: 1395, text: "Até amanhã!" },
    ],
  },
  // Levantamento hoje, a receber no local (22)
  {
    ref: "TD-1039", buyer: JOAO, producer: QUINTA, timing: "on_delivery", fulfillment: "pickup", ago: 1560, status: "confirmed", confirmedAgo: 1500,
    schedule: { in: 0, window: "14h–16h" }, payMethod: "cash",
    items: [["Tomate maduro", 1], ["Pimento", 1]],
    chat: [
      { from: "producer", ago: 1530, proposal: "accepted" },
      { from: "system", ago: 1500, agreed: true },
      { from: "buyer", ago: 1490, text: "Levo o dinheiro certo." },
    ],
  },
  // Entregue
  {
    ref: "TD-1031", buyer: ANA, producer: GRANJA, timing: "on_delivery", fulfillment: "pickup", ago: 10200, status: "delivered",
    confirmedAgo: 10000, paidAgo: 8800, deliveredAgo: 8800, schedule: { in: -6, window: "8h–10h" }, payMethod: "mcx",
    items: [["Ovos de quintal", 2]],
    chat: [
      { from: "producer", ago: 10100, proposal: "accepted" },
      { from: "system", ago: 10000, agreed: true },
      { from: "system", ago: 8800, text: "Pagamento recebido e produtos entregues" },
    ],
  },
  {
    ref: "TD-1029", buyer: MARTA, producer: QUINTA, timing: "on_delivery", fulfillment: "pickup", ago: 8900, status: "delivered",
    confirmedAgo: 8700, paidAgo: 7300, deliveredAgo: 7300, schedule: { in: -5, window: "10h–12h" }, payMethod: "cash",
    items: [["Tomate maduro", 2]],
    chat: [
      { from: "producer", ago: 8800, proposal: "accepted" },
      { from: "system", ago: 8700, agreed: true },
      { from: "system", ago: 7300, text: "Pagamento recebido e produtos entregues" },
    ],
  },
  // Cancelado
  {
    ref: "TD-1019", buyer: ANA, producer: BENGO, timing: "prepaid", fulfillment: "delivery", ago: 20000, status: "cancelled", cancelledAgo: 19500,
    items: [["Banana madura", 2]],
    chat: [{ from: "system", ago: 19500, text: "Pedido cancelado pelo cliente" }],
  },
];
