import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AppFrame } from '@/components/app-frame';
import { MainNavigation } from '@/components/main-navigation';
import { Panel } from '@/components/panel';

const NotFound = async () => {
  const t = await getTranslations('notFound');
  return (
    <AppFrame navigation={<MainNavigation />}>
      <Panel>
        <div className="m-auto flex flex-col items-center gap-4 p-6 text-center">
          <h1 className="font-heading text-2xl font-semibold">{t('title')}</h1>
          <Link href="/" className="flex h-11 items-center rounded-[10px] bg-accent px-5.5 text-[15px] font-bold text-on-accent">{t('back')}</Link>
        </div>
      </Panel>
    </AppFrame>
  );
};

export default NotFound;
