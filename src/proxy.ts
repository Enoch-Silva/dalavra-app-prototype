import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Tudo menos ficheiros estáticos, imagens, service worker e manifest.
    "/((?!_next/static|_next/image|serwist|favicon.ico|icons/|categorias/|demo/|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
