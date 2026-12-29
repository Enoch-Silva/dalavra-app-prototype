import { Check } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Footer } from "@/components/shell/Footer";
import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ui/ThemeSwitcher";

const POINTS = [
  "Paga por Multicaixa Express diretamente ao produtor.",
  "Conversa e comprovativo no chat de cada pedido.",
  "Tem produção? Ative o perfil de produtor e comece a vender.",
];

/**
 * Entrar, criar conta e recuperar palavra-passe, sem navegação.
 * Telemóvel (06, 07): coluna estreita; cada página desenha o seu cabeçalho.
 * Web (w05): faixa verde à esquerda e cartão branco à direita.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header className="hidden lg:block">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-6 py-[18px]">
          <Logo />
          <div className="flex gap-2">
            <Link
              href="/"
              className="inline-flex min-h-12 items-center rounded-2xl bg-surface px-[18px] text-[13px] font-semibold text-ink no-underline hover:bg-fill"
            >
              Ver produtos sem conta
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main
        id="conteudo"
        className="mx-auto flex w-full max-w-[440px] flex-1 flex-col lg:max-w-[1040px] lg:flex-none lg:flex-row lg:items-stretch lg:gap-5 lg:px-6 lg:pt-4 lg:pb-14"
      >
        <section className="hidden min-w-0 flex-[1_1_440px] flex-col overflow-hidden rounded-[32px] bg-ticket text-ticket-ink lg:flex">
          <div className="flex flex-col gap-[18px] px-9 pt-9 pb-7">
            <h2 className="m-0 text-[clamp(30px,3.4vw,42px)] leading-[1.16] font-semibold tracking-[-0.03em]">
              Compre direto a quem produz, perto de si.
            </h2>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {POINTS.map((point) => (
                <li key={point} className="flex gap-3 text-[14px] leading-[21px]">
                  <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-sprout text-on-sprout">
                    <Check size={14} strokeWidth={3} />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          </div>
          <Image src="/campo-hero.jpg" alt="" width={600} height={260} loading="lazy" className="mt-auto block h-[260px] w-full object-cover" />
        </section>
        <div className="flex min-w-0 flex-1 flex-col lg:flex-[1_1_380px] lg:rounded-[26px] lg:bg-surface lg:p-8">
          {children}
        </div>
      </main>
      <Footer />
    </div>
  );
}
