"use client";

import { formatadorMoeda } from "@/lib/client/moeda";
import { Check, Delete } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CategoriaBadge } from "@/components/shared/CategoriaBadge";
import { useCategorias } from "@/components/shared/CategoriasProvider";
import { useCartoes } from "@/components/shared/CartoesProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FornecedorComCategorias } from "@/lib/types";
import { cn } from "@/lib/utils";

type FornecedorLista = FornecedorComCategorias & { transacoesVinculadas?: number };

function hojeISO() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function rotuloData(iso: string) {
  if (iso === hojeISO()) return "Hoje";
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "apagar"] as const;

const chip = (ativo: boolean) =>
  cn(
    "h-10 rounded-full border px-3.5 text-base whitespace-nowrap transition-colors",
    ativo
      ? "border-primary bg-primary text-primary-foreground"
      : "border-border-strong bg-surface-2 hover:bg-muted"
  );

/**
 * Tela principal no celular: lançar um gasto em poucos toques.
 * Valor no teclado, fornecedor (já traz a categoria dele) e pronto.
 */
export function LancarScreen({ onVerExtrato }: { onVerExtrato: () => void }) {
  const { categorias, subcategorias } = useCategorias();
  const [fornecedores, setFornecedores] = useState<FornecedorLista[]>([]);
  const [tipo, setTipo] = useState<"gasto" | "receita">("gasto");
  /** De onde veio o dinheiro (só na receita). */
  const [origem, setOrigem] = useState("");
  const ehReceita = tipo === "receita";
  const [centavos, setCentavos] = useState(0);
  const [data, setData] = useState(hojeISO());
  const [busca, setBusca] = useState("");
  const [fornecedorId, setFornecedorId] = useState<string | null>(null);
  const [novoNome, setNovoNome] = useState<string | null>(null);
  const [categoriaId, setCategoriaId] = useState("");
  const [subcategoriaId, setSubcategoriaId] = useState("");
  const [trocandoCategoria, setTrocandoCategoria] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [lancado, setLancado] = useState<{ valor: number; nome: string; detalhe: string } | null>(
    null
  );
  const { cartoes, cartaoId: cartaoDaTela } = useCartoes();
  const [cartaoEscolhido, setCartaoEscolhido] = useState("");
  const cartaoId = cartaoEscolhido || cartaoDaTela;
  const [modo, setModo] = useState<"avista" | "parcelado" | "fixo">("avista");
  const [parcelas, setParcelas] = useState("2");
  /** Gasto fixo: quantos meses. Vazio = para sempre. */
  const [meses, setMeses] = useState("");

  useEffect(() => {
    fetch(`/api/fornecedores${cartaoId ? `?cartaoId=${cartaoId}` : ""}`)
      .then((r) => r.json())
      .then((lista: FornecedorLista[]) =>
        setFornecedores(
          [...lista].sort(
            (a, b) =>
              (b.transacoesVinculadas ?? 0) - (a.transacoesVinculadas ?? 0) ||
              a.nome.localeCompare(b.nome)
          )
        )
      )
      .catch(() => setFornecedores([]));
  }, [cartaoId]);

  const visiveis = useMemo(() => {
    const alvo = busca.trim().toLowerCase();
    const filtrados = alvo
      ? fornecedores.filter((f) => f.nome.toLowerCase().includes(alvo))
      : fornecedores;
    return filtrados.slice(0, 8);
  }, [busca, fornecedores]);

  const fornecedor = fornecedores.find((f) => f.id === fornecedorId) ?? null;
  const categoria = categorias.find((c) => c.id === categoriaId) ?? null;
  const subcategoria = subcategorias.find((s) => s.id === subcategoriaId) ?? null;
  const subsDaCategoria = subcategorias.filter((s) => s.categoriaId === categoriaId);
  const escolhendoNovo = novoNome !== null;
  const mostrarCategorias = escolhendoNovo || trocandoCategoria || (fornecedor && !categoria);

  const nomeFinal = escolhendoNovo ? novoNome.trim() : fornecedor?.nome ?? "";
  const nParcelas = Number(parcelas);
  const nMeses = meses ? Number(meses) : null;
  const modoValido =
    modo === "parcelado"
      ? Number.isInteger(nParcelas) && nParcelas >= 2 && nParcelas <= 120
      : modo !== "fixo" || nMeses === null || (Number.isInteger(nMeses) && nMeses >= 1);
  const podeLancar =
    centavos > 0 &&
    !salvando &&
    (ehReceita
      ? Boolean(origem.trim())
      : Boolean(nomeFinal) && modoValido && (cartoes.length < 2 || Boolean(cartaoId)));

  function escolherFornecedor(f: FornecedorLista) {
    setFornecedorId(f.id);
    setNovoNome(null);
    setCategoriaId(f.categoriaId ?? "");
    setSubcategoriaId(f.subcategoriaId ?? "");
    setTrocandoCategoria(false);
  }

  function escolherNovo() {
    setFornecedorId(null);
    setNovoNome(busca.trim());
    setCategoriaId("");
    setSubcategoriaId("");
  }

  function apertar(tecla: (typeof TECLAS)[number]) {
    setCentavos((c) => {
      if (tecla === "apagar") return Math.floor(c / 10);
      const novo = c * 10 ** tecla.length + Number(tecla);
      return novo > 99_999_999 ? c : novo;
    });
  }

  function recomecar() {
    setCentavos(0);
    setOrigem("");
    setData(hojeISO());
    setBusca("");
    setFornecedorId(null);
    setNovoNome(null);
    setCategoriaId("");
    setSubcategoriaId("");
    setTrocandoCategoria(false);
    setModo("avista");
    setParcelas("2");
    setMeses("");
    setLancado(null);
  }

  async function lancar() {
    if (!podeLancar) return;
    setSalvando(true);
    try {
      const res = await fetch("/api/transacoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ehReceita ? {
          data,
          valor: centavos / 100,
          fornecedorNome: origem.trim(),
          receita: true,
        } : {
          data,
          valor: centavos / 100,
          ...(fornecedorId ? { fornecedorId } : { fornecedorNome: nomeFinal }),
          ...(categoriaId && subcategoriaId ? { categoriaId, subcategoriaId } : {}),
          ...(cartaoId ? { cartaoId } : {}),
          ...(modo === "parcelado" ? { parcelas: nParcelas } : {}),
          ...(modo === "fixo" ? { fixo: { meses: nMeses } } : {}),
        }),
      });
      if (!res.ok) throw new Error();
      setLancado({
        valor: centavos / 100,
        nome: ehReceita ? origem.trim() : nomeFinal,
        detalhe: ehReceita
          ? ""
          : modo === "parcelado"
            ? `, em ${nParcelas}x. Cada parcela entra no mês dela`
            : modo === "fixo"
              ? `, todo mês${nMeses ? ` por ${nMeses} meses` : ""}`
              : "",
      });
    } catch {
      toast.error("Não foi possível lançar. Confira a conexão e tente de novo.");
    } finally {
      setSalvando(false);
    }
  }

  if (lancado) {
    return (
      <div className="mx-auto flex max-w-md flex-col gap-5 pt-6">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-800">
          <Check className="h-7 w-7" />
        </span>
        <div>
          <h1 className="text-xl font-semibold">{ehReceita ? "Receita lançada" : "Gasto lançado"}</h1>
          <p className="mt-1 text-base text-muted-foreground">
            {formatadorMoeda.format(lancado.valor)} {ehReceita ? "de" : "em"} {lancado.nome}
            {lancado.detalhe}.
          </p>
        </div>
        <Button className="h-12 text-base" onClick={recomecar}>
          Lançar outro
        </Button>
        <Button variant="outline" className="h-12 text-base" onClick={onVerExtrato}>
          Ver no Início
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{ehReceita ? "Nova receita" : "Novo gasto"}</h1>
        <label className="relative">
          <span className="sr-only">Data</span>
          <span className="pointer-events-none inline-flex h-9 items-center rounded-full border border-border-strong bg-surface-2 px-3 text-sm font-medium">
            {rotuloData(data)}
          </span>
          <input
            type="date"
            value={data}
            max={hojeISO()}
            onChange={(e) => e.target.value && setData(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1" role="group" aria-label="Tipo">
        {(["gasto", "receita"] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tipo === t}
            onClick={() => setTipo(t)}
            className={cn(
              "h-9 rounded-full text-sm font-medium",
              tipo === t ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            )}
          >
            {t === "gasto" ? "Gasto" : "Receita"}
          </button>
        ))}
      </div>

      <div
        className={cn(
          "rounded-xl border border-border-strong bg-surface-2 py-3 text-center text-2xl font-semibold tabular-nums",
          centavos === 0 && "text-muted-foreground"
        )}
        aria-live="polite"
      >
        {(centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
      </div>

      {ehReceita ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-muted-foreground">De onde veio?</h2>
          <div className="flex flex-wrap gap-2">
            {["Salário", "Reembolso", "Transferência", "Venda"].map((o) => (
              <button key={o} type="button" className={chip(origem === o)} onClick={() => setOrigem(o)}>
                {o}
              </button>
            ))}
          </div>
          <Input
            placeholder="Ou escreva aqui"
            value={origem}
            onChange={(e) => setOrigem(e.target.value)}
            className="h-10 text-base"
          />
        </section>
      ) : (
        <>
      {cartoes.length > 1 ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Cartão">
          {cartoes.map((c) => (
            <button
              key={c.id}
              type="button"
              className={chip(c.id === cartaoId)}
              onClick={() => {
                setCartaoEscolhido(c.id);
                setFornecedorId(null);
                setCategoriaId("");
                setSubcategoriaId("");
              }}
            >
              {c.nome}
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["avista", "Uma vez"],
            ["parcelado", "Parcelado"],
            ["fixo", "Fixo todo mês"],
          ] as const
        ).map(([id, rotulo]) => (
          <button key={id} type="button" className={chip(modo === id)} onClick={() => setModo(id)}>
            {rotulo}
          </button>
        ))}
      </div>
      {modo === "parcelado" ? (
        <label className="flex items-center gap-2 text-base">
          <Input
            type="number"
            inputMode="numeric"
            min={2}
            max={120}
            value={parcelas}
            onChange={(e) => setParcelas(e.target.value)}
            className="h-10 w-20 text-base"
          />
          parcelas
          {modoValido && centavos > 0 ? (
            <span className="text-sm text-muted-foreground">
              de {formatadorMoeda.format(Math.floor(centavos / nParcelas) / 100)} (valor acima é o
              total)
            </span>
          ) : null}
        </label>
      ) : null}
      {modo === "fixo" ? (
        <label className="flex items-center gap-2 text-base">
          Por
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            value={meses}
            placeholder="∞"
            onChange={(e) => setMeses(e.target.value)}
            className="h-10 w-20 text-base"
          />
          meses
          <span className="text-sm text-muted-foreground">(vazio = para sempre)</span>
        </label>
      ) : null}

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-muted-foreground">Onde foi?</h2>
        <Input
          placeholder="Buscar fornecedor..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="h-10 text-base"
        />
        <div className="flex flex-wrap gap-2">
          {visiveis.map((f) => (
            <button
              key={f.id}
              type="button"
              className={chip(f.id === fornecedorId)}
              onClick={() => escolherFornecedor(f)}
            >
              {f.nome}
            </button>
          ))}
          <button
            type="button"
            className={cn(chip(escolhendoNovo), !escolhendoNovo && "border-dashed text-primary")}
            onClick={escolherNovo}
          >
            {busca.trim() && !visiveis.some((f) => f.nome.toLowerCase() === busca.trim().toLowerCase())
              ? `+ Novo: ${busca.trim()}`
              : "+ Outro"}
          </button>
        </div>
        {escolhendoNovo ? (
          <Input
            placeholder="Nome do fornecedor"
            value={novoNome}
            onChange={(e) => setNovoNome(e.target.value)}
            className="h-10 text-base"
            autoFocus
          />
        ) : null}
      </section>

      {fornecedor && categoria && !trocandoCategoria ? (
        <div className="flex items-center justify-between gap-2">
          <CategoriaBadge categoria={categoria} subcategoria={subcategoria} />
          <button
            type="button"
            className="text-sm font-medium text-primary underline-offset-2 hover:underline"
            onClick={() => setTrocandoCategoria(true)}
          >
            Trocar
          </button>
        </div>
      ) : null}

      {mostrarCategorias ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-muted-foreground">Categoria</h2>
          <div className="flex flex-wrap gap-2">
            {categorias.map((c) => (
              <button
                key={c.id}
                type="button"
                className={chip(c.id === categoriaId)}
                onClick={() => {
                  setCategoriaId(c.id);
                  setSubcategoriaId("");
                }}
              >
                <span
                  className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle"
                  style={{ backgroundColor: c.cor }}
                />
                {c.nome}
              </button>
            ))}
          </div>
          {categoriaId ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {subsDaCategoria.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={chip(s.id === subcategoriaId)}
                  onClick={() => setSubcategoriaId(s.id)}
                >
                  {s.nome}
                </button>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

        </>
      )}

      <div className="grid grid-cols-3 gap-2">
        {TECLAS.map((t) => (
          <button
            key={t}
            type="button"
            aria-label={t === "apagar" ? "Apagar" : t}
            onClick={() => apertar(t)}
            className="flex h-12 items-center justify-center rounded-xl border border-border-strong bg-surface-2 text-lg font-medium tabular-nums active:bg-muted"
          >
            {t === "apagar" ? <Delete className="h-5 w-5" /> : t}
          </button>
        ))}
      </div>

      <Button className="h-12 text-base" disabled={!podeLancar} onClick={lancar}>
        {salvando ? "Lançando..." : ehReceita ? "Lançar receita" : "Lançar gasto"}
      </Button>
    </div>
  );
}
