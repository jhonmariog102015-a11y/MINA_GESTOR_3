import type { Metadata } from "next";
import { TitulosView } from "@/features/titulos/titulos-view";

export const metadata: Metadata = { title: "Títulos y minas" };

export default function TitulosPage() {
  return <TitulosView />;
}
