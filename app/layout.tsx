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
      <body>{children}</body>
    </html>
  );
}
