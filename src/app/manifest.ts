import type { MetadataRoute } from "next";

// Permite instalar la página como acceso directo en el celular.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mina Gestor · Carbotrans",
    short_name: "Mina Gestor",
    description: "Producción, acopio, personal y regalías de las minas de Carbotrans.",
    start_url: "/tablero",
    display: "standalone",
    background_color: "#f6f5f2",
    theme_color: "#1c1917",
    lang: "es-CO",
    icons: [
      { src: "/marca/carbotrans-emblema-192.png", sizes: "192x192", type: "image/png" },
      { src: "/marca/carbotrans-emblema.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
