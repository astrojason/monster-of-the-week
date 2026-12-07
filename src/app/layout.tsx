import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { AuthProvider } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";
import { Toaster } from "@/components/Toaster";
import pkg from "../../package.json";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Monster of the Week - Campaign Tracker",
  description: "Track hunters, mysteries, and sessions for your MotW campaign",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen flex flex-col bg-background text-foreground`}
      >
        <AuthProvider>
          <Navbar />
          <main className="container mx-auto flex-1 px-4 py-6 max-w-7xl">
            {children}
          </main>
          <footer className="sticky bottom-0 z-40 border-t border-border bg-surface py-2">
            <div className="container mx-auto px-4 max-w-7xl flex justify-end">
              <Link href="/changelog" className="text-xs text-muted hover:text-foreground transition-colors font-mono">
                v{pkg.version}
              </Link>
            </div>
          </footer>
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}
