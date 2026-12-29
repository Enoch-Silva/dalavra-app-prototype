import { smallVariant } from "@/lib/images";

// Lógica pura das fotos do produto (ordem, posições e caminhos no Storage).
// A primeira foto é a principal (position 0) e aparece no catálogo.

export const MAX_PHOTOS = 4;

/** Move o item `from` uma ou mais casas (delta negativo = para a esquerda). Fora dos limites não muda nada. */
export function movePhoto<T>(list: readonly T[], from: number, delta: number): T[] {
  const to = from + delta;
  if (delta === 0 || from < 0 || from >= list.length || to < 0 || to >= list.length) return [...list];
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function removePhoto<T>(list: readonly T[], index: number): T[] {
  return list.filter((_, i) => i !== index);
}

/** Junta fotos novas até ao máximo. `dropped` diz quantas ficaram de fora. */
export function addPhotos<T>(list: readonly T[], incoming: readonly T[], max = MAX_PHOTOS): { list: T[]; added: T[]; dropped: number } {
  const room = Math.max(0, max - list.length);
  const added = incoming.slice(0, room);
  return { list: [...list, ...added], added, dropped: incoming.length - added.length };
}

/**
 * Caminhos no bucket product-images: {producer}/{product}/{uuid}.webp (1200 px, o que fica na base)
 * e {uuid}-400.webp ao lado (400 px, para o catálogo).
 */
export function photoPaths(producerId: string, productId: string, uuid: string, ext: "webp" | "jpg") {
  const large = `${producerId}/${productId}/${uuid}.${ext}`;
  return { large, small: smallVariant(large) };
}

/** Linhas de product_images pela ordem da lista: posições 0, 1, 2, 3. */
export function photoRows(productId: string, paths: readonly string[]) {
  if (paths.length > MAX_PHOTOS) throw new Error(`No máximo ${MAX_PHOTOS} fotos.`);
  return paths.map((path, position) => ({ product_id: productId, path, position }));
}

/** Ficheiros a apagar do Storage: as fotos que saíram, nas duas versões. */
export function removedFiles(before: readonly string[], after: readonly string[]): string[] {
  const keep = new Set(after);
  return before.filter((p) => !keep.has(p)).flatMap((p) => [p, smallVariant(p)]);
}

/** Todos os ficheiros de um produto (para o apagar). */
export function allFiles(paths: readonly string[]): string[] {
  return paths.flatMap((p) => [p, smallVariant(p)]);
}

export function sameOrder(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((p, i) => p === b[i]);
}

/** Texto para leitores de ecrã depois de mover uma foto. */
export function moveAnnouncement(position: number, total: number): string {
  return position === 0
    ? `Foto movida para a posição 1 de ${total}. É a foto principal.`
    : `Foto movida para a posição ${position + 1} de ${total}.`;
}
