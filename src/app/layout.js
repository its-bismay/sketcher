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
  icons: { icon: "/sketcher-logo.png" },
};

export const viewport = { width: "device-width", initialScale: 1, interactiveWidget: "resizes-content", colorScheme: "light dark" };

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col"><ThemeProvider>{children}<Toaster richColors={false}/></ThemeProvider></body>
    </html>
  );
}
