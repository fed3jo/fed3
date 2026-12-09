import Image from 'next/image';
import Link from 'next/link';
import { fed3, type Locale } from '@/lib/fed3/config';
import { infoCopy, type InfoSection } from '@/lib/fed3/public-info';
import { SiteLinks } from '@/components/shared/SiteLinks';
import { AboutBrochure } from './AboutBrochure';
import { ContactView } from './ContactView';
import { PrivacyView } from './PrivacyView';
import styles from './info.module.css';

export function InfoPage({ locale, section }: { locale: Locale; section: InfoSection }) {
  const ar = locale === 'ar';
  const t = (arabic: string, english: string) => (ar ? arabic : english);
  const cmsEnabled = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY);
  const singaporeDatabase = process.env.SUPABASE_URL?.replace(/\/$/, '') === 'https://jqmzfieiwtxkswsrdpjr.supabase.co';
  const routes = fed3.routes[locale];
  const other = ar ? 'en' : 'ar';

  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#info-main">{t('انتقل إلى المحتوى', 'Skip to content')}</a>
      <header className={styles.header}>
        <Link href={routes.home} className={styles.brand} aria-label={t('Fed3، الرئيسية', 'Fed3, home')}>
          <Image src="/fed3-logo.svg" width={46} height={31} alt="" />
          <bdi>Fed3</bdi>
        </Link>
        <nav aria-label={t('صفحات المبادرة', 'Initiative pages')}>
          {(['about', 'privacy', 'contact'] as const).map(id => (
            <Link key={id} href={routes[id]} aria-current={section === id ? 'page' : undefined}>
              {infoCopy[locale][id].title}
            </Link>
          ))}
        </nav>
        <Link className={styles.language} href={fed3.routes[other][section]} lang={other} dir={ar ? 'ltr' : 'rtl'}>
          {ar ? 'English' : 'العربية'}
        </Link>
      </header>
      <main id="info-main" className={styles.main} tabIndex={-1}>
        {section === 'about' && <AboutBrochure locale={locale} />}
        {section === 'contact' && <ContactView locale={locale} />}
        {section === 'privacy' && <PrivacyView locale={locale} cmsEnabled={cmsEnabled} singaporeDatabase={singaporeDatabase} />}
      </main>
      <footer className={styles.footer}>
        <SiteLinks locale={locale} />
        <Link href={routes.home}>{t('العودة للرئيسية', 'Back to home')}</Link>
        <p><bdi>© 2026 Fed3</bdi></p>
      </footer>
    </div>
  );
}
