import { Geist, Geist_Mono } from "next/font/google";
import "@xyflow/react/dist/style.css";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/layout/theme-provider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "Sketcher — AI diagrams and design docs",
  description: "Turn a prompt into editable architecture diagrams, database schemas and technical documents.",
  icons: { icon: "/Sketcher%20AI%20Canvas%20Logo.png" },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head><meta name="color-scheme" content="light dark" /></head>
      <body className="min-h-full flex flex-col"><ThemeProvider>{children}<Toaster richColors={false}/></ThemeProvider></body>
    </html>
  );
}
