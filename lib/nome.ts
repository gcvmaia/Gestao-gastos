/**
 * Chave de comparação de nomes (categoria, subcategoria, fornecedor): ignora
 * maiúsculas/minúsculas, acentos, pontuação e espaços repetidos. Assim "PIX",
 * "Pix" e "piX " — ou "Alimentacao" e "Alimentação" — são o MESMO nome e o app
 * nunca cria duplicatas por erro de digitação.
 */
export function chaveNome(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Ajusta só a 1ª letra pra maiúscula ("pix" -> "Pix"); mantém o resto como digitado. */
export function primeiraMaiuscula(texto: string): string {
  const t = texto.trim().replace(/\s+/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}
