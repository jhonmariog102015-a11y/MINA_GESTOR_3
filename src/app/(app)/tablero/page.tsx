import type { Metadata } from "next";
import { TableroView } from "@/features/tablero/tablero-view";

export const metadata: Metadata = { title: "Tablero" };

export default function TableroPage() {
  return <TableroView />;
}
