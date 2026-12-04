import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "REAL LEVELING",
  description: "Level up your life in the real world.",
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-[#030209] text-gray-200 antialiased min-h-screen flex flex-col`}>
        {/* Simple Header */}
        <header className="border-b border-gray-800 p-6 flex justify-between items-center">
          <h1 className="text-2xl font-bold tracking-widest text-white">REAL LEVELING</h1>
          <nav className="space-x-6 text-sm text-gray-400">
            <a href="/privacy" className="hover:text-white transition-colors">Privacy</a>
            <a href="/terms" className="hover:text-white transition-colors">Terms</a>
            <a href="/delete-account" className="hover:text-white transition-colors">Delete Account</a>
          </nav>
        </header>

        {/* Main Content */}
        <main className="flex-1 max-w-4xl mx-auto w-full p-6 md:p-12">
          {children}
        </main>

        {/* Footer */}
        <footer className="border-t border-gray-800 p-6 mt-12 text-center text-sm text-gray-500">
          <p>© {new Date().getFullYear()} REAL LEVELING. All rights reserved.</p>
          <div className="mt-2 space-x-4">
            <span>Support: reallevling@gmail.com</span>
            <span>Business: rroounak495@gmail.com</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
