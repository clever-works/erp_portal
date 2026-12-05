import type { Metadata, Viewport } from "next";
import ServiceWorkerRegister from "@/components/pwa/ServiceWorkerRegister";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bcore | Operations, in sync",
  description: "A clear view of your people, projects, and operations.",
  applicationName: "Bcore",
  // iPhone: open full screen from the home screen, with "Bcore" under the icon.
  appleWebApp: { capable: true, title: "Bcore", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#0081a7", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}<ServiceWorkerRegister /></body></html>;
}
