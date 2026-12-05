import { createClient } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import fs from "node:fs";
import path from "node:path";
import * as authSchema from "./auth-schema";

/**
 * Banco "principal": só login (Better Auth) e o endereço do banco de cada
 * usuário. Na nuvem: AUTH_DATABASE_URL + AUTH_DATABASE_TOKEN (Turso).
 * Sem essas variáveis: arquivo local data/auth.db.
 */
export type BancoPrincipal = LibSQLDatabase<typeof authSchema>;

declare global {
  var __principal__: { banco: BancoPrincipal; pronto: Promise<void> } | undefined;
}

function criar() {
  const url =
    process.env.AUTH_DATABASE_URL ?? `file:${path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "auth.db")}`;
  if (url.startsWith("file:")) {
    fs.mkdirSync(path.dirname(url.slice("file:".length)), { recursive: true });
  }
  const client = createClient({ url, authToken: process.env.AUTH_DATABASE_TOKEN ?? process.env.TURSO_GROUP_TOKEN });
  const banco = drizzle(client, { schema: authSchema });
  const pronto = (async () => {
    for (const sql of authSchema.TABELAS_AUTH_SQL) await client.execute(sql);
  })();
  pronto.catch(() => {
    globalThis.__principal__ = undefined;
  });
  return { banco, pronto };
}

const atual = () => globalThis.__principal__ ?? (globalThis.__principal__ = criar());

/** Instância (as tabelas podem ainda estar sendo criadas — use `principalPronto()` antes). */
export function bancoPrincipal(): BancoPrincipal {
  return atual().banco;
}

export async function principalPronto(): Promise<BancoPrincipal> {
  const { banco, pronto } = atual();
  await pronto;
  return banco;
}
