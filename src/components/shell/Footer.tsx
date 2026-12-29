import { Banknote } from "lucide-react";
import Link from "next/link";
import { LogoMark, PinIcon, TruckIcon } from "@/components/ui/icons";

// Só páginas que existem. As categorias são as do seed; um slug que deixe de existir abre o catálogo sem filtro.
const COLUMNS = [
  {
    title: "Produtos",
    links: [
      ["/?categoria=legumes#catalogo", "Legumes"],
      ["/?categoria=frutas#catalogo", "Frutas"],
      ["/?categoria=verduras#catalogo", "Verduras"],
      ["/?categoria=ovos#catalogo", "Ovos"],
      ["/?categoria=frutos-vermelhos#catalogo", "Frutos vermelhos"],
      ["/?categoria=graos#catalogo", "Grãos"],
    ],
  },
  {
    title: "A minha conta",
    links: [
      ["/perfil", "Os meus dados"],
      ["/pedidos", "Os meus pedidos"],
      ["/perfil/moradas", "As minhas moradas"],
      ["/cesta", "A minha cesta"],
    ],
  },
  {
    title: "Para produtores",
    links: [
      ["/vender", "Vender no daLavra"],
      ["/painel", "Painel do produtor"],
      ["/painel/produtos/novo", "Publicar produto"],
    ],
  },
  {
    title: "Informações",
    links: [
      ["/ajuda", "Ajuda"],
      ["/termos", "Termos"],
      ["/privacidade", "Privacidade"],
    ],
  },
] as const;

const FACTS = [
  { icon: <PinIcon size={20} />, title: "Perto de si", text: "Produtores de Luanda e arredores" },
  { icon: <TruckIcon size={20} />, title: "Entrega ou levantamento", text: "Em casa ou no local do produtor" },
  { icon: <Banknote size={20} aria-hidden />, title: "Pagamento ao produtor", text: "Multicaixa Express ou dinheiro" },
];

/** Rodapé web (≥ 1024 px): como funciona, ligações e direitos, no verde-escuro do talão. `photo` junta por cima a faixa com o campo. */
export function Footer({ photo = false }: { photo?: boolean }) {
  return (
    <footer className="on-dark mt-auto hidden bg-ticket text-ticket-ink lg:block">
      {photo && (
        <div className="relative h-[clamp(220px,24vw,420px)] overflow-hidden">
          {/* Decorativa. Com lazy e o rodapé escondido, o telemóvel não a descarrega. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/fotos/campo-1280.webp"
            srcSet="/fotos/campo-1280.webp 1280w, /fotos/campo-1920.webp 1920w"
            sizes="100vw"
            alt=""
            width={1920}
            height={494}
            loading="lazy"
            decoding="async"
            className="size-full object-cover object-bottom"
          />
          <div aria-hidden className="absolute inset-x-0 top-0 h-1/3 bg-linear-to-b from-bg to-transparent" />
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-ticket to-transparent" />
        </div>
      )}
      <div className="mx-auto max-w-[1200px] px-6">
        <ul className="m-0 grid list-none grid-cols-3 gap-6 border-b border-ticket-line/50 p-0 py-7">
          {FACTS.map((f) => (
            <li key={f.title} className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-[15px] bg-ticket-fill text-sprout">{f.icon}</span>
              <span className="flex min-w-0 flex-col">
                <span className="text-[14px] font-semibold">{f.title}</span>
                <span className="text-[13px] text-ticket-ink2">{f.text}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="flex gap-10 py-10">
          <div className="flex w-[260px] shrink-0 flex-col items-start gap-3.5">
            <Link href="/" aria-label="daLavra, início" className="flex min-h-11 items-center gap-[9px] text-[22px] font-bold tracking-[-0.02em] text-ticket-ink no-underline">
              <LogoMark size={38} />
              <span>
                da<span className="text-sprout">Lavra</span>
              </span>
            </Link>
            <p className="m-0 text-[14px] leading-[22px] text-ticket-ink2">Compre direto a quem produz, perto de si.</p>
          </div>
          <nav aria-label="Rodapé" className="grid flex-1 grid-cols-4 gap-6">
            {COLUMNS.map((c) => (
              <div key={c.title}>
                <h2 className="m-0 pb-2 text-[14px] leading-7 font-semibold">{c.title}</h2>
                <ul className="m-0 flex list-none flex-col p-0">
                  {c.links.map(([href, label]) => (
                    <li key={href}>
                      <Link href={href} prefetch={false} className="inline-flex min-h-9 items-center text-[13px] text-ticket-ink2 no-underline hover:text-ticket-ink hover:underline">
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <p className="m-0 border-t border-ticket-line/50 py-5 text-[13px] text-ticket-ink2">© 2026 daLavra, produtos frescos direto do produtor</p>
      </div>
    </footer>
  );
}
