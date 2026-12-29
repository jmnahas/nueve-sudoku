import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nueve · Sudoku",
  description:
    "Jugá al sudoku, elegí entre cinco dificultades y competí por Elo en el ranking mundial de Nueve.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es-AR">
      <head>
        <link
          rel="preload"
          href="/dm-sans.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fraunces.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
