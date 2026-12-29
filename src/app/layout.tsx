import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Poppins } from "next/font/google";
import { SerwistProvider } from "@serwist/turbopack/react";
import { ThemeColor } from "@/components/shell/ThemeColor";
import { THEME_BG, themeScript } from "@/lib/theme-script";
import { Providers } from "./providers";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "daLavra — produtos frescos, direto de quem produz", template: "%s · daLavra" },
  description: "Compre a hortas e quintas de Luanda e arredores. Pague por Multicaixa Express diretamente ao produtor.",
  applicationName: "daLavra",
  appleWebApp: { capable: true, title: "daLavra", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon-180.png", sizes: "180x180" }],
  },
  openGraph: { type: "website", locale: "pt_AO", siteName: "daLavra" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_BG.claro },
    { media: "(prefers-color-scheme: dark)", color: THEME_BG.escuro },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // O script muda data-tema antes da hidratação: daí o suppressHydrationWarning, só neste elemento.
    <html lang="pt" data-tema="auto" suppressHydrationWarning className={`${poppins.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">
        <Suspense fallback={null}>
          <ThemeColor />
        </Suspense>
        {/* reloadOnOnline desligado: com rede fraca o «online» vai e vem e recarregar perdia o que se
            estava a escrever (chat, formulários). A fila do chat envia-se sozinha; o 26 tem «Tentar de novo». */}
        <SerwistProvider swUrl="/serwist/sw.js" disable={process.env.NODE_ENV === "development"} reloadOnOnline={false}>
          <Providers>{children}</Providers>
        </SerwistProvider>
      </body>
    </html>
  );
}
