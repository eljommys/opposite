import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { cookies } from "next/headers";
import { AuthSessionProvider } from "@/components/session-provider";
import { ToastProvider } from "@/components/toast";
import { AppStateProvider } from "@/components/app-state";
import { LocaleProvider } from "@/components/locale";
import type { NumberLocale } from "@/lib/format";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Patrimonio · Panel privado",
  description: "Panel privado de gestión patrimonial",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const c = await cookies();
  const raw = c.get("numLocale")?.value;
  const initialLocale: NumberLocale = raw === "es-ES" ? "es-ES" : "en-US";

  return (
    <html lang="es" data-theme="dark" data-density="normal">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        <AuthSessionProvider>
          <LocaleProvider initialLocale={initialLocale}>
            <AppStateProvider>
              <ToastProvider>{children}</ToastProvider>
            </AppStateProvider>
          </LocaleProvider>
        </AuthSessionProvider>
      </body>
    </html>
  );
}
