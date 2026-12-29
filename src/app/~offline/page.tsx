import { OfflineFallback } from "./OfflineFallback";

export const metadata = { title: "Sem internet" };

// Página estática, no precache do service worker (src/app/serwist/[path]/route.ts): é o recurso
// para qualquer página que não abra sem rede. Não pode ler sessão nem dados do servidor.
export default function OfflinePage() {
  return <OfflineFallback />;
}
