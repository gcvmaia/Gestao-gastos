"use client";

import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useCategorias } from "@/components/shared/CategoriasProvider";
import { useCartoes } from "@/components/shared/CartoesProvider";
import { Button } from "@/components/ui/button";
import { CartaoDoTopo } from "./CartaoDoTopo";
import { CartoesSecao } from "./CartoesSecao";
import { SincronizarModal } from "./SincronizarModal";
import type { FornecedorComVariacoes } from "@/lib/types";
import { ArvoreCategorias } from "./ArvoreCategorias";
import { CategoriaModal, type EstadoModalCategoria } from "./CategoriaModal";
import { ExcluirCategoriaModal, type AlvoExclusao } from "./ExcluirCategoriaModal";
import { ExcluirFornecedorModal } from "./ExcluirFornecedorModal";
import { FornecedorModal, type EstadoModalFornecedor } from "./FornecedorModal";
import { MesclarFornecedoresModal } from "./MesclarFornecedoresModal";
import { SubcategoriaModal, type EstadoModalSubcategoria } from "./SubcategoriaModal";
import { TabelaFornecedores } from "./TabelaFornecedores";

export function CategorizacaoScreen() {
  const { categorias, subcategorias, recarregar } = useCategorias();
  const [fornecedores, setFornecedores] = useState<FornecedorComVariacoes[]>([]);
  const [busca, setBusca] = useState("");
  const { cartoes, cartaoId } = useCartoes();
  const [sincronizando, setSincronizando] = useState(false);

  const [modalCategoria, setModalCategoria] = useState<EstadoModalCategoria>(null);
  const [modalSubcategoria, setModalSubcategoria] = useState<EstadoModalSubcategoria>(null);
  const [alvoExclusao, setAlvoExclusao] = useState<AlvoExclusao>(null);
  const [modalFornecedor, setModalFornecedor] = useState<EstadoModalFornecedor>(null);
  const [fornecedorParaMesclar, setFornecedorParaMesclar] =
    useState<FornecedorComVariacoes | null>(null);
  const [fornecedorParaExcluir, setFornecedorParaExcluir] =
    useState<FornecedorComVariacoes | null>(null);

  async function carregarFornecedores() {
    const params = new URLSearchParams();
    if (busca) params.set("q", busca);
    if (cartaoId) params.set("cartaoId", cartaoId);
    const res = await fetch(`/api/fornecedores?${params}`);
    setFornecedores(await res.json());
  }

  useEffect(() => {
    carregarFornecedores();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busca, cartaoId]);

  return (
    <div>
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-semibold">Categorização</h1>
        <Button
          size="icon"
          aria-label="Novo fornecedor"
          onClick={() => setModalFornecedor({ modo: "novo" })}
        >
          <Plus className="size-5" />
        </Button>
      </div>

      <div className="mt-3">
        <CartaoDoTopo />
      </div>

      <TabelaFornecedores
        fornecedores={fornecedores}
        busca={busca}
        onBuscaChange={setBusca}
        onEditar={(f) => setModalFornecedor({ modo: "editar", fornecedor: f })}
        onSincronizar={cartoes.length > 1 ? () => setSincronizando(true) : undefined}
      />

      <div className="mt-8">
        <ArvoreCategorias
          categorias={categorias}
          subcategorias={subcategorias}
          onNovaCategoria={() => setModalCategoria({ modo: "novo" })}
          onEditarCategoria={(c) => setModalCategoria({ modo: "editar", categoria: c })}
          onExcluirCategoria={(c) =>
            setAlvoExclusao({ tipo: "categoria", id: c.id, nome: c.nome })
          }
          onNovaSubcategoria={(categoriaId) =>
            setModalSubcategoria({ modo: "novo", categoriaId })
          }
          onEditarSubcategoria={(s) =>
            setModalSubcategoria({ modo: "editar", subcategoria: s })
          }
          onExcluirSubcategoria={(s) =>
            setAlvoExclusao({ tipo: "subcategoria", id: s.id, nome: s.nome })
          }
        />
      </div>

      <CartoesSecao onAlterado={carregarFornecedores} />

      <SincronizarModal
        aberto={sincronizando}
        onClose={() => setSincronizando(false)}
        onSalvo={carregarFornecedores}
      />

      <CategoriaModal
        estado={modalCategoria}
        onClose={() => setModalCategoria(null)}
        onSalvo={recarregar}
      />
      <SubcategoriaModal
        estado={modalSubcategoria}
        onClose={() => setModalSubcategoria(null)}
        onSalvo={recarregar}
      />
      <ExcluirCategoriaModal
        alvo={alvoExclusao}
        onClose={() => setAlvoExclusao(null)}
        onExcluido={() => {
          recarregar();
          carregarFornecedores();
        }}
      />

      <FornecedorModal
        estado={modalFornecedor}
        onClose={() => setModalFornecedor(null)}
        onSalvo={carregarFornecedores}
        onMesclar={(f) => {
          setModalFornecedor(null);
          setFornecedorParaMesclar(f);
        }}
        onExcluir={(f) => {
          setModalFornecedor(null);
          setFornecedorParaExcluir(f);
        }}
      />
      <MesclarFornecedoresModal
        principal={fornecedorParaMesclar}
        fornecedores={fornecedores}
        onClose={() => setFornecedorParaMesclar(null)}
        onMesclado={carregarFornecedores}
      />
      <ExcluirFornecedorModal
        fornecedor={fornecedorParaExcluir}
        onClose={() => setFornecedorParaExcluir(null)}
        onExcluido={carregarFornecedores}
      />
    </div>
  );
}
