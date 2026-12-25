import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Yaman Gençlik | English Studio",
    short_name: "YamanEng",
    description:
      "Yaman Dede İmam Hatip Ortaokulu 5. sınıf öğrencileri için etkileşimli İngilizce kelime ve grammar oyunları.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F6F3EA",
    theme_color: "#202020",
    lang: "tr",
    icons: [
      {
        src: "/pwa-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa-maskable-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
