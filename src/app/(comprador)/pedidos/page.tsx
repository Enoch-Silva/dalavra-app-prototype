import type { Metadata } from "next";
import { EmptyState } from "@/components/ui";
import { ReceiptIcon } from "@/components/ui/icons";

export const metadata: Metadata = { title: "Os meus pedidos" };

/**
 * /pedidos. A lista vem do layout (ecrã inteiro no telemóvel, coluna esquerda no web).
 * Aqui fica só a coluna da direita do web antes de escolher um pedido (ecrã por desenhar, secção 9).
 */
export default function OrdersPage() {
  return (
    <EmptyState icon={<ReceiptIcon size={30} />} title="Escolha um pedido" className="hidden min-h-[360px] justify-center lg:flex">
      Veja o chat, o pagamento e a entrega de cada pedido.
    </EmptyState>
  );
}
