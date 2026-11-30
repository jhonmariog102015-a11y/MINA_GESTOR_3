import type { Metadata } from "next";
import { RegaliasView } from "@/features/regalias/regalias-view";

export const metadata: Metadata = { title: "Regalías" };

export default function RegaliasPage() {
  return <RegaliasView />;
}
