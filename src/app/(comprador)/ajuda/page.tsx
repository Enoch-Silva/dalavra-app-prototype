import type { Metadata } from "next";
import { InfoPage } from "@/features/conta/InfoPage";

export const metadata: Metadata = { title: "Ajuda" };

export default function AjudaPage() {
  return <InfoPage title="Ajuda" />;
}
