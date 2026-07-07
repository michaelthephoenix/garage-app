import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { FamilyProvider } from '@/lib/store';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Family Graph',
  description:
    'An interactive family graph — real-world relationships rendered as an explorable tree.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} bg-slate-950 text-slate-100 antialiased`}>
        <FamilyProvider>{children}</FamilyProvider>
      </body>
    </html>
  );
}
