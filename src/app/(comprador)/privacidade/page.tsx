import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/features/conta/InfoPage";

export const metadata: Metadata = { title: "Política de privacidade" };

export default function PrivacidadePage() {
  return (
    <InfoPage title="Política de privacidade">
      <p className="m-0 text-[14px] leading-[21px] text-ink3">
        Veja também os <Link href="/termos" className="font-semibold">Termos de utilização</Link>.
      </p>
    </InfoPage>
  );
}
