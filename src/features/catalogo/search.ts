// Pesquisa sem acentos. Na base de dados, products.search_text = lower(unaccent(name)) com índice
// gin trigram; aqui faz-se o mesmo ao texto pesquisado para «brocolos» encontrar «Brócolos».

/** "Brócolos  Frescos" → "brocolos frescos" (sem acentos, minúsculas, espaços simples). */
export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const MAX_WORDS = 6;

/**
 * Padrões ILIKE, um por palavra (o PostgREST junta-os com AND, por isso a ordem das palavras
 * não importa): "Tomate maduro" → ["%tomate%", "%maduro%"].
 *
 * Só ficam letras e algarismos: `%`, `_` (curingas do LIKE), `\`, vírgulas, parênteses e pontos
 * (reservados do PostgREST) separam palavras e nunca chegam ao filtro.
 */
export function searchPatterns(q: string): string[] {
  const words = normalizeSearch(q)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  return [...new Set(words)].slice(0, MAX_WORDS).map((w) => `%${w}%`);
}
