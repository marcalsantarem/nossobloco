import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Nosso Bloco",
    short_name: "Nosso Bloco",
    description:
      "Bloco de notas privado e compartilhado em tempo real para duas pessoas.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#faf9f7",
    theme_color: "#faf9f7",
    lang: "pt-BR",
    categories: ["productivity", "utilities"],
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
