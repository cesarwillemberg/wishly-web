import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Wishly",
    short_name: "Wishly",
    description: "Suas listas de desejos, com foto e preço da loja.",
    lang: "pt-BR",
    id: "/",
    start_url: "/",
    scope: "/",
    share_target: {
      action: "/compartilhar",
      method: "GET",
      params: { title: "title", text: "text", url: "url" },
    },
    display: "standalone",
    background_color: "#F3EEE6",
    theme_color: "#241C17",
    icons: [
      { src: "/icons/icon-192.png?v=2", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png?v=2", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-192.png?v=2",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-maskable-512.png?v=2",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
