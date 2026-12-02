import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'J. — Premier Talent & CV Architecture Platform',
  description:
    'J. — Premier Talent and CV matching platform with intelligent parsing, candidate & employer dashboards, real-time compatibility analytics, and an integrated Career Assistant.',
  openGraph: {
    title: 'J.',
    description:
      'J. — Premier Talent and CV matching platform with intelligent parsing, candidate & employer dashboards, real-time compatibility analytics, and an integrated Career Assistant.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'J.',
    description:
      'J. — Premier Talent and CV matching platform with intelligent parsing, candidate & employer dashboards, real-time compatibility analytics, and an integrated Career Assistant.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full bg-[#F6F2E9] text-[#292929] antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;0,6..72,700;1,6..72,400;1,6..72,600&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="h-full bg-[#F6F2E9] text-[#292929] selection:bg-[#243247] selection:text-white">
        <div id="root" className="min-h-full bg-[#F6F2E9]">
          {children}
        </div>
      </body>
    </html>
  );
}
