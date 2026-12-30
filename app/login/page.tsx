import { redirect } from "next/navigation";
import { loginAtivo } from "@/lib/auth/config";
import { BotaoEntrar } from "./BotaoEntrar";

export const dynamic = "force-dynamic";

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  if (!loginAtivo) redirect("/");
  const { erro } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-border-strong bg-surface-2 p-8 text-center shadow-sm">
        <div
          className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl text-xl font-bold text-white"
          style={{ backgroundColor: "#0F3D30" }}
        >
          R$
        </div>
        <h1 className="text-xl font-semibold">Gestão de Gastos</h1>
        <p className="mt-2 text-base text-muted-foreground">
          Entre com a sua conta Google. Cada pessoa vê só os próprios gastos.
        </p>
        {erro ? (
          <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
            {erro === "nao-permitido"
              ? "Esta conta não tem acesso ao app. Peça para ser adicionada."
              : "Não foi possível entrar. Tente de novo."}
          </p>
        ) : null}
        <div className="mt-6">
          <BotaoEntrar />
        </div>
      </div>
    </main>
  );
}
