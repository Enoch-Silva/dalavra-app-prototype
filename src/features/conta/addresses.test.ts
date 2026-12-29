import { describe, expect, it } from "vitest";
import {
  addressLine,
  formatAddress,
  isInZone,
  joinNames,
  pickInitialAddress,
  provincesWithMunicipalities,
  type Address,
  type DeliveryZone,
  type Geo,
} from "./addresses";

const geo: Geo = {
  provinces: [
    { id: 1, name: "Luanda" },
    { id: 3, name: "Bengo" },
  ],
  municipalities: [
    { id: 101, province_id: 1, name: "Viana" },
    { id: 104, province_id: 1, name: "Talatona" },
  ],
};

const address = (id: string, municipality_id: number, is_default = false): Address => ({
  id,
  user_id: "u1",
  label: id,
  street: "Rua 12",
  municipality_id,
  reference: null,
  is_default,
  created_at: "2026-12-24T10:00:00Z",
});

const zone: DeliveryZone = { producerId: "p1", producerName: "Quinta", deliveryEnabled: true, municipalityIds: [101, 102, 103] };

describe("formatação", () => {
  it("rua — município", () => {
    expect(addressLine("Rua 12, Casa 34, Kikuxi", "Viana")).toBe("Rua 12, Casa 34, Kikuxi — Viana");
    expect(formatAddress(address("a", 104), geo)).toBe("Rua 12 — Talatona");
    expect(formatAddress(address("a", 999), geo)).toBe("Rua 12");
  });

  it("lista de nomes em português", () => {
    expect(joinNames([])).toBe("");
    expect(joinNames(["Viana"])).toBe("Viana");
    expect(joinNames(["Viana", "Belas"])).toBe("Viana e Belas");
    expect(joinNames(["Viana", "Belas", "Cacuaco"])).toBe("Viana, Belas e Cacuaco");
  });

  it("só províncias com municípios", () => {
    expect(provincesWithMunicipalities(geo).map((p) => p.name)).toEqual(["Luanda"]);
  });
});

describe("zona de entrega", () => {
  it("dentro se o município estiver na zona e o produtor entregar", () => {
    expect(isInZone(address("a", 101), zone)).toBe(true);
    expect(isInZone(address("a", 104), zone)).toBe(false);
    expect(isInZone(address("a", 101), { ...zone, deliveryEnabled: false })).toBe(false);
    expect(isInZone(address("a", 104), null)).toBe(true);
  });

  it("escolhe a da cesta, senão a padrão, senão a primeira dentro da zona", () => {
    const list = [address("trabalho", 104, true), address("casa", 101), address("tia", 103)];
    expect(pickInitialAddress(list, zone, "tia")).toBe("tia");
    expect(pickInitialAddress(list, zone, "trabalho")).toBe("casa");
    expect(pickInitialAddress(list, zone)).toBe("casa");
    expect(pickInitialAddress(list, null)).toBe("trabalho");
    expect(pickInitialAddress([address("x", 104)], zone)).toBeNull();
  });
});
