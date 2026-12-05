import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Esconde o botão "N" do Next.js que aparece no canto durante o desenvolvimento.
  devIndicators: false,
  // As migrações do banco são lidas em tempo de execução: precisam ir junto no deploy.
  outputFileTracingIncludes: {
    "/**": ["./drizzle/**/*"],
  },
  serverExternalPackages: ["@libsql/client", "libsql"],
};

export default nextConfig;
