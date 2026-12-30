/**
 * Formatação de dinheiro usada em todas as telas. O botão do olho esconde os
 * valores: o AppPrincipal chama `definirOcultar` e a árvore é redesenhada.
 */
const formato = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
let ocultos = false;

export function definirOcultar(valor: boolean) {
  ocultos = valor;
}

export const valoresOcultos = () => ocultos;

export const formatadorMoeda = {
  format: (v: number) => (ocultos ? "R$ ••••" : formato.format(v)),
};

/** Para frases prontas que já vêm com valores escritos. */
export function esconderValores(texto: string) {
  return ocultos ? texto.replace(/-?R\$\s?-?[\d.]+(,\d+)?/g, "R$ ••••") : texto;
}
