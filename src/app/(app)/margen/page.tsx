import type { Metadata } from "next";
import { MargenView } from "@/features/margen/margen-view";

export const metadata: Metadata = { title: "Resumen y margen" };

export default function MargenPage() {
  return <MargenView />;
}
