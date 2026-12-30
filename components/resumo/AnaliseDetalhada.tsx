"use client";

import { formatadorMoeda } from "@/lib/client/moeda";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { Surface } from "@/components/shared/Surface";
import type { AnaliseDetalhada as Analise } from "@/lib/resumo/analise-detalhada";

const pct = (n: number) => `${n.toFixed(n >= 10 ? 0 : 1).replace(".", ",")}%`;

function Seta({ aberto }: { aberto: boolean }) {
  return (
    <ChevronRight
      className={"h-4 w-4 shrink-0 text-muted-foreground transition-transform " + (aberto ? "rotate-90" : "")}
    />
  );
}

/** Análise em texto: introdução + categorias → subcategorias → fornecedores,
 * cada nível abre e fecha ao clicar (começa tudo fechado pra não ocupar a tela). */
export function AnaliseDetalhada({
  analise,
  semMoldura = false,
}: {
  analise: Analise;
  /** Quando já está dentro de outra moldura (aba), não desenha o Surface/título. */
  semMoldura?: boolean;
}) {
  const [abertos, setAbertos] = useState<Set<string>>(new Set());

  const todasChaves = analise.categorias.flatMap((c) => [
    `c:${c.categoriaId}`,
    ...c.subcategorias.map((s) => `s:${c.categoriaId}:${s.subcategoriaId ?? "sem"}`),
  ]);
  const tudoAberto = todasChaves.length > 0 && todasChaves.every((k) => abertos.has(k));

  function alternar(chave: string) {
    setAbertos((atual) => {
      const novo = new Set(atual);
      if (novo.has(chave)) novo.delete(chave);
      else novo.add(chave);
      return novo;
    });
  }

  if (analise.vazio) {
    return (
      <p className="text-base text-muted-foreground">Sem gastos confirmados no período.</p>
    );
  }

  const conteudo = (
    <>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-base font-medium">{semMoldura ? "" : "Análise"}</h2>
        {todasChaves.length > 0 ? (
          <button
            type="button"
            className="text-sm text-muted-foreground underline-offset-2 hover:underline"
            onClick={() => setAbertos(tudoAberto ? new Set() : new Set(todasChaves))}
          >
            {tudoAberto ? "Recolher tudo" : "Expandir tudo"}
          </button>
        ) : null}
      </div>

      <div className="space-y-2">
        {analise.introducao.map((p, i) => (
          <p key={i} className="text-base leading-relaxed text-muted-foreground">
            {p}
          </p>
        ))}
      </div>

      <div className="mt-4 divide-y rounded-lg border">
        {analise.categorias.map((c) => {
          const chaveC = `c:${c.categoriaId}`;
          const abertaC = abertos.has(chaveC);
          return (
            <div key={c.categoriaId}>
              <button
                type="button"
                onClick={() => alternar(chaveC)}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-base hover:bg-muted/50"
              >
                <Seta aberto={abertaC} />
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.cor }} />
                <span className="flex-1 font-medium">{c.nome}</span>
                <span className="text-muted-foreground">{formatadorMoeda.format(c.total)}</span>
                <span className="w-14 text-right text-muted-foreground">{pct(c.percentual)}</span>
              </button>

              {abertaC ? (
                <div className="space-y-3 px-3 pb-3 pl-9">
                  <p className="text-base leading-relaxed text-muted-foreground">{c.texto}</p>

                  <div className="divide-y rounded-lg border">
                    {c.subcategorias.map((s) => {
                      const chaveS = `s:${c.categoriaId}:${s.subcategoriaId ?? "sem"}`;
                      const abertaS = abertos.has(chaveS);
                      return (
                        <div key={chaveS}>
                          <button
                            type="button"
                            onClick={() => alternar(chaveS)}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-base hover:bg-muted/50"
                          >
                            <Seta aberto={abertaS} />
                            <span className="flex-1">{s.nome}</span>
                            <span className="text-muted-foreground">{formatadorMoeda.format(s.total)}</span>
                            <span className="w-14 text-right text-muted-foreground">
                              {pct(s.percentualDaCategoria)}
                            </span>
                          </button>

                          {abertaS ? (
                            <div className="space-y-2 px-3 pb-3 pl-9">
                              <p className="text-base leading-relaxed text-muted-foreground">
                                {s.texto}
                              </p>
                              <ul className="space-y-1 text-base">
                                {s.fornecedores.map((f) => (
                                  <li key={f.nome} className="flex items-baseline gap-2">
                                    <span className="flex-1">{f.nome}</span>
                                    <span className="text-muted-foreground">
                                      {formatadorMoeda.format(f.total)} ({pct(f.percentualDaSubcategoria)}) ·{" "}
                                      {f.quantidade} {f.quantidade === 1 ? "transação" : "transações"}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </>
  );
  return semMoldura ? <div>{conteudo}</div> : <Surface>{conteudo}</Surface>;
}
