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

export const extratoTransacoes = sqliteTable(
  "extrato_transacoes",
  {
    id: text("id").primaryKey(),
    importacaoId: text("importacao_id")
      .notNull()
      .references(() => extratoImportacoes.id, { onDelete: "cascade" }),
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
