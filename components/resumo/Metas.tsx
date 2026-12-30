"use client";

import { esconderValores, formatadorMoeda } from "@/lib/client/moeda";
import { addMonths, addWeeks, endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from "date-fns";
import { useState } from "react";
import { toast } from "sonner";
import { BotaoLixeira } from "@/components/shared/BotaoLixeira";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { lerErro } from "@/lib/client/erros";
import type { Insights, MetaProgresso, StatusMeta } from "@/lib/resumo/insights";
import { classeSelect } from "./SeletorDiaMesAno";

const dinheiro = (v: number) => formatadorMoeda.format(v);
const pct = (n: number, casas = 0) => `${n.toFixed(casas).replace(".", ",")}%`;

export type OpcaoMeta = { id: string; nome: string; subcategorias: { id: string; nome: string }[] };

const ESTILO_STATUS: Record<StatusMeta | "sem_meta", { rotulo: string; classe: string }> = {
  ok: { rotulo: "No caminho", classe: "bg-green-100 text-green-800" },
  atencao: { rotulo: "Apertado", classe: "bg-amber-100 text-amber-900" },
  fora: { rotulo: "Fora do caminho", classe: "bg-red-100 text-red-800" },
  estourou: { rotulo: "Passou do limite", classe: "bg-red-100 text-red-800" },
  concluida: { rotulo: "Cumprida", classe: "bg-green-100 text-green-800" },
  falhou: { rotulo: "Não cumprida", classe: "bg-red-100 text-red-800" },
  futura: { rotulo: "Ainda não começou", classe: "bg-muted text-muted-foreground" },
  sem_meta: { rotulo: "Sem meta", classe: "bg-muted text-muted-foreground" },
};

function ChipStatus({ status }: { status: StatusMeta | "sem_meta" }) {
  const e = ESTILO_STATUS[status];
  return <span className={"rounded-full px-2 py-0.5 text-xs font-medium " + e.classe}>{e.rotulo}</span>;
}

// ---------- Metas ----------

const iso = (d: Date) => format(d, "yyyy-MM-dd");

export function Metas({
  insights,
  opcoes,
  onAlterou,
}: {
  insights: Insights;
  opcoes: OpcaoMeta[];
  onAlterou: () => void;
}) {
  const [tipo, setTipo] = useState<"gasto" | "poupanca">("gasto");
  const [categoriaId, setCategoriaId] = useState("");
  const [subcategoriaId, setSubcategoriaId] = useState("");
  const [periodo, setPeriodo] = useState<"mensal" | "pontual">("mensal");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [nome, setNome] = useState("");
  const [valor, setValor] = useState("");
  const subs = opcoes.find((o) => o.id === categoriaId)?.subcategorias ?? [];

  function lerValor(texto: string): number | null {
    const n = Number(texto.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  function atalho(qual: "semana" | "proxSemana" | "mes" | "proxMes") {
    const hoje = new Date();
    const opcoesSemana = { weekStartsOn: 1 as const };
    let ini: Date;
    let fim: Date;
    if (qual === "semana" || qual === "proxSemana") {
      const base = qual === "proxSemana" ? addWeeks(hoje, 1) : hoje;
      ini = startOfWeek(base, opcoesSemana);
      fim = endOfWeek(base, opcoesSemana);
    } else {
      const base = qual === "proxMes" ? addMonths(hoje, 1) : hoje;
      ini = startOfMonth(base);
      fim = endOfMonth(base);
    }
    setPeriodo("pontual");
    setDe(iso(ini));
    setAte(iso(fim));
  }

  async function salvar() {
    const v = lerValor(valor);
    if (v === null) {
      toast.error("Informe um valor maior que zero.");
      return;
    }
    if (periodo === "pontual" && (!de || !ate)) {
      toast.error("Escolha as datas de início e fim (ou um atalho).");
      return;
    }
    const res = await fetch("/api/metas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tipo,
        categoriaId: tipo === "gasto" ? categoriaId || null : null,
        subcategoriaId: tipo === "gasto" ? subcategoriaId || null : null,
        valor: v,
        periodo,
        dataInicio: periodo === "pontual" ? de : null,
        dataFim: periodo === "pontual" ? ate : null,
        nome: nome.trim() || null,
      }),
    });
    if (!res.ok) {
      toast.error((await lerErro(res)) || "Não consegui salvar a meta.");
      return;
    }
    setValor("");
    setNome("");
    toast.success("Meta salva.");
    onAlterou();
  }

  async function editar(m: MetaProgresso, texto: string) {
    const v = lerValor(texto);
    if (v === null || v === m.valor) return;
    const res = await fetch(`/api/metas/${m.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ valor: v }),
    });
    if (!res.ok) {
      toast.error((await lerErro(res)) || "Não consegui editar a meta.");
      return;
    }
    onAlterou();
  }

  async function remover(id: string) {
    const res = await fetch(`/api/metas/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Não consegui remover a meta.");
      return;
    }
    onAlterou();
  }

  const grupos: { titulo: string; itens: MetaProgresso[] }[] = [
    { titulo: "Em andamento", itens: insights.metas.itens.filter((i) => i.fase === "andamento") },
    { titulo: "Próximas", itens: insights.metas.itens.filter((i) => i.fase === "futura") },
    { titulo: "Encerradas", itens: insights.metas.itens.filter((i) => i.fase === "encerrada") },
  ].filter((g) => g.itens.length > 0);

  const rotuloCampo = "text-sm";
  return (
    <div className="space-y-4">

      <div className="space-y-3 rounded-lg border p-3 text-sm [&_label]:mb-1 [&_label]:block">
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <label className={rotuloCampo}>Tipo</label>
            <select
              className={classeSelect + " !w-auto"}
              value={tipo}
              onChange={(e) => setTipo(e.target.value as "gasto" | "poupanca")}
            >
              <option value="gasto">Limite de gasto</option>
              <option value="poupanca">Quanto quero guardar</option>
            </select>
          </div>

          {tipo === "gasto" ? (
            <>
              <div className="space-y-1">
                <label className={rotuloCampo}>Vale para</label>
                <select
                  className={classeSelect + " !w-auto min-w-44"}
                  value={categoriaId}
                  onChange={(e) => {
                    setCategoriaId(e.target.value);
                    setSubcategoriaId("");
                  }}
                >
                  <option value="">Gasto geral (tudo)</option>
                  {opcoes.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.nome}
                    </option>
                  ))}
                </select>
              </div>
              {categoriaId ? (
                <div className="space-y-1">
                  <label className={rotuloCampo}>Subcategoria (opcional)</label>
                  <select
                    className={classeSelect + " !w-auto min-w-44"}
                    value={subcategoriaId}
                    onChange={(e) => setSubcategoriaId(e.target.value)}
                  >
                    <option value="">Toda a categoria</option>
                    {subs.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nome}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </>
          ) : null}

          <div className="space-y-1">
            <label className={rotuloCampo}>Período</label>
            <select
              className={classeSelect + " !w-auto"}
              value={periodo}
              onChange={(e) => setPeriodo(e.target.value as "mensal" | "pontual")}
            >
              <option value="mensal">Todo mês</option>
              <option value="pontual">Datas específicas</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className={rotuloCampo}>
              {tipo === "gasto" ? "Limite (R$)" : "Guardar (R$)"}
            </label>
            <Input
              className="w-32"
              inputMode="decimal"
              placeholder="300,00"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") salvar();
              }}
            />
          </div>
        </div>

        {periodo === "pontual" ? (
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <label className={rotuloCampo}>De</label>
              <Input className="w-40" type="date" value={de} onChange={(e) => setDe(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className={rotuloCampo}>Até</label>
              <Input className="w-40" type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
            </div>
            {(
              [
                ["semana", "Esta semana"],
                ["proxSemana", "Próxima semana"],
                ["mes", "Este mês"],
                ["proxMes", "Próximo mês"],
              ] as const
            ).map(([k, r]) => (
              <Button key={k} type="button" variant="outline" size="sm" onClick={() => atalho(k)}>
                {r}
              </Button>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <label className={rotuloCampo}>Nome (opcional)</label>
            <Input
              className="w-56"
              placeholder="Ex.: Semana da viagem"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
          </div>
          <Button type="button" onClick={salvar}>
            Salvar meta
          </Button>
        </div>
      </div>

      {grupos.length === 0 ? (
        <p className="text-base text-muted-foreground">Nenhuma meta definida.</p>
      ) : (
        grupos.map((g) => (
          <div key={g.titulo} className="space-y-1.5">
            <p className="text-sm font-medium">{g.titulo}</p>
            <ul className="divide-y rounded-lg border">
              {g.itens.map((i) => (
                <li key={i.id} className="space-y-1.5 px-3 py-2.5 text-base">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: i.cor }} />
                    <span className="font-medium">{i.nome}</span>
                    <span className="text-sm text-muted-foreground">
                      {i.tipo === "poupanca" ? "guardar" : "limite"} · {i.quando}
                    </span>
                    <ChipStatus status={i.status} />
                    <span className="flex-1" />
                    <Input
                      key={`${i.id}-${i.valor}`}
                      className="h-8 w-28"
                      inputMode="decimal"
                      defaultValue={i.valor.toFixed(2).replace(".", ",")}
                      onBlur={(e) => editar(i, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                      }}
                    />
                    <BotaoLixeira onClick={() => remover(i.id)} rotulo="Remover meta" />
                  </div>
                  {i.fase !== "futura" ? (
                    <div className="relative h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className={
                          "h-full rounded-full " +
                          (i.status === "ok" || i.status === "concluida"
                            ? "bg-green-600"
                            : i.status === "atencao"
                              ? "bg-amber-500"
                              : "bg-red-600")
                        }
                        style={{ width: `${Math.min(i.percentual, 100)}%` }}
                      />
                    </div>
                  ) : null}
                  <p className="text-sm text-muted-foreground">
                    {i.fase !== "futura"
                      ? `${i.tipo === "poupanca" ? "Guardado" : "Gasto"}: ${dinheiro(i.realizado)} (${pct(i.percentual)}). `
                      : ""}
                    {esconderValores(i.mensagem)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </div>
  );
}
