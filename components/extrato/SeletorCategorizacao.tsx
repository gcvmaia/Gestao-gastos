"use client";

import { useCategorias } from "@/components/shared/CategoriasProvider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { chaveNome } from "@/lib/nome";
import type { FornecedorComCategorias } from "@/lib/types";

export type ValorCategorizacao = {
  fornecedorNome: string;
  /** null = fornecedor novo, ainda não existe no catálogo (será criado ao aplicar). */
  fornecedorIdExistente: string | null;
  categoriaId: string;
  subcategoriaId: string;
};

export const CATEGORIZACAO_VAZIA: ValorCategorizacao = {
  fornecedorNome: "",
  fornecedorIdExistente: null,
  categoriaId: "",
  subcategoriaId: "",
};

/**
 * Fornecedor (autocomplete existente-ou-novo) + Categoria/Subcategoria em
 * cascata, auto-preenchidos a partir do fornecedor escolhido — sempre
 * editável. Reusado pelo painel de categorização em massa e pelo modal de
 * edição individual (ver telas/interface-extrato.md).
 */
export function SeletorCategorizacao({
  valor,
  onChange,
  fornecedores,
  idPrefixo,
  nomeSugerido = null,
}: {
  valor: ValorCategorizacao;
  onChange: (valor: ValorCategorizacao) => void;
  fornecedores: FornecedorComCategorias[];
  idPrefixo: string;
  /** Nome de fornecedor sugerido a partir da descrição do extrato (aparece quando o campo está vazio). */
  nomeSugerido?: string | null;
}) {
  const { categorias, subcategorias } = useCategorias();
  const subcategoriasDaCategoria = subcategorias.filter(
    (s) => s.categoriaId === valor.categoriaId
  );

  function alterarNomeFornecedor(nome: string) {
    const existente = fornecedores.find(
      (f) => chaveNome(f.nome) === chaveNome(nome)
    );
    onChange({
      fornecedorNome: nome,
      fornecedorIdExistente: existente?.id ?? null,
      categoriaId: existente?.categoriaId ?? valor.categoriaId,
      subcategoriaId: existente?.subcategoriaId ?? valor.subcategoriaId,
    });
  }

  const datalistId = `${idPrefixo}-fornecedores`;

  const fornecedorSelecionado = valor.fornecedorIdExistente
    ? fornecedores.find((f) => f.id === valor.fornecedorIdExistente)
    : undefined;
  const combinacoes = fornecedorSelecionado?.categorias ?? [];

  return (
    <div className="space-y-2">
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="space-y-1">
        <Label className="text-sm">Fornecedor</Label>
        <Input
          value={valor.fornecedorNome}
          onChange={(e) => alterarNomeFornecedor(e.target.value)}
          placeholder="Nome existente ou novo"
          list={datalistId}
        />
        <datalist id={datalistId}>
          {fornecedores.map((f) => (
            <option key={f.id} value={f.nome} />
          ))}
        </datalist>
        {nomeSugerido && valor.fornecedorNome.trim() === "" ? (
          <button
            type="button"
            onClick={() => alterarNomeFornecedor(nomeSugerido)}
            className="text-sm text-muted-foreground underline-offset-2 hover:underline"
          >
            Sugestão: <span className="font-medium">{nomeSugerido}</span>
          </button>
        ) : null}
      </div>

      <div className="space-y-1">
        <Label className="text-sm">Categoria</Label>
        <Select
          items={Object.fromEntries(categorias.map((c) => [c.id, c.nome]))}
          value={valor.categoriaId || null}
          onValueChange={(categoriaId) =>
            onChange({
              ...valor,
              categoriaId: (categoriaId as string) ?? "",
              subcategoriaId: "",
            })
          }
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Selecione" />
          </SelectTrigger>
          <SelectContent>
            {categorias.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.nome}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <Label className="text-sm">Subcategoria</Label>
        <Select
          items={Object.fromEntries(subcategoriasDaCategoria.map((s) => [s.id, s.nome]))}
          value={valor.subcategoriaId || null}
          onValueChange={(subcategoriaId) =>
            onChange({ ...valor, subcategoriaId: (subcategoriaId as string) ?? "" })
          }
          disabled={!valor.categoriaId}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Selecione" />
          </SelectTrigger>
          <SelectContent>
            {subcategoriasDaCategoria.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.nome}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
    {combinacoes.length > 1 ? (
      <div className="flex flex-wrap items-center gap-1.5 text-base">
        <span className="text-muted-foreground">Categorias deste fornecedor:</span>
        {combinacoes.map((c) => {
          const cat = categorias.find((x) => x.id === c.categoriaId);
          const sub = subcategorias.find((x) => x.id === c.subcategoriaId);
          if (!cat || !sub) return null;
          const ativa =
            valor.categoriaId === c.categoriaId &&
            valor.subcategoriaId === c.subcategoriaId;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() =>
                onChange({
                  ...valor,
                  categoriaId: c.categoriaId,
                  subcategoriaId: c.subcategoriaId,
                })
              }
              className={
                "rounded-full border px-2.5 py-0.5 " +
                (ativa
                  ? "border-foreground bg-muted font-medium"
                  : "border-border-strong hover:bg-muted")
              }
            >
              {cat.nome} · {sub.nome}
            </button>
          );
        })}
      </div>
    ) : null}
    </div>
  );
}
