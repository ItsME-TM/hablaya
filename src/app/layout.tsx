import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { RegisterSW } from "@/components/RegisterSW";
import { InstallHint } from "@/components/InstallHint";
import { HapticTaps } from "@/components/HapticTaps";
import { Celebrations } from "@/components/Celebrations";
import { AppHealth } from "@/components/AppHealth";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import { TEXT_SIZE_INIT_SCRIPT } from "@/lib/textSize";
import { SplashScreen } from "@/components/SplashScreen";
import { SPLASH_HEAD_SCRIPT } from "@/lib/splash";
import { appleStartupImages } from "@/lib/splashDevices";

export const metadata: Metadata = {
  title: "HablaYa",
  description: "Learn to speak Spanish out loud, one phrase at a time.",
  appleWebApp: {
    capable: true,
    title: "HablaYa",
    statusBarStyle: "default",
    // Launch images iOS shows while the home-screen app starts (they match the intro's first frame).
    startupImage: appleStartupImages,
  },
  icons: { apple: "/apple-touch-icon.png", icon: "/favicon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#e2604f",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: the head scripts may set data-theme / data-text / data-splash on <html> before React loads.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: TEXT_SIZE_INIT_SCRIPT }} />
        {/* Decides before the first paint whether the launch intro plays (once per app launch). */}
        <script dangerouslySetInnerHTML={{ __html: SPLASH_HEAD_SCRIPT }} />
        {/* Next.js only emits "mobile-web-app-capable"; iOS still needs the Apple tag for launch images. */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
      </head>
      <body className="font-sans antialiased" suppressHydrationWarning>
        <SplashScreen />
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
