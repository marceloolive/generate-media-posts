import type { Metadata } from "next";
import { Google_Sans } from "next/font/google";
import { connection } from "next/server";
import { Suspense } from "react";

import { getLocale, getMessages } from "@/i18n/messages";

import "./globals.css";

const googleSans = Google_Sans({
  subsets: ["latin"],
  variable: "--font-google-sans",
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

const THEME_SCRIPT = `(function(){try{var d=document.documentElement,t=localStorage.getItem("theme");if(t==="light"||t==="dark")d.setAttribute("data-theme",t);if(localStorage.getItem("sidebar")==="collapsed")d.setAttribute("data-sidebar","collapsed")}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={getLocale()} className={googleSans.variable} suppressHydrationWarning>
      <head>
        {/* Applies the saved theme and menu state before the first paint. No saved theme follows the system. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <Suspense fallback={<Loading />}>
          <RequestTime>{children}</RequestTime>
        </Suspense>
      </body>
    </html>
  );
}
