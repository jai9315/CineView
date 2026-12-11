import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CineView 3D — Screen 1 (IMAX / Dolby)",
  description:
    "Turn a 2D cinema seating map into a real-time 3D auditorium. Sit in any seat, look around, and compare seat quality before booking.",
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
