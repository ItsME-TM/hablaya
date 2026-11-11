import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { RegisterSW } from "@/components/RegisterSW";
import { InstallHint } from "@/components/InstallHint";

export const metadata: Metadata = {
  title: "HablaYa",
  description: "Learn to speak Spanish out loud, one phrase at a time.",
  appleWebApp: { capable: true, title: "HablaYa", statusBarStyle: "default" },
  icons: { apple: "/apple-touch-icon.png", icon: "/favicon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#c8553d",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased" suppressHydrationWarning>
        <main className="mx-auto max-w-md px-4 pt-4">{children}</main>
        <InstallHint />
        <Nav />
        <RegisterSW />
      </body>
    </html>
  );
}
