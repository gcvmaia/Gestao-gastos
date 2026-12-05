import path from "node:path";
import fs from "node:fs";
import { AsyncLocalStorage } from "node:async_hooks";
import { createClient } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import * as schema from "./schema";
import { seed } from "./seed";

/**
 * Conexão com o banco de dados de gastos.
 *
 * Cada usuário tem o próprio banco (SQLite local em `data/` ou Turso na
 * nuvem). As rotas usam o `db` exportado aqui sem saber de qual usuário é:
 * `rota()` (lib/rota.ts) descobre quem está logado, abre o banco dele e roda
 * o handler dentro de `comBanco(...)`; o `db` só repassa as chamadas para o
 * banco do contexto atual.
 */

export type Banco = LibSQLDatabase<typeof schema>;

const contexto = new AsyncLocalStorage<Banco>();

declare global {
  var __bancos__: Map<string, Promise<Banco>> | undefined;
}
const bancos: Map<string, Promise<Banco>> =
  globalThis.__bancos__ ?? (globalThis.__bancos__ = new Map());

export function caminhoLocal(relativo: string) {
  return `file:${path.join(/*turbopackIgnore: true*/ process.cwd(), relativo)}`;
}

/** Abre (e migra/semeia na primeira vez) um banco de gastos. Reaproveita a conexão. */
export function abrirBanco(url: string, authToken?: string): Promise<Banco> {
  let pronto = bancos.get(url);
  if (!pronto) {
    pronto = (async () => {
      if (url.startsWith("file:")) {
        fs.mkdirSync(path.dirname(url.slice("file:".length)), { recursive: true });
      }
      const client = createClient({ url, authToken });
      if (url.startsWith("file:")) {
        await client.execute("PRAGMA journal_mode = WAL");
        await client.execute("PRAGMA foreign_keys = ON");
      }
      const banco = drizzle(client, { schema });
      await migrate(banco, {
        migrationsFolder: path.join(/*turbopackIgnore: true*/ process.cwd(), "drizzle"),
      });
      await seed(banco);
      return banco;
    })();
    // Se falhar (rede, token), tenta de novo na próxima requisição.
    pronto.catch(() => bancos.delete(url));
    bancos.set(url, pronto);
  }
  return pronto;
}

/** Roda `fn` com `db` apontando para `banco`. */
export function comBanco<T>(banco: Banco, fn: () => Promise<T>): Promise<T> {
  return contexto.run(banco, fn);
}

export function bancoAtual(): Banco {
  const banco = contexto.getStore();
  if (!banco) {
    throw new Error(
      "Banco de dados acessado fora de uma rota. Envolva o handler com rota()."
    );
  }
  return banco;
}

/** Banco do usuário da requisição atual. */
export const db: Banco = new Proxy({} as Banco, {
  get(_alvo, prop) {
    const banco = bancoAtual();
    const valor = Reflect.get(banco, prop, banco);
    return typeof valor === "function" ? valor.bind(banco) : valor;
  },
});
