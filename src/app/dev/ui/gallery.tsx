"use client";

import { ArrowRight, Copy, Plus, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  Avatar,
  Badge,
  BottomSheet,
  Button,
  Card,
  Checkbox,
  Chip,
  ConfirmDialog,
  EmptyState,
  Field,
  IconButton,
  Logo,
  MoneyField,
  Notice,
  PasswordField,
  PhoneField,
  Price,
  PriceTag,
  QtyStepper,
  RadioCard,
  SegmentedControl,
  Select,
  Skeleton,
  StatusBadge,
  Switch,
  TextArea,
  ThemeSwitcher,
  ThemeToggle,
  Ticket,
  TopBar,
  useToast,
} from "@/components/ui";
import { BasketIcon, Furrows, TruckIcon } from "@/components/ui/icons";
import { InstallAndroidSheet, InstallIosSheet } from "@/features/pwa/InstallSheets";
import { PushSheet } from "@/features/pwa/PushSheet";
import { formatKz } from "@/lib/format";
import { formatLongDate, formatWhen, TIME_WINDOWS } from "@/lib/dates";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0 text-[16px] font-semibold">{title}</h2>
      <div className="flex flex-wrap items-start gap-3">{children}</div>
    </section>
  );
}

export function UiGallery() {
  const toast = useToast();
  const [qty, setQty] = useState(2);
  const [sw, setSw] = useState(true);
  const [radio, setRadio] = useState("delivery");
  const [day, setDay] = useState(1);
  const [segment, setSegment] = useState("todos");
  const [sheet, setSheet] = useState(false);
  const [pwa, setPwa] = useState<"android" | "ios" | "push" | null>(null);
  const [confirm, setConfirm] = useState(false);

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-5 py-8">
      <div className="flex items-center justify-between">
        <Logo />
        <div className="flex items-center gap-3">
          <span className="text-[13px] text-ink3">/dev/ui, só em desenvolvimento</span>
          <ThemeToggle />
        </div>
      </div>

      <Section title="Aparência">
        <ThemeSwitcher className="w-[350px] max-w-full" />
        <SegmentedControl
          label="Filtrar pedidos"
          value={segment}
          onChange={setSegment}
          options={[{ value: "todos", label: "Todos" }, { value: "pendentes", label: "Pendentes" }, { value: "pagos", label: "Pagos" }]}
          className="w-[300px]"
        />
        <Ticket className="w-[320px]" aria-label="Talão" footer={<span className="text-[13px] text-ticket-ink2">Referência TD-1042</span>}>
          <div className="text-[13px] text-ticket-ink2">Valor a pagar</div>
          <div className="text-[36px] leading-[44px] font-bold">{formatKz(5200)}</div>
        </Ticket>
      </Section>

      <Section title="Botões">
        <Button>Enviar 2 pedidos</Button>
        <Button variant="soft">Quero vender</Button>
        <Button variant="soft">Ver e confirmar pagamento</Button>
        <Button variant="danger-text" icon={<Trash2 size={18} aria-hidden />}>Cancelar pedido</Button>
        <Button variant="sprout" iconRight={<ArrowRight size={16} aria-hidden />}>Quero vender</Button>
        <Button size="lg" block className="max-w-[340px]">Criar conta</Button>
        <Button loading>A enviar</Button>
        <Button disabled>Desativado</Button>
        <Button size="xs" variant="soft">Mais recentes</Button>
      </Section>

      <Section title="Botões de ícone">
        <IconButton label="Adicionar à cesta" variant="primary"><Plus size={20} aria-hidden /></IconButton>
        <IconButton label="Cesta" variant="soft"><BasketIcon size={22} /></IconButton>
        <IconButton label="Copiar" variant="soft"><Copy size={18} aria-hidden /></IconButton>
        <IconButton label="Remover" variant="danger"><Trash2 size={18} aria-hidden /></IconButton>
      </Section>

      <Section title="Campos">
        <div className="grid w-full max-w-[720px] gap-4 sm:grid-cols-2">
          <Field label="Nome completo" placeholder="Ex.: Ana Domingos" autoComplete="name" />
          <PhoneField label="Telemóvel (WhatsApp)" hint="Os produtores usam este número para combinar a recolha." />
          <PasswordField label="Palavra-passe" placeholder="Mínimo 8 caracteres" />
          <Field label="E-mail" type="email" error="Escreva um e-mail válido." defaultValue="ana@" />
          <Select label="Município" options={[{ value: 101, label: "Viana" }, { value: 102, label: "Cacuaco" }]} />
          <MoneyField label="Taxa de entrega" defaultValue={1000} hint="Soma-se ao total que o cliente paga por Multicaixa Express." />
          <TextArea label="Descrição" optional placeholder="O que produz, como cultiva, há quanto tempo…" wrapperClassName="sm:col-span-2" />
          <Checkbox label="Aceito os Termos de utilização e a Política de privacidade." />
        </div>
      </Section>

      <Section title="Interruptor, opções e chips">
        <Card className="w-full max-w-[360px]">
          <Switch checked={sw} onChange={setSw} title="Levantamento no local" description="O cliente vem buscar. Grátis." />
        </Card>
        <div role="radiogroup" aria-label="Como quer receber?" className="flex w-full max-w-[360px] flex-col gap-2">
          <RadioCard name="r" value="pickup" checked={radio === "pickup"} onChange={setRadio} title="Levantar na quinta" aside={<span className="text-link">Grátis</span>} description="Kikuxi, Viana. Seg–Sáb, 7h–15h" />
          <RadioCard name="r" value="delivery" checked={radio === "delivery"} onChange={setRadio} title="Entrega ao domicílio" aside={<span>{formatKz(1000)}</span>} description="Entrega em Viana, Belas e Cacuaco" />
          <RadioCard name="r" value="x" checked={false} onChange={setRadio} title="Entrega ao domicílio" disabled disabledReason="Brócolos só pode ser levantado no local." />
        </div>
        <div className="flex flex-wrap gap-2">
          {["Hoje, sex 20", "Sáb 21", "Seg 23", "Outro dia"].map((d, i) => (
            <Chip key={d} pressed={day === i} onClick={() => setDay(i)}>{d}</Chip>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {TIME_WINDOWS.map((w) => <Chip key={w}>{w}</Chip>)}
        </div>
      </Section>

      <Section title="Estado, preço, quantidade, avatar">
        <StatusBadge status="pending" />
        <StatusBadge status="paid" />
        <StatusBadge status="confirmed" />
        <StatusBadge status="delivered" />
        <StatusBadge status="cancelled" />
        <Badge tone="info">Paga no local</Badge>
        <PriceTag value={1500} unit="kg" />
        <PriceTag value={1500} unit="kg" size="lg" />
        <Price value={5200} />
        <Price value={3600} strike />
        <QtyStepper value={qty} onChange={setQty} unit="kg" name="Tomate maduro" max={40} />
        <Avatar name="Ana Domingos" />
        <Avatar name="Quinta Nova Esperança" />
        <Avatar name="Quinta Nova Esperança" size={32} />
      </Section>

      <Section title="Avisos">
        <Notice className="max-w-[360px]">Cada produtor recebe um pedido separado e é pago diretamente por si.</Notice>
        <Notice tone="ok" className="max-w-[360px]" title="Pagamento confirmado">O produtor confirmou o pagamento.</Notice>
        <Notice tone="warn" className="max-w-[360px]" title="A aguardar que o produtor confirme">O comprovativo não prova o pagamento.</Notice>
        <Notice tone="info" className="max-w-[360px]">O produtor propõe o dia no chat.</Notice>
      </Section>

      <Section title="Cartões, vazio e a carregar">
        <Card className="w-[280px]">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] text-ink3">TD-1042, {formatWhen("2026-11-21T09:32:00Z", new Date("2026-11-21T12:00:00Z"))}</span>
            <span className="text-[16px] font-semibold">Ana Domingos</span>
            <span className="text-[13px] text-ink3">{formatLongDate("2026-11-21")}</span>
          </div>
        </Card>
        <EmptyState className="w-[320px]" icon={<BasketIcon size={28} />} title="A cesta está vazia" action={<Button size="sm">Ver produtos</Button>}>
          Adicione produtos de um ou mais produtores.
        </EmptyState>
        <div className="flex w-[280px] flex-col gap-2">
          <Skeleton className="h-[140px] w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
        <section className="on-dark relative flex w-full max-w-[360px] overflow-hidden rounded-[26px] bg-ticket px-5 pt-5 pb-14 text-ticket-ink">
          <Furrows />
          <div className="relative flex flex-1 flex-col gap-1.5">
            <h3 className="m-0 text-[17px] leading-6 font-semibold">Tem uma horta ou fazenda?</h3>
            <p className="m-0 text-[13px] leading-[19px] text-ticket-ink2">Publique os seus produtos e receba pedidos de quem está perto.</p>
            <Button variant="sprout" size="sm" className="mt-2 self-start" iconRight={<ArrowRight size={16} aria-hidden />}>Quero vender</Button>
          </div>
        </section>
      </Section>

      <Section title="Folha, confirmação e aviso">
        <Button variant="soft" onClick={() => setSheet(true)} icon={<TruckIcon size={18} />}>Propor entrega</Button>
        <Button variant="danger-text" onClick={() => setConfirm(true)}>Cancelar pedido</Button>
        <Button variant="soft" onClick={() => toast.success("Copiado")}>Mostrar aviso</Button>
        <Button variant="soft" onClick={() => toast.error("Não foi possível enviar.")}>Mostrar erro</Button>
      </Section>

      <Section title="Convites da PWA">
        <Button variant="soft" onClick={() => setPwa("android")}>Instalar no Android</Button>
        <Button variant="soft" onClick={() => setPwa("ios")}>Instalar no iPhone</Button>
        <Button variant="soft" onClick={() => setPwa("push")}>Ativar avisos</Button>
      </Section>

      <Section title="Cabeçalho mobile">
        <div className="w-[390px] rounded-[18px] border border-line bg-bg">
          <TopBar always title="A minha cesta" subtitle="3 artigos de 2 produtores" backHref="/dev/ui" backLabel="Continuar a comprar" />
        </div>
      </Section>

      <InstallAndroidSheet open={pwa === "android"} onClose={() => setPwa(null)} onInstall={() => setPwa(null)} />
      <InstallIosSheet open={pwa === "ios"} onClose={() => setPwa(null)} />
      <PushSheet open={pwa === "push"} onClose={() => setPwa(null)} onEnable={() => setPwa(null)} />
      <BottomSheet open={sheet} onClose={() => setSheet(false)} title="Propor entrega" footer={<Button size="lg" block onClick={() => setSheet(false)}>Enviar proposta</Button>}>
        <div className="flex flex-wrap gap-2">
          {["Hoje", "Sáb 21", "Seg 23", "Outro dia"].map((d, i) => <Chip key={d} pressed={i === 1}>{d}</Chip>)}
        </div>
        <TextArea label="Nota" optional rows={2} />
      </BottomSheet>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={() => setConfirm(false)} title="Cancelar o pedido TD-1043?" confirmLabel="Cancelar pedido" cancelLabel="Voltar" danger>
        O stock volta a ficar disponível e o produtor recebe um aviso.
      </ConfirmDialog>
    </div>
  );
}
