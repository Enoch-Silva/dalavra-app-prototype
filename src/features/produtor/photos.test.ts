import { describe, expect, it } from "vitest";
import {
  MAX_PHOTOS,
  addPhotos,
  allFiles,
  moveAnnouncement,
  movePhoto,
  photoPaths,
  photoRows,
  removePhoto,
  removedFiles,
  sameOrder,
} from "./photos";

describe("movePhoto", () => {
  const list = ["a", "b", "c", "d"];

  it("move para a esquerda e para a direita", () => {
    expect(movePhoto(list, 2, -1)).toEqual(["a", "c", "b", "d"]);
    expect(movePhoto(list, 0, 1)).toEqual(["b", "a", "c", "d"]);
    expect(movePhoto(list, 3, -3)).toEqual(["d", "a", "b", "c"]);
  });

  it("a que vai para a posição 0 passa a ser a principal", () => {
    expect(movePhoto(list, 1, -1)[0]).toBe("b");
  });

  it("nos limites não muda nada e não altera a lista original", () => {
    expect(movePhoto(list, 0, -1)).toEqual(list);
    expect(movePhoto(list, 3, 1)).toEqual(list);
    expect(movePhoto(list, 9, -1)).toEqual(list);
    movePhoto(list, 1, 1);
    expect(list).toEqual(["a", "b", "c", "d"]);
  });
});

describe("addPhotos e removePhoto", () => {
  it("aceita até 4 fotos e diz quantas ficaram de fora", () => {
    const r = addPhotos(["a"], ["b", "c", "d", "e", "f"]);
    expect(r.list).toEqual(["a", "b", "c", "d"]);
    expect(r.added).toEqual(["b", "c", "d"]);
    expect(r.dropped).toBe(2);
    expect(addPhotos(["a", "b", "c", "d"], ["e"]).dropped).toBe(1);
    expect(MAX_PHOTOS).toBe(4);
  });

  it("remove pela posição", () => {
    expect(removePhoto(["a", "b", "c"], 0)).toEqual(["b", "c"]);
  });
});

describe("caminhos e posições", () => {
  it("photoPaths segue a convenção do bucket", () => {
    expect(photoPaths("u1", "p1", "x", "webp")).toEqual({ large: "u1/p1/x.webp", small: "u1/p1/x-400.webp" });
    expect(photoPaths("u1", "p1", "x", "jpg")).toEqual({ large: "u1/p1/x.jpg", small: "u1/p1/x-400.jpg" });
  });

  it("photoRows dá as posições 0–3 pela ordem", () => {
    expect(photoRows("p1", ["c", "a", "b"])).toEqual([
      { product_id: "p1", path: "c", position: 0 },
      { product_id: "p1", path: "a", position: 1 },
      { product_id: "p1", path: "b", position: 2 },
    ]);
    expect(() => photoRows("p1", ["a", "b", "c", "d", "e"])).toThrow();
  });

  it("removedFiles apaga as duas versões das fotos que saíram", () => {
    expect(removedFiles(["u/p/a.webp", "u/p/b.webp"], ["u/p/b.webp", "u/p/c.webp"])).toEqual(["u/p/a.webp", "u/p/a-400.webp"]);
    expect(allFiles(["u/p/a.webp"])).toEqual(["u/p/a.webp", "u/p/a-400.webp"]);
  });

  it("sameOrder deteta reordenação", () => {
    expect(sameOrder(["a", "b"], ["a", "b"])).toBe(true);
    expect(sameOrder(["a", "b"], ["b", "a"])).toBe(false);
    expect(sameOrder(["a"], ["a", "b"])).toBe(false);
  });

  it("anuncia a nova posição", () => {
    expect(moveAnnouncement(0, 3)).toMatch(/principal/);
    expect(moveAnnouncement(2, 3)).toBe("Foto movida para a posição 3 de 3.");
  });
});
