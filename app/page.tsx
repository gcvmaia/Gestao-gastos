import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AppPrincipal } from "@/components/shell/AppPrincipal";
import { auth, emailPermitido, loginAtivo } from "@/lib/auth/config";
import { principalPronto } from "@/lib/db/principal";

export const dynamic = "force-dynamic";

export default async function Home() {
  if (!loginAtivo && process.env.VERCEL) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6 text-center text-base text-muted-foreground">
        O app ainda está sendo configurado. Volte em alguns minutos.
      </main>
    );
  }
  if (loginAtivo) {
    await principalPronto();
    const sessao = await auth().api.getSession({ headers: await headers() });
    if (!sessao) redirect("/login");
    if (!emailPermitido(sessao.user.email)) redirect("/login?erro=nao-permitido");
  }
  return <AppPrincipal comLogin={loginAtivo} />;
}
