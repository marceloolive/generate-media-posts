import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import { connection } from "next/server";
import { Suspense } from "react";

import { getLocale, getMessages } from "@/i18n/messages";

import "./globals.css";

const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
});

export const metadata: Metadata = {
  title: "Estúdio de Conteúdo",
  description: "Plan, generate and approve Instagram content.",
};

/**
 * The whole interface depends on live data and on settings read at request
 * time (language, and later the signed-in person), so it renders per request.
 */
async function RequestTime({ children }: { children: React.ReactNode }) {
  await connection();
  return children;
}

function Loading() {
  return <p className="visually-hidden">{getMessages().loading}</p>;
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={getLocale()} className={archivo.variable}>
      <body>
        <Suspense fallback={<Loading />}>
          <RequestTime>{children}</RequestTime>
        </Suspense>
      </body>
    </html>
  );
}
