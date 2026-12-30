"use client";

import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ButtonLink, buttonClass } from "@/components/ui";
import { PinIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

/** Tempo de cada fotografia, com o seu texto, no ecrã. */
export const SLIDE_MS = 7_000;

/**
 * Uma fotografia e o texto que passa com ela. Ficheiros em public/fotos/<file>-1280.webp e -1920.webp;
 * origem e licenças em docs/fotos.md. Os textos falam como se fala em Angola (lavra, praça, funge) e
 * ocupam todos as mesmas linhas (2 + 3): ao mudar um, confirmar que não fica um espaço vazio por cima dos botões.
 */
export const SLIDES = [
  {
    file: "hero",
    alt: "Campo de alfaces em filas, ao fim da tarde",
    position: "object-bottom",
    motion: "side",
    title: "Direto da lavra para a sua mesa",
    text: "Compre às lavras e fazendas de Viana, Cacuaco e Icolo e Bengo. Paga por Multicaixa Express, direto a quem produz.",
  },
  {
    file: "hero-rega",
    alt: "Campo de hortaliças em filas de várias cores, com a rega ligada",
    position: "object-center",
    motion: "focus",
    title: "Conheça quem cultiva o que come",
    text: "Cada produto traz o nome do produtor e o município de onde vem. Antes de pedir, veja tudo o que ele tem à venda.",
  },
  {
    file: "hero-couves",
    alt: "Couves em terra vermelha",
    position: "object-bottom",
    motion: "words",
    title: "O funge de sábado começa aqui",
    text: "Quizaca, quiabo, mandioca, gindungo: procure o que lhe falta e junte tudo na mesma cesta, mesmo de produtores diferentes.",
  },
  {
    file: "hero-milho",
    alt: "Milho alto à beira de uma horta",
    position: "object-center",
    motion: "grow",
    title: "Venda o que a sua lavra dá",
    text: "Publique o que colheu e receba pedidos de quem está perto. O cliente paga direto a si, por Multicaixa Express ou em mão.",
  },
  {
    file: "hero-terra",
    alt: "Horta em filas junto a um caminho de terra vermelha",
    position: "object-bottom",
    motion: "open",
    title: "Vá à praça sem sair de casa",
    text: "Faça o pedido e combine o dia e a hora no chat. Há produtores que levam a casa e outros que entregam na lavra. Pode pagar ao receber.",
  },
] as const;

// 1×1 transparente: no telemóvel o <picture> não descarrega as fotos do hero (só existe no web).
const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

// Entrada de cada texto (keyframes em globals.css), a condizer com o que diz: chega de lado, foca, palavra a palavra,
// cresce do chão, abre-se ao longo do caminho. O que sai apaga-se em 300 ms; o novo só começa depois disso.
const MOTION = {
  side: "animate-hero-side",
  focus: "animate-hero-focus",
  words: "animate-hero-grow",
  grow: "animate-hero-grow",
  open: "animate-hero-open",
} as const;
const ENTER_MS = 300;
const PARAGRAPH_MS = 180;
const WORD_MS = 90;

const CAN_PLAY = "(min-width: 64rem) and (prefers-reduced-motion: no-preference)";

/** Só no web, e nunca a quem pediu menos movimento ou poupança de dados: aí fica a primeira fotografia, com o seu texto. */
function useCanPlay(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(CAN_PLAY);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => {
      const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
      return window.matchMedia(CAN_PLAY).matches && !connection?.saveData;
    },
    () => false,
  );
}

/**
 * Hero do web: as fotografias enchem o ecrã por baixo do cabeçalho (72 px) e o texto fica à esquerda, por cima.
 * Sai da largura do conteúdo com margens negativas; o BuyerShell corta o excesso (barra de deslocamento).
 * O véu usa `on-sprout`, igual nos dois temas, porque as fotografias também não mudam com o tema.
 *
 * A fotografia e o texto trocam a cada 7 s, a esbater. Cada fotografia só se descarrega durante a anterior, e a
 * troca espera que esteja pronta. Com o separador escondido ou o hero fora do ecrã, não avança.
 */
export function WebHero() {
  const canPlay = useCanPlay();
  const [step, setStep] = useState(0);
  const nextRef = useRef<HTMLImageElement>(null);
  const active = step % SLIDES.length;
  const next = (step + 1) % SLIDES.length;

  useEffect(() => {
    if (!canPlay) return;
    let cancelled = false;
    const id = window.setInterval(() => {
      const img = nextRef.current;
      if (!img || document.hidden || img.getBoundingClientRect().bottom <= 0) return;
      img.decode().then(
        () => {
          if (!cancelled) setStep(step + 1);
        },
        // Falhou (sem rede): volta a pedir a fotografia e tenta outra vez daqui a 7 s.
        () => img.setAttribute("src", BLANK),
      );
    }, SLIDE_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [canPlay, step]);

  return (
    <section className="on-dark relative -mt-6 mx-[calc(50%-50vw)] hidden h-[calc(100svh-72px)] max-h-[860px] min-h-[520px] overflow-hidden bg-on-sprout text-ticket-ink lg:flex">
      <div className="absolute inset-0 isolate">
        {SLIDES.slice(0, step + (canPlay ? 2 : 1)).map(({ file, alt, position }, i) => (
          <picture key={file}>
            <source media="(min-width: 1024px)" srcSet={`/fotos/${file}-1280.webp 1280w, /fotos/${file}-1920.webp 1920w`} sizes="100vw" />
            <img
              ref={i === next ? nextRef : undefined}
              src={BLANK}
              alt={alt}
              aria-hidden={i !== active}
              width={1920}
              height={1190}
              fetchPriority={i === 0 ? "high" : "low"}
              decoding="async"
              // A nova esbate-se por cima; a anterior só desaparece no fim, para o fundo não escurecer a meio.
              className={cn(
                "absolute inset-0 size-full object-cover transition-opacity",
                position,
                i === active ? "z-1 opacity-100 duration-1000" : "opacity-0 delay-1000 duration-0",
              )}
            />
          </picture>
        ))}
      </div>
      <div aria-hidden className="absolute inset-0 bg-linear-to-r from-on-sprout/90 via-on-sprout/70 via-45% to-on-sprout/10 to-85%" />
      <div className="relative mx-auto flex w-full max-w-[1200px] flex-col items-start justify-center gap-[18px] px-6 py-10">
        <span className="inline-flex items-center gap-[7px] text-[14px] font-medium text-ticket-ink2">
          <PinIcon size={18} />
          Produtores de Luanda e arredores
        </span>
        {/* Todos na mesma célula: a altura é a do maior e os botões não mudam de sítio. */}
        <div className="grid">
          {SLIDES.map(({ file, title, text, motion }, i) => {
            // O primeiro texto é o título da página: os leitores de ecrã leem sempre esse, sem trocas a meio.
            const Title = i === 0 ? "h1" : "p";
            const words = motion === "words" ? title.split(" ") : null;
            // Ao abrir a página (step 0) o texto já lá está, sem animação.
            const enter = i === active && step > 0 ? MOTION[motion] : undefined;
            const after = (ms: number) => (enter ? { animationDelay: `${ENTER_MS + ms}ms` } : undefined);
            return (
              <div
                key={file}
                aria-hidden={i !== 0 || undefined}
                data-active={i === active}
                className={cn(
                  "col-start-1 row-start-1 flex flex-col items-start gap-[18px]",
                  i === active ? "opacity-100" : "pointer-events-none opacity-0 transition-opacity duration-300 select-none",
                )}
              >
                <Title
                  className={cn("m-0 max-w-[560px] text-[clamp(36px,5vw,58px)] leading-[1.1] font-semibold tracking-[-0.035em]", !words && enter)}
                  style={words ? undefined : after(0)}
                >
                  {words
                    ? words.map((word, w) => (
                        <Fragment key={w}>
                          {w > 0 && " "}
                          <span className={cn("inline-block", enter)} style={after(w * WORD_MS)}>
                            {word}
                          </span>
                        </Fragment>
                      ))
                    : title}
                </Title>
                <p className={cn("m-0 max-w-[440px] text-[16px] leading-[26px] text-ticket-ink2", enter)} style={after(words ? words.length * WORD_MS : PARAGRAPH_MS)}>
                  {text}
                </p>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2.5">
          <a href="#catalogo" className={buttonClass("sprout", "lg", false, "px-7")}>
            Ver produtos
          </a>
          <ButtonLink href="/vender" variant="soft" size="lg" className="px-7">
            Quero vender
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
