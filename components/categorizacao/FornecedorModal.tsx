"use client";

import { Plus, Star, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useCategorias } from "@/components/shared/CategoriasProvider";
import { useCartoes } from "@/components/shared/CartoesProvider";
import { ModalShell } from "@/components/shared/ModalShell";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lerErro } from "@/lib/client/erros";
import { ICONES_SUBCATEGORIA, PALETA_CORES_CATEGORIA } from "@/lib/constants";
import { chaveNome, primeiraMaiuscula } from "@/lib/nome";
import type { Categoria, FornecedorComVariacoes, Subcategoria } from "@/lib/types";

export type EstadoModalFornecedor =
  | { modo: "novo" }
  | { modo: "editar"; fornecedor: FornecedorComVariacoes }
  | null;

/** Linha de categoria do fornecedor, em texto livre: pode ser um nome existente ou novo. */
type ParTexto = { categoriaNome: string; subcategoriaNome: string };

const PAR_VAZIO: ParTexto = { categoriaNome: "", subcategoriaNome: "" };

export function FornecedorModal({
  estado,
  onClose,
  onSalvo,
  onMesclar,
  onExcluir,
}: {
  estado: EstadoModalFornecedor;
  onClose: () => void;
  onSalvo: () => void;
  onMesclar: (fornecedor: FornecedorComVariacoes) => void;
  onExcluir: (fornecedor: FornecedorComVariacoes) => void;
}) {
  const { cartaoId } = useCartoes();
  const { categorias, subcategorias, recarregar } = useCategorias();
  const [nome, setNome] = useState("");
  const [pares, setPares] = useState<ParTexto[]>([PAR_VAZIO]);
  const [variacoesExistentes, setVariacoesExistentes] = useState<
    { id: string; textoBruto: string }[]
  >([]);
  const [novaVariacao, setNovaVariacao] = useState("");
  const [variacoesNovas, setVariacoesNovas] = useState<string[]>([]);
  const [perguntarRetroativo, setPerguntarRetroativo] = useState(false);
  const [atualizarConfirmadas, setAtualizarConfirmadas] = useState(false);
  const [salvando, setSalvando] = useState(false);

  function atualizarPar(indice: number, campos: Partial<ParTexto>) {
    setPares((lista) => lista.map((p, i) => (i === indice ? { ...p, ...campos } : p)));
  }

  function removerPar(indice: number) {
    setPares((lista) => lista.filter((_, i) => i !== indice));
  }

  function tornarPrincipal(indice: number) {
    setPares((lista) => [lista[indice], ...lista.filter((_, i) => i !== indice)]);
  }

  useEffect(() => {
    if (estado?.modo === "editar") {
      setNome(estado.fornecedor.nome);
      const existentes: ParTexto[] = [];
      for (const c of estado.fornecedor.categorias) {
        const cat = categorias.find((x) => x.id === c.categoriaId);
        const sub = subcategorias.find((x) => x.id === c.subcategoriaId);
        if (cat && sub) {
          existentes.push({ categoriaNome: cat.nome, subcategoriaNome: sub.nome });
        }
      }
      if (existentes.length === 0 && estado.fornecedor.subcategoriaId) {
        const cat = categorias.find((x) => x.id === estado.fornecedor.categoriaId);
        const sub = subcategorias.find((x) => x.id === estado.fornecedor.subcategoriaId);
        if (cat && sub) {
          existentes.push({ categoriaNome: cat.nome, subcategoriaNome: sub.nome });
        }
      }
      setPares(existentes.length > 0 ? existentes : [PAR_VAZIO]);
      setVariacoesExistentes(
        estado.fornecedor.variacoes.map((v) => ({ id: v.id, textoBruto: v.textoBruto }))
      );
      setPerguntarRetroativo(estado.fornecedor.transacoesVinculadas > 0);
      setAtualizarConfirmadas(false);
    } else if (estado?.modo === "novo") {
      setNome("");
      setPares([PAR_VAZIO]);
      setVariacoesExistentes([]);
      setPerguntarRetroativo(false);
      setAtualizarConfirmadas(false);
    }
    setVariacoesNovas([]);
    setNovaVariacao("");
    // categorias/subcategorias só importam no momento em que o modal abre
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);

  function adicionarVariacao() {
    const texto = novaVariacao.trim();
    if (!texto) return;
    setVariacoesNovas((v) => [...v, texto]);
    setNovaVariacao("");
  }

  async function removerVariacaoExistente(id: string) {
    setVariacoesExistentes((v) => v.filter((x) => x.id !== id));
    await fetch(`/api/fornecedor-variacoes/${id}`, { method: "DELETE" });
  }

  const podeSalvar = Boolean(
    nome.trim() &&
      pares.length > 0 &&
      pares.every((p) => p.categoriaNome.trim() && p.subcategoriaNome.trim())
  );

  function acharCategoria(nomeDigitado: string, lista: Categoria[]) {
    const chave = chaveNome(nomeDigitado);
    return lista.find((c) => chaveNome(c.nome) === chave);
  }

  function acharSubcategoria(nomeDigitado: string, categoriaId: string, lista: Subcategoria[]) {
    const chave = chaveNome(nomeDigitado);
    return lista.find((s) => s.categoriaId === categoriaId && chaveNome(s.nome) === chave);
  }

  /**
   * Converte os nomes digitados em ids. Reaproveita o que já existe (sem
   * diferenciar maiúsculas, acentos ou espaços extras) e só cria o que
   * realmente é novo — categorias e subcategorias.
   */
  async function resolverPares(grupo: string): Promise<{ categoriaId: string; subcategoriaId: string }[]> {
    const cats = [...categorias];
    const subs = [...subcategorias];
    const resultado: { categoriaId: string; subcategoriaId: string }[] = [];
    let criouAlgo = false;

    for (const par of pares) {
      let categoria = acharCategoria(par.categoriaNome, cats);
      if (!categoria) {
        const usadas = new Set(cats.map((c) => c.cor.toLowerCase()));
        const cor =
          PALETA_CORES_CATEGORIA.find((c) => !usadas.has(c.toLowerCase())) ??
          PALETA_CORES_CATEGORIA[cats.length % PALETA_CORES_CATEGORIA.length];
        const res = await fetch("/api/categorias", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-grupo-desfazer": grupo },
          body: JSON.stringify({ nome: primeiraMaiuscula(par.categoriaNome), cor }),
        });
        if (res.status === 409) {
          categoria = (await res.json()).existente as Categoria;
        } else if (res.ok) {
          categoria = (await res.json()) as Categoria;
        } else {
          throw new Error((await lerErro(res)) || "Erro ao criar categoria.");
        }
        cats.push(categoria);
        criouAlgo = true;
      }

      let subcategoria = acharSubcategoria(par.subcategoriaNome, categoria.id, subs);
      if (!subcategoria) {
        const res = await fetch("/api/subcategorias", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-grupo-desfazer": grupo },
          body: JSON.stringify({
            categoriaId: categoria.id,
            nome: primeiraMaiuscula(par.subcategoriaNome),
            icone: ICONES_SUBCATEGORIA[0],
          }),
        });
        if (res.status === 409) {
          subcategoria = (await res.json()).existente as Subcategoria;
        } else if (res.ok) {
          subcategoria = (await res.json()) as Subcategoria;
        } else {
          throw new Error((await lerErro(res)) || "Erro ao criar subcategoria.");
        }
        subs.push(subcategoria);
        criouAlgo = true;
      }

      resultado.push({ categoriaId: categoria.id, subcategoriaId: subcategoria.id });
    }

    if (criouAlgo) await recarregar();
    return resultado;
  }

  async function salvar() {
    if (!estado || !podeSalvar) return;
    setSalvando(true);
    try {
      // Todas as chamadas desta ação (criar categoria, subcategoria, fornecedor) viram UM passo no "Voltar".
      const grupo = crypto.randomUUID();
      const idsPares = await resolverPares(grupo);
      const principal = idsPares[0];

      if (estado.modo === "novo") {
        const res = await fetch("/api/fornecedores", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-grupo-desfazer": grupo },
          body: JSON.stringify({
            nome: nome.trim(),
            categoriaId: principal.categoriaId,
            subcategoriaId: principal.subcategoriaId,
            categorias: idsPares,
            variacoes: variacoesNovas,
            ...(cartaoId ? { cartaoId } : {}),
          }),
        });
        if (!res.ok) throw new Error((await lerErro(res)) || "Erro ao salvar fornecedor.");
      } else {
        const res = await fetch(`/api/fornecedores/${estado.fornecedor.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", "x-grupo-desfazer": grupo },
          body: JSON.stringify({
            nome: nome.trim(),
            categoriaId: principal.categoriaId,
            subcategoriaId: principal.subcategoriaId,
            categorias: idsPares,
            variacoesAdicionar: variacoesNovas,
            atualizarConfirmadas:
              perguntarRetroativo && pares.length === 1 ? atualizarConfirmadas : undefined,
          }),
        });
        if (!res.ok) throw new Error((await lerErro(res)) || "Erro ao salvar fornecedor.");
      }

      toast.success("Fornecedor salvo.");
      onSalvo();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : "Erro ao salvar fornecedor.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <ModalShell
      aberto={estado !== null}
      onOpenChange={(aberto) => {
        if (!aberto) onClose();
      }}
      titulo={estado?.modo === "editar" ? "Editar fornecedor" : "Novo fornecedor"}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={salvando}>
            Cancelar
          </Button>
          <Button onClick={salvar} disabled={!podeSalvar || salvando}>
            Salvar
          </Button>
        </>
      }
    >
      <div className="space-y-1">
        <Label className="text-sm">Nome</Label>
        <Input value={nome} onChange={(e) => setNome(e.target.value)} />
      </div>

      <div className="space-y-2">
        <Label className="text-sm">Categorias do fornecedor</Label>
        <p className="text-sm text-muted-foreground">
          Digite para buscar uma categoria/subcategoria que já existe — ou escreva um
          nome novo e ele será criado ao salvar. Maiúsculas, acentos e espaços não
          importam (PIX e Pix são a mesma categoria). A primeira linha (estrela) é a
          principal: é a que o app sugere automaticamente.
        </p>
        <datalist id="fornecedor-modal-categorias">
          {categorias.map((c) => (
            <option key={c.id} value={c.nome} />
          ))}
        </datalist>
        {pares.map((par, indice) => {
          const categoriaExistente = par.categoriaNome.trim()
            ? acharCategoria(par.categoriaNome, categorias)
            : undefined;
          const subsDaCategoria = categoriaExistente
            ? subcategorias.filter((s) => s.categoriaId === categoriaExistente.id)
            : [];
          const subExistente = categoriaExistente
            ? acharSubcategoria(par.subcategoriaNome, categoriaExistente.id, subcategorias)
            : undefined;
          const categoriaNova = par.categoriaNome.trim() !== "" && !categoriaExistente;
          const subNova = par.subcategoriaNome.trim() !== "" && !subExistente;
          const listaSubId = `fornecedor-modal-subs-${indice}`;

          return (
            <div key={indice} className="flex items-start gap-1">
              <div className="grid flex-1 grid-cols-2 gap-2">
                <div className="space-y-0.5">
                  <Input
                    value={par.categoriaNome}
                    onChange={(e) => atualizarPar(indice, { categoriaNome: e.target.value })}
                    placeholder="Categoria"
                    list="fornecedor-modal-categorias"
                  />
                  {categoriaNova ? (
                    <p className="text-sm text-muted-foreground">Nova categoria — será criada</p>
                  ) : null}
                </div>
                <div className="space-y-0.5">
                  <Input
                    value={par.subcategoriaNome}
                    onChange={(e) => atualizarPar(indice, { subcategoriaNome: e.target.value })}
                    placeholder="Subcategoria"
                    list={listaSubId}
                  />
                  <datalist id={listaSubId}>
                    {subsDaCategoria.map((s) => (
                      <option key={s.id} value={s.nome} />
                    ))}
                  </datalist>
                  {subNova ? (
                    <p className="text-sm text-muted-foreground">Nova subcategoria — será criada</p>
                  ) : null}
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title={indice === 0 ? "Principal" : "Tornar principal"}
                onClick={() => tornarPrincipal(indice)}
                disabled={indice === 0}
              >
                <Star className={indice === 0 ? "fill-current" : ""} />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title="Remover esta linha"
                onClick={() => removerPar(indice)}
                disabled={pares.length === 1}
              >
                <X />
              </Button>
            </div>
          );
        })}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setPares((lista) => [...lista, PAR_VAZIO])}
        >
          <Plus />
          Adicionar categoria
        </Button>
      </div>

      <div className="space-y-1.5">
        <Label className="text-sm">Variações de texto conhecidas</Label>
        <div className="flex flex-wrap gap-1.5">
          {variacoesExistentes.map((v) => (
            <span
              key={v.id}
              className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-sm"
            >
              {v.textoBruto}
              <button type="button" onClick={() => removerVariacaoExistente(v.id)}>
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          {variacoesNovas.map((v, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-sm"
            >
              {v}
              <button
                type="button"
                onClick={() => setVariacoesNovas((arr) => arr.filter((_, idx) => idx !== i))}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <Input
            value={novaVariacao}
            onChange={(e) => setNovaVariacao(e.target.value)}
            placeholder="Texto bruto do extrato"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                adicionarVariacao();
              }
            }}
          />
          <Button type="button" variant="outline" onClick={adicionarVariacao}>
            Adicionar
          </Button>
        </div>
      </div>

      {estado?.modo === "editar" ? (
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => onMesclar(estado.fornecedor)}>
            Mesclar com outro
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive"
            onClick={() => onExcluir(estado.fornecedor)}
          >
            Excluir fornecedor
          </Button>
        </div>
      ) : null}

      {perguntarRetroativo && pares.length === 1 ? (
        <label className="flex items-center gap-2 text-base">
          <Checkbox
            checked={atualizarConfirmadas}
            onCheckedChange={(v) => setAtualizarConfirmadas(Boolean(v))}
          />
          Atualizar também as transações já confirmadas desse fornecedor?
        </label>
      ) : null}
    </ModalShell>
  );
}
