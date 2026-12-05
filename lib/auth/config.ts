import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import * as authSchema from "@/lib/db/auth-schema";
import { bancoPrincipal } from "@/lib/db/principal";

/** Login só fica ligado com as credenciais do Google configuradas (na nuvem). */
export const loginAtivo = Boolean(
  process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.BETTER_AUTH_SECRET
);

/** EMAILS_PERMITIDOS="a@gmail.com,b@gmail.com" limita quem pode entrar. Vazio = qualquer conta Google. */
export function emailPermitido(email: string | null | undefined) {
  const lista = (process.env.EMAILS_PERMITIDOS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (lista.length === 0) return true;
  return Boolean(email && lista.includes(email.toLowerCase()));
}

declare global {
  var __auth__: ReturnType<typeof criarAuth> | undefined;
}

function criarAuth() {
  return betterAuth({
    database: drizzleAdapter(bancoPrincipal(), {
      provider: "sqlite",
      schema: authSchema,
    }),
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? "",
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        prompt: "select_account",
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 60, // 60 dias
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (u) => (emailPermitido(u.email) ? { data: u } : false),
        },
      },
    },
    plugins: [nextCookies()],
  });
}

export function auth() {
  return globalThis.__auth__ ?? (globalThis.__auth__ = criarAuth());
}
