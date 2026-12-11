import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CineView — Book movie tickets in Vijayawada",
  description:
    "Book tickets at Capital Cinemas, INOX LEPL Icon and Cinepolis PVP Square in Vijayawada, Andhra Pradesh. Every 3D hall is rebuilt from the exact 2D seat map — sit in your seat before you pay.",
};

export const viewport: Viewport = {
  themeColor: "#0b0d12",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
