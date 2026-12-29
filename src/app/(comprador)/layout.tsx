import { BuyerShell } from "@/components/shell/BuyerShell";

export default function BuyerLayout({ children }: LayoutProps<"/">) {
  return <BuyerShell>{children}</BuyerShell>;
}
