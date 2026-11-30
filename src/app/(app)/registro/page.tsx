import type { Metadata } from "next";
import { RegistroView } from "@/features/registro/registro-view";

export const metadata: Metadata = { title: "Registro diario" };

export default function RegistroPage() {
  return <RegistroView />;
}
