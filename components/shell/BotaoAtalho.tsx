"use client";

import { Copy, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ModalShell } from "@/components/shared/ModalShell";
import { Button } from "@/components/ui/button";

type Info = { criadoEm: string; usadoEm: string | null } | null;

const formatadorData = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

async function copiar(texto: string, rotulo: string) {
  try {
    await navigator.clipboard.writeText(texto);
    toast.success(`${rotulo} copiado.`);
  } catch {
    toast.error("Não consegui copiar. Selecione o texto e copie à mão.");
  }
}

/** Gera a chave que o atalho do iPhone usa para lançar gastos nesta conta. */
export function BotaoAtalho() {
  const [aberto, setAberto] = useState(false);
  const [info, setInfo] = useState<Info>(null);
  const [chave, setChave] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);
  const endereco = typeof window !== "undefined" ? window.location.origin : "";

  useEffect(() => {
    if (!aberto) return;
    fetch("/api/atalho/chave")
      .then((r) => r.json())
      .then((d) => setInfo(d.chave ?? null))
      .catch(() => setInfo(null));
  }, [aberto]);

  async function gerar() {
    setGerando(true);
    try {
      const res = await fetch("/api/atalho/chave", { method: "POST" });
      const corpo = await res.json();
      if (!res.ok) throw new Error();
      setChave(corpo.chave);
      setInfo({ criadoEm: new Date().toISOString(), usadoEm: null });
    } catch {
      toast.error("Não foi possível gerar a chave.");
    } finally {
      setGerando(false);
    }
  }

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setAberto(true)}>
        <Smartphone />
        Atalho do iPhone
      </Button>
      <ModalShell
        aberto={aberto}
        onOpenChange={(a) => {
          setAberto(a);
          if (!a) setChave(null);
        }}
        titulo="Atalho do iPhone"
        descricao="O atalho lança gastos nesta conta usando uma chave própria. Cole a chave e o endereço abaixo quando montar o atalho."
        footer={
          <Button variant="outline" onClick={() => setAberto(false)}>
            Fechar
          </Button>
        }
      >
        <div className="space-y-1">
          <p className="text-sm font-medium">Endereço do app</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 truncate rounded-lg bg-muted px-3 py-2 text-sm">{endereco}</code>
            <Button variant="outline" size="sm" onClick={() => copiar(endereco, "Endereço")}>
              <Copy />
              Copiar
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium">Chave do atalho</p>
          {chave ? (
            <>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded-lg bg-amber-50 px-3 py-2 text-sm">{chave}</code>
                <Button size="sm" onClick={() => copiar(chave, "Chave")}>
                  <Copy />
                  Copiar
                </Button>
              </div>
              <p className="text-sm text-amber-800">
                Copie agora: por segurança, ela não aparece de novo. Se perder, é só gerar outra.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                {info
                  ? `Chave criada em ${formatadorData.format(new Date(info.criadoEm))}${
                      info.usadoEm
                        ? `, último uso em ${formatadorData.format(new Date(info.usadoEm))}`
                        : ", ainda não usada"
                    }. Gerar uma nova faz a atual parar de funcionar.`
                  : "Nenhuma chave ainda."}
              </p>
              <Button onClick={gerar} disabled={gerando}>
                {gerando ? "Gerando..." : info ? "Gerar nova chave" : "Gerar chave"}
              </Button>
            </>
          )}
        </div>
      </ModalShell>
    </>
  );
}
