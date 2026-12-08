import type { Metadata, Viewport } from "next";
import ServiceWorkerRegister from "@/components/pwa/ServiceWorkerRegister";
import LanguageRuntime from "@/components/i18n/LanguageRuntime";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bcore | Operations, in sync",
  description: "A clear view of your people, projects, and operations.",
  applicationName: "Bcore",
  // iPhone: open full screen from the home screen, with "Bcore" under the icon.
  appleWebApp: { capable: true, title: "Bcore", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#0033a0", width: "device-width", initialScale: 1 };

const LANG_BOOT = `try{if(localStorage.getItem("bcore-lang")==="ar"){document.documentElement.lang="ar";document.documentElement.dir="rtl"}}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // The inline script sets Arabic / right-to-left before the first paint, so the page doesn't jump.
  return <html lang="en" suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{ __html: LANG_BOOT }} /></head>
    <body>{children}<ServiceWorkerRegister /><LanguageRuntime /></body>
  </html>;
}
