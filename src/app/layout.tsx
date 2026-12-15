import type { Metadata } from 'next';
import { Assistant, JetBrains_Mono, Rubik } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Sidebar } from '@/components/sidebar';
import { direction } from '@/i18n/locales';
import { getPreferences } from '@/preferences';
import './globals.css';

const rubik = Rubik({ subsets: ['hebrew', 'latin'], variable: '--font-rubik' });
const assistant = Assistant({ subsets: ['hebrew', 'latin'], variable: '--font-assistant' });
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains-mono' });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app');
  return { title: { default: t('name'), template: `%s | ${t('name')}` } };
}

// The frame around every page. It stays in place while you move between pages.
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, theme } = await getPreferences();
  return (
    <html
      lang={locale}
      dir={direction(locale)}
      data-theme={theme}
      className={`${rubik.variable} ${assistant.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans antialiased">
        <NextIntlClientProvider>
          <div className="flex min-h-dvh flex-col lg:flex-row">
            <Sidebar />
            <main className="flex min-w-0 flex-1 p-2 lg:p-3 lg:ps-0">{children}</main>
          </div>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
