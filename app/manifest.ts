import type { MetadataRoute } from "next";

/** Permite "Adicionar à Tela de Início" no celular e abrir como app (sem barra do navegador). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Gestão de Gastos",
    short_name: "Gastos",
    description: "Seus gastos, extratos e metas",
    start_url: "/",
    display: "standalone",
    background_color: "#F3F4F6",
    theme_color: "#0F3D30",
    lang: "pt-BR",
    icons: [
      { src: "/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icone-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
