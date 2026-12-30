/** Valor da parcela `numero` (1..total): os centavos que sobram entram na primeira. */
export function valorDaParcela(valorTotal: number, total: number, numero: number): number {
  const centavos = Math.round(valorTotal * 100);
  const base = Math.floor(centavos / total);
  return (numero === 1 ? centavos - base * (total - 1) : base) / 100;
}
