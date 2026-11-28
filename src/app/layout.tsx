import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { RegisterSW } from "@/components/RegisterSW";
import { InstallHint } from "@/components/InstallHint";
import { HapticTaps } from "@/components/HapticTaps";
import { Celebrations } from "@/components/Celebrations";
import { AppHealth } from "@/components/AppHealth";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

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
  themeColor: "#e2604f",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: the theme script may set data-theme on <html> before React loads.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="font-sans antialiased" suppressHydrationWarning>
        {/* Phones: one narrow column. md+: room for the sidebar, wider content (see .app-main in globals.css). */}
        <main className="app-main">
          <div className="mx-auto w-full max-w-md md:max-w-2xl lg:max-w-3xl">{children}</div>
        </main>
        <InstallHint />
        <Nav />
        <RegisterSW />
        <HapticTaps />
        <Celebrations />
        <AppHealth />
      </body>
    </html>
  );
}
