"use client";

import { CategoriaBadge } from "@/components/shared/CategoriaBadge";
import { useCategorias } from "@/components/shared/CategoriasProvider";
import { BotaoLixeira } from "@/components/shared/BotaoLixeira";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FornecedorComVariacoes } from "@/lib/types";

export function TabelaFornecedores({
  fornecedores,
  busca,
  onBuscaChange,
  onNovo,
  onEditar,
  onMesclar,
  onExcluir,
}: {
  fornecedores: FornecedorComVariacoes[];
  busca: string;
  onBuscaChange: (busca: string) => void;
  onNovo: () => void;
  onEditar: (fornecedor: FornecedorComVariacoes) => void;
  onMesclar: (fornecedor: FornecedorComVariacoes) => void;
  onExcluir: (fornecedor: FornecedorComVariacoes) => void;
}) {
  const { categorias, subcategorias } = useCategorias();

  return (
    <div className="mt-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-muted-foreground">Fornecedores</h2>
        <div className="flex items-center gap-2">
          <Input
            placeholder="Buscar fornecedor..."
            value={busca}
            onChange={(e) => onBuscaChange(e.target.value)}
            className="h-9 w-60 text-base"
          />
          <Button size="sm" className="h-9 gap-1" onClick={onNovo}>
            + Novo fornecedor
          </Button>
        </div>
      </div>

      {fornecedores.length === 0 ? (
        <div className="rounded-xl border border-border-strong bg-surface-2 py-10 text-center text-base text-muted-foreground">
          {busca
            ? "Nenhum fornecedor encontrado"
            : "Nenhum fornecedor ainda — crie um aqui ou categorize uma transação no Extrato."}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border-strong bg-surface-2">
          <table className="w-full text-base">
            <thead>
              <tr className="border-b border-border-strong text-left text-sm text-muted-foreground">
                <th className="px-3 py-2 font-medium">Nome</th>
                <th className="px-3 py-2 font-medium">Categorias</th>
                <th className="px-3 py-2 font-medium">Transações</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {fornecedores.map((f) => {
                const combinacoes =
                  f.categorias.length > 0
                    ? f.categorias
                    : f.categoriaId && f.subcategoriaId
                      ? [{ id: "principal", categoriaId: f.categoriaId, subcategoriaId: f.subcategoriaId }]
                      : [];
                return (
                  <tr
                    key={f.id}
                    onClick={() => onEditar(f)}
                    className="cursor-pointer border-b border-border-strong last:border-0 hover:bg-muted/50"
                  >
                    <td className="px-3 py-2">{f.nome}</td>
                    <td className="px-3 py-2">
                      {combinacoes.length === 0 ? (
                        <CategoriaBadge categoria={null} subcategoria={null} />
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {combinacoes.map((c) => (
                            <CategoriaBadge
                              key={c.id}
                              categoria={categorias.find((x) => x.id === c.categoriaId) ?? null}
                              subcategoria={subcategorias.find((x) => x.id === c.subcategoriaId) ?? null}
                            />
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2">{f.transacoesVinculadas}</td>
                    <td className="px-3 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => onMesclar(f)}>
                          Mesclar
                        </Button>
                        <BotaoLixeira onClick={() => onExcluir(f)} rotulo="Excluir fornecedor" />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
