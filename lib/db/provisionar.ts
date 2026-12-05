import { eq } from "drizzle-orm";
import { abrirBanco, caminhoLocal, type Banco } from "./client";
import { bancoUsuario } from "./auth-schema";
import { principalPronto } from "./principal";

/**
 * Descobre (ou cria, no primeiro acesso) o banco de gastos de um usuário.
 *
 * Na nuvem (TURSO_PLATFORM_TOKEN + TURSO_ORG definidos), cria um banco Turso
 * só dele no grupo TURSO_GROUP (padrão "default") e acessa com o token do
 * grupo (TURSO_GROUP_TOKEN). Sem isso, usa um arquivo local por usuário.
 */
export async function bancoDoUsuario(userId: string): Promise<Banco> {
  const principal = await principalPronto();
  const registro = await principal
    .select()
    .from(bancoUsuario)
    .where(eq(bancoUsuario.userId, userId))
    .get();

  let url = registro?.url;
  if (!url) {
    url = await criarBancoDoUsuario(userId);
    await principal
      .insert(bancoUsuario)
      .values({ userId, url, criadoEm: new Date().toISOString() })
      .onConflictDoNothing()
      .run();
  }
  return abrirBanco(url, url.startsWith("file:") ? undefined : process.env.TURSO_GROUP_TOKEN);
}

function nomeDoBanco(userId: string) {
  const limpo = userId.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24);
  return `gastos-${limpo}`;
}

async function criarBancoDoUsuario(userId: string): Promise<string> {
  const token = process.env.TURSO_PLATFORM_TOKEN;
  const org = process.env.TURSO_ORG;
  if (!token || !org) {
    return caminhoLocal(`data/usuarios/${nomeDoBanco(userId)}.db`);
  }

  const nome = nomeDoBanco(userId);
  const res = await fetch(`https://api.turso.tech/v1/organizations/${org}/databases`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ name: nome, group: process.env.TURSO_GROUP ?? "default" }),
  });

  if (res.status === 409) {
    // Já existe (ex.: tentativa anterior que caiu no meio): busca o endereço.
    const existente = await fetch(
      `https://api.turso.tech/v1/organizations/${org}/databases/${nome}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const corpo = await existente.json();
    return `libsql://${corpo.database.Hostname}`;
  }
  if (!res.ok) {
    throw new Error(`Turso recusou a criação do banco (${res.status}): ${await res.text()}`);
  }
  const corpo = await res.json();
  return `libsql://${corpo.database.Hostname}`;
}
