import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AppPrincipal } from "@/components/shell/AppPrincipal";
import { auth, emailPermitido, loginAtivo } from "@/lib/auth/config";
import { principalPronto } from "@/lib/db/principal";

export const dynamic = "force-dynamic";

export default async function Home() {
  if (loginAtivo) {
    await principalPronto();
    const sessao = await auth().api.getSession({ headers: await headers() });
    if (!sessao) redirect("/login");
    if (!emailPermitido(sessao.user.email)) redirect("/login?erro=nao-permitido");
  }
  return <AppPrincipal comLogin={loginAtivo} />;
}
