import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VertiGO · Questionnaire study",
  description: "Bilingual usability prototype for the VertiGO questionnaire.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
