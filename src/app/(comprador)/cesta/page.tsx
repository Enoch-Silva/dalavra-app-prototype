import type { Metadata } from "next";
import { Suspense } from "react";
import { CartSkeleton, CartView } from "@/features/cesta/CartView";

export const metadata: Metadata = { title: "A minha cesta" };

// A cesta vive no browser (localStorage); o servidor só desenha o esqueleto.
// O Suspense é preciso porque a página lê ?morada=&produtor= (volta de /perfil/moradas).
export default function CartPage() {
  return (
    <Suspense fallback={<CartSkeleton />}>
      <CartView />
    </Suspense>
  );
}
