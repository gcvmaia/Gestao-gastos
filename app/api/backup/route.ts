import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { abrirBanco, db } from "@/lib/db/client";
import { comDesfazer, TABELAS } from "@/lib/db/desfazer";
import { rota } from "@/lib/rota";

/**
 * Traz os dados do app antigo (arquivo data/gestao-gastos.db do Mac) para a
 * conta logada. Substitui tudo o que a conta tem hoje; dá para desfazer com
 * o botão "Voltar".
 */
async function _POST(request: Request) {
  const form = await request.formData();
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return NextResponse.json({ erro: "Envie o arquivo .db do app antigo." }, { status: 400 });
  }
  if (arquivo.size > 50 * 1024 * 1024) {
    return NextResponse.json({ erro: "Arquivo grande demais (máx. 50 MB)." }, { status: 400 });
  }

  const temp = path.join(os.tmpdir(), `backup-${randomUUID()}.db`);
  fs.writeFileSync(temp, Buffer.from(await arquivo.arrayBuffer()));
  try {
    // Abre e atualiza o arquivo para o formato atual (migrações), depois copia.
    let origem;
    try {
      origem = await abrirBanco(`file:${temp}`);
    } catch {
      return NextResponse.json(
        { erro: "Esse arquivo não parece ser um banco do app (gestao-gastos.db)." },
        { status: 400 }
      );
    }
    const dados: { tabela: (typeof TABELAS)[number]["tabela"]; linhas: unknown[] }[] = [];
    for (const { tabela } of TABELAS) {
      dados.push({ tabela, linhas: await origem.select().from(tabela).all() });
    }

    let total = 0;
    await db.transaction(async (tx) => {
      for (const { tabela } of [...TABELAS].reverse()) {
        await tx.delete(tabela).run();
      }
      for (const { tabela, linhas } of dados) {
        for (let i = 0; i < linhas.length; i += 100) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await tx.insert(tabela).values(linhas.slice(i, i + 100) as any).run();
        }
        total += linhas.length;
      }
    });
    return NextResponse.json({ ok: true, linhas: total });
  } finally {
    globalThis.__bancos__?.delete(`file:${temp}`);
    fs.rmSync(temp, { force: true });
    fs.rmSync(`${temp}-wal`, { force: true });
    fs.rmSync(`${temp}-shm`, { force: true });
  }
}

export const POST = rota(comDesfazer("Trazer dados do app antigo", _POST));
