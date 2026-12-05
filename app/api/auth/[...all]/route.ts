import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth/config";
import { principalPronto } from "@/lib/db/principal";

async function handler(request: Request) {
  await principalPronto();
  const h = toNextJsHandler(auth());
  return request.method === "GET" ? h.GET(request) : h.POST(request);
}

export { handler as GET, handler as POST };
