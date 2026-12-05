import type { NextConfig } from "next";

const esDesarrollo = process.env.NODE_ENV === "development";

// La política de contenido (CSP) no va aquí: lleva un nonce distinto en cada petición y la pone src/proxy.ts.
const cabecerasSeguridad = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // HTTPS obligatorio por un año; solo tiene efecto cuando la página se sirve con HTTPS.
  ...(esDesarrollo ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  // Sin Cache Components: la CSP con nonce exige que cada página se arme en la petición, y el prerenderizado
  // parcial sirve un armazón hecho al compilar, cuyos scripts no tendrían el nonce.
  poweredByHeader: false,
  experimental: {
    // Soportes de regalías en PDF de hasta 5 MB (más el sobrecosto del formulario).
    serverActions: { bodySizeLimit: "6mb" },
  },
  async headers() {
    return [{ source: "/(.*)", headers: cabecerasSeguridad }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
