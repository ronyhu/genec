import type { Metadata } from 'next';
import { Assistant, JetBrains_Mono, Rubik } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { direction } from '@/i18n/locales';
import { getPreferences } from '@/preferences';
import './globals.css';

const rubik = Rubik({ subsets: ['hebrew', 'latin'], variable: '--font-rubik' });
const assistant = Assistant({ subsets: ['hebrew', 'latin'], variable: '--font-assistant' });
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains-mono' });

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('app');
  return { title: { default: t('name'), template: `%s | ${t('name')}` } };
};

// Wraps every page: language, direction, theme and fonts.
const RootLayout = async ({ children }: { children: React.ReactNode }) => {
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
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
};

export default RootLayout;
