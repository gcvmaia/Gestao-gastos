"use client";

import { Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/**
 * Envia o arquivo do app antigo (data/gestao-gastos.db) para a conta na nuvem.
 * Substitui os dados da conta; dá para desfazer com "Voltar".
 */
export function BotaoTrazerDados() {
  const input = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(arquivo: File) {
    const ok = window.confirm(
      "Isso substitui os dados desta conta pelos do arquivo escolhido. Continuar?"
    );
    if (!ok) return;
    setEnviando(true);
    try {
      const form = new FormData();
      form.append("arquivo", arquivo);
      const res = await fetch("/api/backup", { method: "POST", body: form });
      const corpo = await res.json();
      if (!res.ok) throw new Error(corpo?.erro ?? "Erro ao trazer os dados.");
      toast.success("Dados trazidos do app antigo.");
      window.location.reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao trazer os dados.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept=".db,.sqlite,application/octet-stream"
        className="hidden"
        onChange={(e) => {
          const arquivo = e.target.files?.[0];
          if (arquivo) enviar(arquivo);
          e.target.value = "";
        }}
      />
      <Button
        variant="ghost"
        size="sm"
        disabled={enviando}
        onClick={() => input.current?.click()}
        title="Enviar o arquivo data/gestao-gastos.db do app que roda no seu Mac"
      >
        <Upload />
        {enviando ? "Enviando..." : "Trazer dados do app antigo"}
      </Button>
    </>
  );
}
