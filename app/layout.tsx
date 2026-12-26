import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, DM_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Digital Workspace — Your Browser Office Desk',
  description:
    'A local-first browser office desk combining daily focus planning, notes, tasks, habits, learning paths, calendar, alarms, and local folder backup.',
  openGraph: {
    title: 'Digital Workspace — Your Browser Office Desk',
    description:
      'A local-first browser office desk combining daily focus planning, notes, tasks, habits, learning paths, calendar, alarms, and local folder backup.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Digital Workspace — Your Browser Office Desk',
    description:
      'A local-first browser office desk combining daily focus planning, notes, tasks, habits, learning paths, calendar, alarms, and local folder backup.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body
        className="bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 antialiased selection:bg-blue-600/15 selection:text-blue-700 dark:selection:bg-blue-500/25 dark:selection:text-blue-200"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
