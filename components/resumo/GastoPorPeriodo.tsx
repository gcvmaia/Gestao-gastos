"use client";

import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatadorMoeda, valoresOcultos } from "@/lib/client/moeda";
import { hojeISO } from "@/lib/data";
import { diasNoMes, MESES_NOMES, type Nivel, type RespostaSerie } from "@/lib/resumo/serie";
import { classeSelect } from "./SeletorDiaMesAno";
import { intervalo, VerResumo, type Periodo } from "./VerResumo";

const formatadorCompacto = new Intl.NumberFormat("pt-BR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const VERDE = "#0F3D30";

const NIVEIS: { valor: Nivel; rotulo: string }[] = [
  { valor: "dia", rotulo: "Dias" },
  { valor: "semana", rotulo: "Semanas" },
  { valor: "mes", rotulo: "Meses" },
  { valor: "ano", rotulo: "Anos" },
];

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Ponto oco; cinza nos períodos sem gasto. */
function Ponto({ cx, cy, payload, index }: Record<string, unknown>) {
  const item = payload as { valor: number };
  return (
    <circle
      key={index as number}
      cx={cx as number}
      cy={cy as number}
      r={3}
      fill="#fff"
      stroke={item.valor === 0 ? "#aaa" : VERDE}
      strokeWidth={1.5}
    />
  );
}

/**
 * Linha do gasto por período. A curva é "monotone": suaviza sem passar acima
 * nem abaixo dos valores reais. Tocar num ponto mostra o valor.
 */
export function GastoPorPeriodo({
  anoGlobal,
  mesGlobal,
  cartaoId,
}: {
  anoGlobal: string;
  mesGlobal: string;
  cartaoId: string;
}) {
  const hoje = hojeISO();
  const [nivel, setNivel] = useState<Nivel>(anoGlobal && !mesGlobal ? "mes" : "dia");
  const [ano, setAno] = useState(Number(anoGlobal || hoje.slice(0, 4)));
  const [mes, setMes] = useState(Number(mesGlobal || hoje.slice(5, 7)));
  const [dados, setDados] = useState<RespostaSerie | null>(null);

  useEffect(() => {
    const q = new URLSearchParams({ nivel, ano: String(ano), mes: String(mes) });
    if (cartaoId) q.set("cartaoId", cartaoId);
    let cancelado = false;
    fetch(`/api/resumo/serie?${q}`)
      .then((r) => r.json())
      .then((r: RespostaSerie) => {
        if (!cancelado) setDados(r);
      });
    return () => {
      cancelado = true;
    };
  }, [nivel, ano, mes, cartaoId]);

  const anos = [...new Set([...(dados?.anosDisponiveis ?? []), ano])].sort((a, b) => b - a);
  const porMes = nivel === "dia" || nivel === "semana";

  // Dias, semanas e meses que ainda não chegaram não entram como zero.
  const itens = (dados?.nivel === nivel ? dados.itens : []).filter((i) => {
    const n = Number(i.chave);
    const [a, m, d] = hoje.split("-").map(Number);
    if (i.valor > 0) return true;
    if (nivel === "dia") return ano * 10000 + mes * 100 + n <= a * 10000 + m * 100 + d;
    if (nivel === "semana") return ano * 10000 + mes * 100 + (n - 1) * 7 + 1 <= a * 10000 + m * 100 + d;
    if (nivel === "mes") return ano * 100 + n <= a * 100 + m;
    return true;
  });

  let periodo: Periodo = { de: "", ate: "" };
  if (nivel === "mes") periodo = intervalo(String(ano), "", "");
  else if (porMes) {
    periodo = intervalo(String(ano), String(mes), "");
    // Mês em andamento: compara os mesmos dias do mês anterior.
    if (periodo.ate > hoje && periodo.de <= hoje) {
      periodo = { de: periodo.de, ate: hoje.slice(0, 8) + String(Math.min(Number(hoje.slice(8)), diasNoMes(ano, mes))).padStart(2, "0") };
    }
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="inline-flex overflow-hidden rounded-lg border border-input">
          {NIVEIS.map((n) => (
            <button
              key={n.valor}
              type="button"
              onClick={() => setNivel(n.valor)}
              className={
                "px-2.5 py-1 text-sm " +
                (nivel === n.valor
                  ? "bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground")
              }
            >
              {n.rotulo}
            </button>
          ))}
        </div>
        {porMes ? (
          <select
            aria-label="Mês"
            className={classeSelect + " !w-auto"}
            value={mes}
            onChange={(e) => setMes(Number(e.target.value))}
          >
            {MESES_NOMES.map((nome, i) => (
              <option key={nome} value={i + 1}>
                {maiuscula(nome)}
              </option>
            ))}
          </select>
        ) : null}
        {nivel !== "ano" ? (
          <select
            aria-label="Ano"
            className={classeSelect + " !w-auto"}
            value={ano}
            onChange={(e) => setAno(Number(e.target.value))}
          >
            {anos.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={itens} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="var(--border-strong)" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              fontSize={12}
              interval="preserveStartEnd"
              minTickGap={12}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              fontSize={12}
              width={40}
              tickFormatter={(v: number) => (valoresOcultos() ? "••" : formatadorCompacto.format(v))}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const item = payload[0].payload as (typeof itens)[number];
                return (
                  <div className="rounded-md border bg-background px-3 py-2 text-sm shadow">
                    <div className="font-medium">
                      {nivel === "dia"
                        ? `Dia ${item.label} (${item.detalhe})`
                        : nivel === "semana"
                          ? `Dias ${item.detalhe}`
                          : item.label}
                    </div>
                    <div>{formatadorMoeda.format(item.valor)}</div>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="valor"
              stroke={VERDE}
              strokeWidth={2}
              fill={VERDE}
              fillOpacity={0.07}
              dot={Ponto}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <VerResumo {...periodo} cartaoId={cartaoId} />
    </div>
  );
}
