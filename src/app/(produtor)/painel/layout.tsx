import { ProducerShell } from "@/components/shell/ProducerShell";

export default function ProducerLayout({ children }: LayoutProps<"/painel">) {
  return <ProducerShell>{children}</ProducerShell>;
}
