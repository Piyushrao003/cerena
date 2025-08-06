// src/app/layout.tsx
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "../styles/globals.css";
import '../styles/profile.css';
import { AuthProvider } from "../context/AuthContext"; // Import our new AuthProvider

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Cerena - Your AI Study Buddy",
  description: "Get instant help with your studies.",
  icons: { // ⭐ ADDED: Favicon configuration ⭐
    icon: '/favicon.png', // Path to your favicon.png in the public folder
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <AuthProvider> {/* Wrap the entire app with the AuthProvider */}
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}