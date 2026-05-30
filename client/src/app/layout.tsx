import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Toaster } from 'react-hot-toast';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'NeuraFix — Autonomous AI Software Factory',
  description: 'Build, Heal, Deploy, Evolve. India\'s first Autonomous AI Software Engineering Platform.',
  keywords: ['AI', 'software factory', 'autonomous', 'code generation', 'India'],
  openGraph: {
    title: 'NeuraFix',
    description: 'Build full-stack software with AI — automatically.',
    url: process.env.NEXT_PUBLIC_APP_URL,
    siteName: 'NeuraFix',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="bg-gray-950 text-white antialiased">
        {children}
        <Toaster
          position="top-right"
          toastOptions={{
            style: { background: '#1e293b', color: '#f1f5f9', border: '1px solid #334155' },
            duration: 4000,
          }}
        />
      </body>
    </html>
  );
}
