import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import "./workspace.css";
import Shell from "@/components/workspace/shell";
export const metadata: Metadata = {
  title: "Cerebral Carlos",
  description: "Tu espacio para crear y organizar contenido.",
  appleWebApp: { capable: true, title: "Cerebral", statusBarStyle: "black" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
