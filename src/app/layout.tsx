import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";
import { AvisoProvider } from "@/components/ui/toast";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], weight: ["600", "700", "800"] });

export const metadata: Metadata = {
  title: { default: "Mina Gestor", template: "%s · Mina Gestor" },
  description: "Producción, acopio, personal y regalías de las minas de Carbotrans.",
  applicationName: "Mina Gestor",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#15120f",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${inter.variable} ${montserrat.variable} h-full antialiased`}>
      <body className="min-h-dvh font-sans">
        <AvisoProvider>{children}</AvisoProvider>
      </body>
    </html>
  );
}
