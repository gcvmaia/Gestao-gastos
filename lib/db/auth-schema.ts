import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Banco "principal" (só login): tabelas do Better Auth + em qual banco ficam
 * os dados de cada usuário. Os gastos de cada pessoa ficam num banco separado
 * (ver lib/db/provisionar.ts), então ninguém enxerga os dados de outra pessoa.
 */
export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_id_idx").on(t.userId)]
);

export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp_ms" }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", { mode: "timestamp_ms" }),
    scope: text("scope"),
    password: text("password"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)]
);

export const verification = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }),
});

/** Onde ficam os dados de cada usuário (URL do banco dele). */
export const bancoUsuario = sqliteTable("banco_usuario", {
  userId: text("user_id").primaryKey(),
  url: text("url").notNull(),
  criadoEm: text("criado_em").notNull(),
});

/** Chaves do atalho do iPhone (guardamos só o hash). */
export const tokenAtalho = sqliteTable(
  "token_atalho",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    hash: text("hash").notNull().unique(),
    criadoEm: text("criado_em").notNull(),
    usadoEm: text("usado_em"),
  },
  (t) => [index("token_atalho_user_id_idx").on(t.userId)]
);

export const TABELAS_AUTH_SQL = [
  `CREATE TABLE IF NOT EXISTS user (id text PRIMARY KEY NOT NULL, name text NOT NULL, email text NOT NULL UNIQUE, email_verified integer DEFAULT 0 NOT NULL, image text, created_at integer NOT NULL, updated_at integer NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS session (id text PRIMARY KEY NOT NULL, expires_at integer NOT NULL, token text NOT NULL UNIQUE, created_at integer NOT NULL, updated_at integer NOT NULL, ip_address text, user_agent text, user_id text NOT NULL REFERENCES user(id) ON DELETE cascade)`,
  `CREATE INDEX IF NOT EXISTS session_user_id_idx ON session (user_id)`,
  `CREATE TABLE IF NOT EXISTS account (id text PRIMARY KEY NOT NULL, account_id text NOT NULL, provider_id text NOT NULL, user_id text NOT NULL REFERENCES user(id) ON DELETE cascade, access_token text, refresh_token text, id_token text, access_token_expires_at integer, refresh_token_expires_at integer, scope text, password text, created_at integer NOT NULL, updated_at integer NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS account_user_id_idx ON account (user_id)`,
  `CREATE TABLE IF NOT EXISTS verification (id text PRIMARY KEY NOT NULL, identifier text NOT NULL, value text NOT NULL, expires_at integer NOT NULL, created_at integer, updated_at integer)`,
  `CREATE TABLE IF NOT EXISTS banco_usuario (user_id text PRIMARY KEY NOT NULL, url text NOT NULL, criado_em text NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS token_atalho (id text PRIMARY KEY NOT NULL, user_id text NOT NULL, hash text NOT NULL UNIQUE, criado_em text NOT NULL, usado_em text)`,
  `CREATE INDEX IF NOT EXISTS token_atalho_user_id_idx ON token_atalho (user_id)`,
];
