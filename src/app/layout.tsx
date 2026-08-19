import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "On The Court",
  description: "Mobile-first pickup sports platform",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "On The Court",
    statusBarStyle: "black-translucent"
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#0a0f14"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pl" className="dark">
      <body>{children}</body>
    </html>
  );
}
