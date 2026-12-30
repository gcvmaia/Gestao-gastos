import { sql } from "drizzle-orm";
import {
  integer,
  real,
  sqliteTable,
  text,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const categorias = sqliteTable("categorias", {
  id: text("id").primaryKey(),
  nome: text("nome").notNull(),
  cor: text("cor").notNull(),
  protegida: integer("protegida", { mode: "boolean" })
    .notNull()
    .default(false),
});

export const subcategorias = sqliteTable(
  "subcategorias",
  {
    id: text("id").primaryKey(),
    categoriaId: text("categoria_id")
      .notNull()
      .references(() => categorias.id),
    nome: text("nome").notNull(),
    icone: text("icone").notNull(),
    protegida: integer("protegida", { mode: "boolean" })
      .notNull()
      .default(false),
  },
  (table) => [index("subcategorias_categoria_id_idx").on(table.categoriaId)]
);

export const fornecedores = sqliteTable("fornecedores", {
  id: text("id").primaryKey(),
  nome: text("nome").notNull(),
  categoriaId: text("categoria_id").references(() => categorias.id),
  subcategoriaId: text("subcategoria_id").references(() => subcategorias.id),
});

export const fornecedorVariacoes = sqliteTable(
  "fornecedor_variacoes",
  {
    id: text("id").primaryKey(),
    fornecedorId: text("fornecedor_id")
      .notNull()
      .references(() => fornecedores.id, { onDelete: "cascade" }),
    textoBruto: text("texto_bruto").notNull(),
  },
  (table) => [
    index("fornecedor_variacoes_fornecedor_id_idx").on(table.fornecedorId),
  ]
);

// Um fornecedor pode ter várias combinações categoria/subcategoria. As colunas
// categoria_id/subcategoria_id de `fornecedores` guardam a combinação
// "principal" (usada nas sugestões automáticas); esta tabela guarda todas.
export const fornecedorCategorias = sqliteTable(
  "fornecedor_categorias",
  {
    id: text("id").primaryKey(),
    fornecedorId: text("fornecedor_id")
      .notNull()
      .references(() => fornecedores.id, { onDelete: "cascade" }),
    categoriaId: text("categoria_id")
      .notNull()
      .references(() => categorias.id, { onDelete: "cascade" }),
    subcategoriaId: text("subcategoria_id")
      .notNull()
      .references(() => subcategorias.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("fornecedor_categorias_fornecedor_id_idx").on(table.fornecedorId),
    uniqueIndex("fornecedor_categorias_fornecedor_subcategoria_idx").on(
      table.fornecedorId,
      table.subcategoriaId
    ),
  ]
);

export const extratoImportacoes = sqliteTable("extrato_importacoes", {
  id: text("id").primaryKey(),
  nomeArquivo: text("nome_arquivo").notNull(),
  identificadorArquivo: text("identificador_arquivo").notNull(),
  dataImportacao: text("data_importacao")
    .notNull()
    .default(sql`(current_timestamp)`),
  quantidadeTransacoes: integer("quantidade_transacoes").notNull(),
});

export const STATUS_TRANSACAO = ["pendente", "sugerida", "confirmada"] as const;
export type StatusTransacao = (typeof STATUS_TRANSACAO)[number];

export const ORIGEM_SUGESTAO = ["exata", "parcial"] as const;
export type OrigemSugestao = (typeof ORIGEM_SUGESTAO)[number];

/** De onde veio o lançamento: importação de extrato ou lançado à mão (app/atalho do celular). */
export const ORIGEM_LANCAMENTO = ["extrato", "manual"] as const;
export type OrigemLancamento = (typeof ORIGEM_LANCAMENTO)[number];

/**
 * Conciliação entre o que foi lançado à mão e o extrato importado:
 * - "novo": veio no extrato e não batia com nada lançado à mão (revisar);
 * - "sem_extrato": lançado à mão e não achado no extrato do período (revisar);
 * - "revisado": já revisado pelo usuário (não volta a ser destacado);
 * - null: nada a revisar.
 */
export const REVISAO_CONCILIACAO = ["novo", "sem_extrato", "revisado"] as const;
export type RevisaoConciliacao = (typeof REVISAO_CONCILIACAO)[number];

export const extratoTransacoes = sqliteTable(
  "extrato_transacoes",
  {
    id: text("id").primaryKey(),
    // null = lançamento manual ainda não casado com nenhum extrato.
    importacaoId: text("importacao_id").references(
      () => extratoImportacoes.id,
      { onDelete: "cascade" }
    ),
    data: text("data").notNull(),
    descricaoBruta: text("descricao_bruta").notNull(),
    valor: real("valor").notNull(),
    fornecedorId: text("fornecedor_id").references(() => fornecedores.id),
    categoriaId: text("categoria_id").references(() => categorias.id),
    subcategoriaId: text("subcategoria_id").references(
      () => subcategorias.id
    ),
    status: text("status", { enum: STATUS_TRANSACAO })
      .notNull()
      .default("pendente"),
    origemSugestao: text("origem_sugestao", { enum: ORIGEM_SUGESTAO }),
    possivelDuplicado: integer("possivel_duplicado", { mode: "boolean" })
      .notNull()
      .default(false),
    moedaOriginal: text("moeda_original"),
    valorOriginal: real("valor_original"),
    cotacaoUsada: real("cotacao_usada"),
    origem: text("origem", { enum: ORIGEM_LANCAMENTO }).notNull().default("extrato"),
    revisao: text("revisao", { enum: REVISAO_CONCILIACAO }),
    /** Quando foi lançado à mão (ISO). */
    lancadoEm: text("lancado_em"),
    cartaoId: text("cartao_id"),
    /** Parcela ou gasto fixo que gerou este lançamento, e qual das vezes (1, 2, 3...). */
    recorrenciaId: text("recorrencia_id"),
    parcelaNumero: integer("parcela_numero"),
  },
  (table) => [
    index("extrato_transacoes_importacao_id_idx").on(table.importacaoId),
    index("extrato_transacoes_status_idx").on(table.status),
    index("extrato_transacoes_fornecedor_id_idx").on(table.fornecedorId),
    index("extrato_transacoes_categoria_id_idx").on(table.categoriaId),
  ]
);

/**
 * Metas opcionais.
 * - tipo "gasto": limite de gasto (geral, de uma categoria ou de uma subcategoria);
 * - tipo "poupanca": quanto o usuário quer guardar (sempre geral).
 * - periodo "mensal": vale todo mês; "pontual": entre dataInicio e dataFim (ex.: próxima semana).
 */
export const metas = sqliteTable(
  "metas",
  {
    id: text("id").primaryKey(),
    tipo: text("tipo", { enum: ["gasto", "poupanca"] }).notNull().default("gasto"),
    categoriaId: text("categoria_id").references(() => categorias.id, {
      onDelete: "cascade",
    }),
    subcategoriaId: text("subcategoria_id").references(() => subcategorias.id, {
      onDelete: "cascade",
    }),
    valor: real("valor").notNull(),
    periodo: text("periodo", { enum: ["mensal", "pontual"] }).notNull().default("mensal"),
    dataInicio: text("data_inicio"),
    dataFim: text("data_fim"),
    nome: text("nome"),
  },
  (table) => [index("metas_categoria_id_idx").on(table.categoriaId)]
);

export const cartoes = sqliteTable("cartoes", {
  id: text("id").primaryKey(),
  nome: text("nome").notNull(),
  tipo: text("tipo", { enum: ["credito", "debito"] }).notNull().default("credito"),
  criadoEm: text("criado_em").notNull(),
});

/** Em quais cartões o fornecedor aparece. Sem nenhuma linha, aparece em todos. */
export const fornecedorCartoes = sqliteTable(
  "fornecedor_cartoes",
  {
    id: text("id").primaryKey(),
    fornecedorId: text("fornecedor_id").notNull(),
    cartaoId: text("cartao_id").notNull(),
  },
  (table) => [uniqueIndex("fornecedor_cartoes_par_idx").on(table.fornecedorId, table.cartaoId)]
);

/**
 * Compras parceladas e gastos fixos. Cada vez só vira lançamento quando a data
 * chega (lib/recorrencias.ts), então nada do futuro entra no Extrato.
 * `valor`: parcelado = total da compra; fixo = valor por mês. `meses` null = para sempre.
 */
export const recorrencias = sqliteTable("recorrencias", {
  id: text("id").primaryKey(),
  tipo: text("tipo", { enum: ["parcela", "fixo"] }).notNull(),
  fornecedorId: text("fornecedor_id"),
  fornecedorNome: text("fornecedor_nome").notNull(),
  categoriaId: text("categoria_id"),
  subcategoriaId: text("subcategoria_id"),
  cartaoId: text("cartao_id"),
  valor: real("valor").notNull(),
  meses: integer("meses"),
  primeiraData: text("primeira_data").notNull(),
  geradas: integer("geradas").notNull().default(0),
  criadoEm: text("criado_em").notNull(),
});

/** Histórico do botão "Voltar": foto (JSON) das tabelas antes de cada ação. */
export const desfazer = sqliteTable("desfazer", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  rotulo: text("rotulo").notNull(),
  grupo: text("grupo"),
  foto: text("foto").notNull(),
  criadoEm: text("criado_em").notNull(),
});
