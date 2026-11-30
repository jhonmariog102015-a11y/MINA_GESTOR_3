import type { Metadata } from "next";
import { EmpresaView } from "@/features/empresa/empresa-view";

export const metadata: Metadata = { title: "Empresa" };

export default function EmpresaPage() {
  return <EmpresaView />;
}
