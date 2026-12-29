import { notFound } from "next/navigation";
import { UiGallery } from "./gallery";

export const metadata = { title: "Componentes", robots: { index: false } };

/** Só em desenvolvimento (Fase 1). */
export default function DevUiPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <UiGallery />;
}
