"use client";

import { Label } from "@/components/ui/label";

export const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

export const classeSelect =
  "h-9 w-full rounded-lg border border-input bg-background px-2 text-base";

/** Texto curto do filtro (ex.: "Outubro · 2026"). Vazio se nada foi escolhido. */
export function rotuloDiaMesAno(dia: string, mes: string, ano: string): string {
  if (ano && mes && dia) return `${dia.padStart(2, "0")}/${mes.padStart(2, "0")}/${ano}`;
  return [dia ? `Dia ${dia}` : null, mes ? MESES[Number(mes) - 1] : null, ano || null]
    .filter(Boolean)
    .join(" · ");
}

/** Três selects (Dia / Mês / Ano), todos opcionais e combináveis. */
export function SeletorDiaMesAno({
  dia,
  mes,
  ano,
  anos,
  onDia,
  onMes,
  onAno,
}: {
  dia: string;
  mes: string;
  ano: string;
  anos: string[];
  onDia: (v: string) => void;
  onMes: (v: string) => void;
  onAno: (v: string) => void;
}) {
  const listaAnos = [...new Set([...anos, ...(ano ? [ano] : [])])].sort(
    (x, y) => Number(y) - Number(x)
  );
  return (
    <div className="grid grid-cols-3 gap-2">
      <div className="space-y-1">
        <Label className="text-sm">Dia</Label>
        <select className={classeSelect} value={dia} onChange={(e) => onDia(e.target.value)}>
          <option value="">Todos</option>
          {Array.from({ length: 31 }, (_, i) => String(i + 1)).map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <Label className="text-sm">Mês</Label>
        <select className={classeSelect} value={mes} onChange={(e) => onMes(e.target.value)}>
          <option value="">Todos</option>
          {MESES.map((nome, i) => (
            <option key={nome} value={String(i + 1)}>
              {nome.slice(0, 3)}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <Label className="text-sm">Ano</Label>
        <select className={classeSelect} value={ano} onChange={(e) => onAno(e.target.value)}>
          <option value="">Todos</option>
          {listaAnos.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
