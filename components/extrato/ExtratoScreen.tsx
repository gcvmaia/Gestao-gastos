"use client";

import { Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { IndicatorLine } from "@/components/shared/IndicatorBar";
import type { StatusTransacao } from "@/lib/db/schema";
import type {
  ExtratoImportacao,
  FornecedorComCategorias,
  TransacaoExpandida,
} from "@/lib/types";
import { CategorizacaoEmMassaBar } from "./CategorizacaoEmMassaBar";
import { EditarTransacaoModal } from "./EditarTransacaoModal";
import {
  FILTROS_VAZIOS,
  FiltrosExtrato,
  type FiltrosExtratoState,
} from "./FiltrosExtrato";
import { HistoricoImportacoes } from "./HistoricoImportacoes";
import { ImportModal } from "./ImportModal";
import { LancarGastoModal } from "./LancarGastoModal";
import { RemoverImportacaoModal } from "./RemoverImportacaoModal";
import { RemoverTransacaoModal } from "./RemoverTransacaoModal";
import { TabelaTransacoes } from "./TabelaTransacoes";

export function ExtratoScreen() {
  const [filtros, setFiltros] = useState<FiltrosExtratoState>(FILTROS_VAZIOS);
  const [transacoesTodas, setTransacoesTodas] = useState<TransacaoExpandida[]>([]);
  const [importacoes, setImportacoes] = useState<ExtratoImportacao[]>([]);
  const [fornecedores, setFornecedores] = useState<FornecedorComCategorias[]>([]);
  const [selecionadas, setSelecionadas] = useState<Set<string>>(new Set());
  const [modalEdicao, setModalEdicao] = useState<TransacaoExpandida | null>(null);
  const [transacaoParaRemover, setTransacaoParaRemover] =
    useState<TransacaoExpandida | null>(null);
  const [arquivoImportando, setArquivoImportando] = useState<File | null>(null);
  const [lancando, setLancando] = useState(false);
  const [importacaoParaRemover, setImportacaoParaRemover] =
    useState<ExtratoImportacao | null>(null);

  async function carregarTransacoes() {
    const params = new URLSearchParams();
    if (filtros.periodoDe) params.set("periodoDe", filtros.periodoDe);
    if (filtros.periodoAte) params.set("periodoAte", filtros.periodoAte);
    if (filtros.valorMin) params.set("valorMin", filtros.valorMin);
    if (filtros.valorMax) params.set("valorMax", filtros.valorMax);
    if (filtros.categoriaIds.length)
      params.set("categoriaIds", filtros.categoriaIds.join(","));
    if (filtros.subcategoriaIds.length)
      params.set("subcategoriaIds", filtros.subcategoriaIds.join(","));
    if (filtros.fornecedorTexto) params.set("fornecedor", filtros.fornecedorTexto);

    const res = await fetch(`/api/transacoes?${params.toString()}`);
    setTransacoesTodas(await res.json());
  }

  async function carregarImportacoes() {
    const res = await fetch("/api/importacoes");
    setImportacoes(await res.json());
  }

  async function carregarFornecedores() {
    const res = await fetch("/api/fornecedores");
    setFornecedores(await res.json());
  }

  async function recarregarTudo() {
    await Promise.all([
      carregarTransacoes(),
      carregarImportacoes(),
      carregarFornecedores(),
    ]);
  }

  useEffect(() => {
    carregarImportacoes();
    carregarFornecedores();
  }, []);

  useEffect(() => {
    carregarTransacoes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    filtros.periodoDe,
    filtros.periodoAte,
    filtros.valorMin,
    filtros.valorMax,
    filtros.categoriaIds,
    filtros.subcategoriaIds,
    filtros.fornecedorTexto,
  ]);

  // Indicadores refletem os filtros ativos (exceto status, que é o próprio
  // recorte aplicado na tabela abaixo — ver telas/interface-extrato.md).
  const precisaRevisar = (t: TransacaoExpandida) =>
    t.revisao === "novo" || t.revisao === "sem_extrato";

  const transacoesFiltradas =
    filtros.status === "todos"
      ? transacoesTodas
      : filtros.status === "revisar"
        ? transacoesTodas.filter(precisaRevisar)
        : transacoesTodas.filter((t) => t.status === filtros.status);

  const conciliacao = {
    novos: transacoesTodas.filter((t) => t.revisao === "novo").length,
    semExtrato: transacoesTodas.filter((t) => t.revisao === "sem_extrato").length,
    casados: transacoesTodas.filter((t) => t.origem === "manual" && t.importacaoId !== null).length,
  };
  const totalRevisar = conciliacao.novos + conciliacao.semExtrato;

  const contagens = {
    confirmadas: transacoesTodas.filter((t) => t.status === "confirmada").length,
    sugeridas: transacoesTodas.filter((t) => t.status === "sugerida").length,
    pendentes: transacoesTodas.filter((t) => t.status === "pendente").length,
  };

  function toggleSelecao(id: string) {
    setSelecionadas((s) => {
      const novo = new Set(s);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  }

  function toggleSelecaoTodas() {
    const todasSelecionadas = transacoesFiltradas.every((t) => selecionadas.has(t.id));
    setSelecionadas((s) => {
      const novo = new Set(s);
      for (const t of transacoesFiltradas) {
        if (todasSelecionadas) novo.delete(t.id);
        else novo.add(t.id);
      }
      return novo;
    });
  }

  async function toggleFlag(id: string, statusAtual: StatusTransacao) {
    const novoStatus = statusAtual === "sugerida" ? "confirmada" : "sugerida";
    await fetch(`/api/transacoes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: novoStatus }),
    });
    carregarTransacoes();
  }

  async function aprovarRevisao(t: TransacaoExpandida) {
    // Sem categoria não dá pra aprovar às cegas: abre a edição.
    if (!t.categoria || !t.subcategoria) {
      setModalEdicao(t);
      return;
    }
    await fetch(`/api/transacoes/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aprovarRevisao: true }),
    });
    carregarTransacoes();
  }

  async function recusarSugestao(id: string) {
    await fetch(`/api/transacoes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recusarSugestao: true }),
    });
    carregarTransacoes();
  }

  const idsSelecionadosNaTela = [...selecionadas].filter((id) =>
    transacoesFiltradas.some((t) => t.id === id)
  );

  return (
    <div>
      <h1 className="text-2xl font-bold">Extrato</h1>

      <div className="mt-1">
        <IndicatorLine
          itens={[
            {
              chave: "confirmadas",
              label: "confirmadas",
              valor: contagens.confirmadas,
              onClick: () => setFiltros((f) => ({ ...f, status: "confirmada" })),
            },
            {
              chave: "sugeridas",
              label: "sugeridas",
              valor: contagens.sugeridas,
              onClick: () => setFiltros((f) => ({ ...f, status: "sugerida" })),
            },
            {
              chave: "pendentes",
              label: "pendentes",
              valor: contagens.pendentes,
              onClick: () => setFiltros((f) => ({ ...f, status: "pendente" })),
            },
            {
              chave: "importados",
              label: "extratos importados",
              valor: importacoes.length,
            },
            ...(totalRevisar > 0
              ? [
                  {
                    chave: "revisar",
                    label: "para revisar",
                    valor: totalRevisar,
                    onClick: () => setFiltros((f) => ({ ...f, status: "revisar" })),
                  },
                ]
              : []),
          ]}
        />
      </div>

      <div className="mt-4">
        <FiltrosExtrato
          filtros={filtros}
          onChange={setFiltros}
          fornecedores={fornecedores}
          onArquivoSelecionado={setArquivoImportando}
          onLancar={() => setLancando(true)}
        />
      </div>

      {totalRevisar > 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800">
            <Smartphone className="h-4 w-4" />
          </span>
          <div className="min-w-[280px] flex-1">
            <p className="text-base font-semibold">
              Extrato conciliado com o que você lançou
            </p>
            <p className="text-sm text-muted-foreground">
              {conciliacao.casados} batem com seus lançamentos
              {conciliacao.novos > 0 ? (
                <>
                  {" · "}
                  <span className="font-semibold text-amber-900">
                    {conciliacao.novos} {conciliacao.novos === 1 ? "novo" : "novos"} do extrato
                  </span>
                </>
              ) : null}
              {conciliacao.semExtrato > 0 ? (
                <>
                  {" · "}
                  <span className="font-semibold text-sky-900">
                    {conciliacao.semExtrato} lançado{conciliacao.semExtrato === 1 ? "" : "s"} por você e não achado{conciliacao.semExtrato === 1 ? "" : "s"} no extrato
                  </span>
                </>
              ) : null}
              . Os novos só entram no Resumo depois de confirmados.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setFiltros((f) => ({
                ...f,
                status: f.status === "revisar" ? "todos" : "revisar",
              }))
            }
          >
            {filtros.status === "revisar" ? "Mostrar tudo" : "Mostrar só o que revisar"}
          </Button>
        </div>
      ) : null}

      <div className="mt-4">
        <TabelaTransacoes
          transacoes={transacoesFiltradas}
          selecionadas={selecionadas}
          onToggleSelecao={toggleSelecao}
          onToggleSelecaoTodas={toggleSelecaoTodas}
          onToggleFlag={toggleFlag}
          onRecusarSugestao={recusarSugestao}
          onEditar={setModalEdicao}
          onRemover={setTransacaoParaRemover}
          onAprovar={aprovarRevisao}
          temImportacao={importacoes.length > 0}
        />
      </div>

      {idsSelecionadosNaTela.length > 0 ? (
        <div className="mt-4">
          <CategorizacaoEmMassaBar
            quantidadeSelecionada={idsSelecionadosNaTela.length}
            ids={idsSelecionadosNaTela}
            descricoes={transacoesFiltradas
              .filter((t) => idsSelecionadosNaTela.includes(t.id))
              .map((t) => t.descricaoBruta)}
            fornecedores={fornecedores}
            onAplicado={() => {
              setSelecionadas(new Set());
              recarregarTudo();
            }}
            onCancelar={() => setSelecionadas(new Set())}
          />
        </div>
      ) : null}

      <HistoricoImportacoes importacoes={importacoes} onRemover={setImportacaoParaRemover} />

      <LancarGastoModal
        aberto={lancando}
        fornecedores={fornecedores}
        onClose={() => setLancando(false)}
        onLancado={recarregarTudo}
      />

      <ImportModal
        arquivo={arquivoImportando}
        onClose={() => setArquivoImportando(null)}
        onImportado={recarregarTudo}
      />

      <EditarTransacaoModal
        transacao={modalEdicao}
        fornecedores={fornecedores}
        onClose={() => setModalEdicao(null)}
        onSalvo={() => {
          // Salvou a edição: desmarca os quadradinhos (as sugestões seguem normalmente).
          setSelecionadas(new Set());
          recarregarTudo();
        }}
      />

      <RemoverTransacaoModal
        transacao={transacaoParaRemover}
        onClose={() => setTransacaoParaRemover(null)}
        onRemovida={() => {
          if (transacaoParaRemover) {
            setSelecionadas((s) => {
              const novo = new Set(s);
              novo.delete(transacaoParaRemover.id);
              return novo;
            });
          }
          recarregarTudo();
        }}
      />

      <RemoverImportacaoModal
        importacao={importacaoParaRemover}
        onClose={() => setImportacaoParaRemover(null)}
        onRemovido={recarregarTudo}
      />
    </div>
  );
}
