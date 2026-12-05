/**
 * Sugere um nome "limpo" de fornecedor a partir do texto bruto do extrato.
 * Heurística simples (é só uma sugestão — o usuário sempre pode editar):
 *
 *  1. remove o prefixo do tipo de operação ("Pix enviado para", "Compra no débito"...);
 *  2. pega o nome fantasia: as primeiras palavras, até a primeira palavra
 *     "de razão social" (Sistemas, Ltda, de, e...), no máximo 3;
 *  3. se o texto tem o padrão "... Em <Atividade>" (como o Pix da XP:
 *     "Cloudpark Sistemas de Controle e Automacao Em Estacionamento"),
 *     acrescenta a atividade ao final.
 *
 *  "Pix enviado para Cloudpark Sistemas de Controle e Automacao Em Estacionamento"
 *    -> "Cloudpark Estacionamento"
 */

const PREFIXOS = [
  /^pix\s+(enviado|recebido)(\s+(para|de|por))?\s+/i,
  /^transfer[eê]ncia\s+(enviada|recebida)(\s+(para|de|por))?\s+/i,
  /^(ted|doc)\s+(enviad[oa]|recebid[oa])?\s*(para|de)?\s*/i,
  /^compra\s+(no|na)\s+(d[eé]bito|cr[eé]dito)\s+/i,
  /^compra\s+(em|no|na)?\s*/i,
  /^pagamento\s+(de|em|para|a)\s+/i,
  /^boleto\s+pago\s+/i,
  /^d[eé]bito\s+autom[aá]tico\s+/i,
];

// Palavras que costumam marcar o fim do nome fantasia e o começo da razão social.
const FIM_DO_NOME = new Set([
  "de", "da", "do", "das", "dos", "e", "em", "ltda", "sa", "me", "eireli", "epp",
  "sistemas", "servicos", "servico", "comercio", "industria", "tecnologia",
  "solucoes", "pagamentos", "instituicao", "controle", "automacao", "holding",
  "participacoes", "administradora", "empresa",
]);

function semAcento(t: string): string {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function capitalizar(palavra: string): string {
  if (!palavra) return palavra;
  // Mantém marcas já em caixa mista (ex: "iFood"); só ajusta TUDO MAIÚSCULO ou tudo minúsculo.
  const mista = palavra !== palavra.toUpperCase() && palavra !== palavra.toLowerCase();
  if (mista) return palavra;
  return palavra.charAt(0).toUpperCase() + palavra.slice(1).toLowerCase();
}

export function sugerirNomeFornecedor(descricaoBruta: string): string | null {
  let texto = descricaoBruta.replace(/\s+/g, " ").trim();
  for (const prefixo of PREFIXOS) {
    const sem = texto.replace(prefixo, "");
    if (sem !== texto && sem.trim() !== "") {
      texto = sem.trim();
      break;
    }
  }

  texto = texto.replace(/[*_|]+/g, " ").replace(/\s+/g, " ").trim();
  if (!texto) return null;

  const palavras = texto.split(" ");

  // Atividade: tudo depois do último " Em " (precisa ter algo antes e depois).
  let atividade: string[] = [];
  let nomePalavras = palavras;
  const idxEm = palavras.map(semAcento).lastIndexOf("em");
  if (idxEm > 0 && idxEm < palavras.length - 1) {
    atividade = palavras.slice(idxEm + 1);
    nomePalavras = palavras.slice(0, idxEm);
  }

  const nome: string[] = [];
  for (const [i, palavra] of nomePalavras.entries()) {
    if (i > 0 && FIM_DO_NOME.has(semAcento(palavra))) break;
    nome.push(palavra);
    if (nome.length === 3) break;
  }

  const final = [...nome, ...atividade.slice(0, 2)]
    .map(capitalizar)
    .join(" ")
    .trim();
  return final || null;
}
