import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/features/conta/InfoPage";

export const metadata: Metadata = { title: "Termos de utilização" };

export default function TermosPage() {
  return (
    <InfoPage title="Termos de utilização">
      <p className="m-0 text-[14px] leading-[21px] text-ink3">
        Veja também a <Link href="/privacidade" className="font-semibold">Política de privacidade</Link>.
      </p>
    </InfoPage>
  );
}
