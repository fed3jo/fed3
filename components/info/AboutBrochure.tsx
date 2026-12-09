import Image from 'next/image';
import Link from 'next/link';
import { fed3, type Locale } from '@/lib/fed3/config';
import { homeCloudGuideUrl } from '@/lib/fed3/cloud-guide';
import { initiativeInstagramHandle, initiativeInstagramUrl, initiativeSignalGroupUrl } from '@/lib/fed3/public-info';
import { AboutMotionGraphic } from './AboutMotionGraphic';
import styles from './about-brochure.module.css';

const coreApps = [
  { id: 'signal', name: 'Signal', logo: '/app-logos/signal.svg' },
  { id: 'brave', name: 'Brave', logo: '/app-logos/brave.svg' },
  { id: 'proton-mail', name: 'Proton Mail', logo: '/app-logos/proton-mail.svg' },
  { id: 'onlyoffice', name: 'ONLYOFFICE', logo: '/app-logos/onlyoffice.webp' },
  { id: 'nextcloud', name: 'Nextcloud', logo: '/app-logos/nextcloud.svg' },
] as const;

function DoorIcon({ kind }: { kind: 'apps' | 'manual' | 'communities' | 'instagram' }) {
  const common = { viewBox: '0 0 24 24', width: 19, height: 19, fill: 'none', stroke: 'currentColor', strokeWidth: 1.85, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
  if (kind === 'apps') {
    return <svg {...common}><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><path d="M17 13.5v7M13.5 17h7" /></svg>;
  }
  if (kind === 'manual') {
    return <svg {...common}><path d="M4 5.5C6.5 4 9.5 4 12 5.5 14.5 4 17.5 4 20 5.5V19c-2.5-1.5-5.5-1.5-8 0-2.5-1.5-5.5-1.5-8 0zM12 5.5V19" /></svg>;
  }
  if (kind === 'communities') {
    return <svg {...common}><path d="M12 3.5a8.5 8.5 0 0 0-7.4 12.7L3.5 20.5l4.4-1.1A8.5 8.5 0 1 0 12 3.5Z" /><path d="M8.5 10.5h7M8.5 13.5h4.5" /></svg>;
  }
  return <svg {...common}><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="3.8" /><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" /></svg>;
}

export function AboutBrochure({ locale }: { locale: Locale }) {
  const ar = locale === 'ar';
  const t = (arabic: string, english: string) => (ar ? arabic : english);
  const routes = fed3.routes[locale];
  const arrow = ar ? '←' : '→';

  const quickDoors = [
    {
      id: 'alternatives',
      kind: 'apps' as const,
      href: routes.alternatives,
      external: false,
      title: t('البدائل العملية', 'Alternatives'),
      sub: t('5 تطبيقات + 3D', '5 apps + 3D'),
      tone: 'orange' as const,
    },
    {
      id: 'manual',
      kind: 'manual' as const,
      href: routes['home-cloud'],
      external: false,
      title: t('المانوال', 'The manual'),
      sub: t('دليل Nextcloud', 'Nextcloud guide'),
      tone: 'glass' as const,
    },
    {
      id: 'communities',
      kind: 'communities' as const,
      href: routes.communities,
      external: false,
      title: t('المجتمعات الرقمية', 'Communities'),
      sub: t('مجتمع Signal', 'Signal group'),
      tone: 'indigo' as const,
    },
    {
      id: 'instagram',
      kind: 'instagram' as const,
      href: initiativeInstagramUrl,
      external: true,
      title: t('إنستغرام', 'Instagram'),
      sub: initiativeInstagramHandle,
      tone: 'purple' as const,
    },
  ];

  const steps = [
    [t('01', '01'), t('راجع الأذونات', 'Review permissions'), t('أوقف الكاميرا والمايك والموقع الدائم عن التطبيقات غير الضرورية.', 'Turn off camera, mic, and always-on location for apps that do not need them.')],
    [t('02', '02'), t('فعّل التحقق بخطوتين', 'Enable 2-step verification'), t('أضف رمز حماية إضافي لحساباتك الأساسية (البريد وإنستغرام والمراسلة).', 'Add a second lock to your core email, Instagram, and messaging accounts.')],
    [t('03', '03'), t('ابدأ ببديل واحد بس', 'Start with one alternative'), t('جرّب تطبيقًا واحدًا هالأسبوع لحالك أو مع شخص بتعرفه.', 'Try a single alternative this week on your own or with someone you know.')],
  ] as const;

  return (
    <div className={styles.brochure} data-about-brochure>
      <section className={styles.cover} aria-labelledby="brochure-title">
        <div className={styles.coverTop}>
          <div className={styles.coverMark}>
            <span className={styles.logoBadge}>
              <Image src="/fed3-logo.svg" width={34} height={23} alt="" />
            </span>
            <p className={styles.brandLine}>
              <strong><bdi>Fed3</bdi></strong>
              <span aria-hidden="true">·</span>
              <span className={styles.tagline}>{t('بياناتك. قرارك!', 'Your data. Your decision!')}</span>
            </p>
          </div>
          <span className={styles.originCity}>{t('عمّان · رواد التنمية', 'Amman · Ruwwad')}</span>
        </div>

        <h1 id="brochure-title" className={styles.coverTitle}>
          {ar
            ? <>صورك وبياناتك وشغلك… <mark className={styles.hlDark}>مين بتحكّم فيهم؟</mark></>
            : <>Your photos, data, and work… <mark className={styles.hlDark}>who controls them?</mark></>}
        </h1>
        <p className={styles.coverLead}>
          {t(
            'ما بنطلب تترك التكنولوجيا — اختَر مسارك وابدأ بخطوة وحدة اليوم.',
            'We do not ask you to quit tech — pick your path and start with one step today.'
          )}
        </p>

        <nav className={styles.quickGrid} aria-label={t('بوابات البروشور السريعة', 'Brochure quick doors')} data-brochure-quick>
          {quickDoors.map(door => {
            const tileTone =
              door.tone === 'orange'
                ? styles.quickTilePrimary
                : door.tone === 'purple'
                  ? styles.quickTileInsta
                  : door.tone === 'indigo'
                    ? styles.quickTileIndigo
                    : styles.quickTileGlass;

            const inner = (
              <>
                <span className={styles.quickIconWrap}><DoorIcon kind={door.kind} /></span>
                <span className={styles.quickText}>
                  <strong>{door.title}</strong>
                  <small>{door.external ? <bdi dir="ltr">{door.sub}</bdi> : door.sub}</small>
                </span>
                <span className={styles.quickArrow} aria-hidden="true">{door.external ? '↗' : arrow}</span>
              </>
            );

            return door.external ? (
              <a
                key={door.id}
                href={door.href}
                target="_blank"
                rel="noopener noreferrer"
                className={`${styles.quickTile} ${tileTone}`}
                data-quick-door={door.id}
              >
                {inner}
              </a>
            ) : (
              <Link
                key={door.id}
                href={door.href}
                className={`${styles.quickTile} ${tileTone}`}
                data-quick-door={door.id}
              >
                {inner}
              </Link>
            );
          })}
        </nav>
      </section>

      <AboutMotionGraphic locale={locale} />

      <section className={styles.doorsSection} aria-labelledby="doors-heading" data-brochure-doors>
        <div className={styles.sectionHeader}>
          <h2 id="doors-heading">
            {ar
              ? <>اختَر <mark className={styles.hlOrange}>من وين تبدأ</mark></>
              : <>Pick where to <mark className={styles.hlOrange}>start today</mark></>}
          </h2>
          <p>{t('أربع بوابات مختصرة توصلّك مباشرة للبدائل أو المانوال أو المجتمعات أو إنستغرام.', 'Four concise doors directly to alternatives, the manual, communities, and Instagram.')}</p>
        </div>

        <div className={styles.doorsGrid}>
          <article className={`${styles.doorCard} ${styles.doorFeatured}`} data-door-card="alternatives">
            <div className={styles.doorBody}>
              <div className={styles.doorMeta}>
                <span className={styles.doorBadgeOrange}><DoorIcon kind="apps" /></span>
                <span className={styles.doorLabel}>{t('01 · البدائل واللعبة', '01 · Apps & Game')}</span>
              </div>
              <h3>{t('البدائل العملية ولعبة «مكشوف»', 'Practical alternatives & Exposed 3D')}</h3>
              <p>
                {ar
                  ? <>قارن تطبيقاتك اليومية مع بدائل <mark className={styles.hlOrange}>بمصادرها الرسمية</mark> وجرّب محاكاة الخصوصية التفاعلية.</>
                  : <>Compare everyday apps with <mark className={styles.hlOrange}>source-backed</mark> open alternatives and play the 3D simulation.</>}
              </p>

              <div className={styles.appChips} aria-label={t('اختصارات البدائل الخمسة', 'Five core alternative shortcuts')}>
                {coreApps.map(item => (
                  <Link
                    key={item.id}
                    href={`${routes.alternatives}?app=${item.id}#comparison`}
                    className={styles.appChip}
                    data-app-shortcut={item.id}
                  >
                    <Image src={item.logo} width={18} height={18} alt="" unoptimized />
                    <strong><bdi dir="ltr">{item.name}</bdi></strong>
                  </Link>
                ))}
              </div>
            </div>

            <div className={styles.doorActionsPair}>
              <Link href={routes.alternatives} className={styles.btnOrange}>
                {t('افتح البدائل', 'Open alternatives')} <span aria-hidden="true">{arrow}</span>
              </Link>
              <Link href={`${routes.alternatives}#game`} className={styles.btnOutline}>
                {t('العب «مكشوف»', 'Play Exposed')} <span aria-hidden="true">{arrow}</span>
              </Link>
            </div>
          </article>

          <article className={`${styles.doorCard} ${styles.doorNavy}`} data-door-card="manual">
            <div className={styles.doorBody}>
              <div className={styles.doorMeta}>
                <span className={styles.doorBadgeNavy}><DoorIcon kind="manual" /></span>
                <span className={styles.doorLabel}>{t('02 · المانوال', '02 · The Manual')}</span>
              </div>
              <h3>{t('المانوال — دليل السحابة المحلية', 'The manual — Home-Cloud guide')}</h3>
              <p>
                {ar
                  ? <>حوّل <mark className={styles.hlOrange}>جهازًا متوافقًا</mark> لسحابة Nextcloud خاصة بمؤسستك خطوة بخطوة وبدون اشتراك.</>
                  : <>Turn <mark className={styles.hlOrange}>suitable hardware</mark> into a private Nextcloud server step by step with zero fees.</>}
              </p>
            </div>
            <div className={styles.doorFooter}>
              <div className={styles.doorActionsPair}>
                <Link href={routes['home-cloud']} className={styles.btnNavy}>
                  {t('افتح المانوال', 'Open manual')} <span aria-hidden="true">{arrow}</span>
                </Link>
                <a href={homeCloudGuideUrl} target="_blank" rel="noopener noreferrer" className={styles.btnOutline}>
                  {t('Google Docs', 'Google Docs')} <span aria-hidden="true">↗</span>
                </a>
              </div>
              <Link href={`${routes['home-cloud']}#cloud-readiness`} className={styles.textLink}>
                {t('استبيان جاهزية المؤسسة', 'Organization readiness survey')} <span aria-hidden="true">{arrow}</span>
              </Link>
            </div>
          </article>

          <article className={`${styles.doorCard} ${styles.doorPurple}`} data-door-card="communities">
            <div className={styles.doorBody}>
              <div className={styles.doorMeta}>
                <span className={styles.doorBadgePurple}><DoorIcon kind="communities" /></span>
                <span className={styles.doorLabel}>{t('03 · المجتمعات', '03 · Communities')}</span>
              </div>
              <h3>{t('المجتمعات الرقمية على Signal', 'Digital communities on Signal')}</h3>
              <p>
                {ar
                  ? <>تعلّم وجرّب <mark className={styles.hlPurple}>مع ناس بتعرفهم</mark> واحصل على دعم عملي داخل مجتمع Signal وورشاتنا.</>
                  : <>Learn and test <mark className={styles.hlPurple}>with people you know</mark> inside our Signal community and workshops.</>}
              </p>
            </div>
            <div className={styles.doorActionsPair}>
              <Link href={routes.communities} className={styles.btnPurple}>
                {t('صفحة المجتمعات', 'Communities')} <span aria-hidden="true">{arrow}</span>
              </Link>
              <a href={initiativeSignalGroupUrl} target="_blank" rel="noopener noreferrer" className={styles.btnOutline}>
                {t('قروب Signal', 'Signal group')} <span aria-hidden="true">↗</span>
              </a>
            </div>
          </article>

          <article className={`${styles.doorCard} ${styles.doorInsta}`} data-door-card="instagram">
            <div className={styles.doorBody}>
              <div className={styles.doorMeta}>
                <span className={styles.doorBadgeInsta}><DoorIcon kind="instagram" /></span>
                <span className={styles.doorLabel}>{t('04 · إنستغرام', '04 · Instagram')}</span>
              </div>
              <h3>
                {t('صفحة إنستغرام', 'Instagram')} · <bdi dir="ltr" className={styles.instaHandleInline}>{initiativeInstagramHandle}</bdi>
              </h3>
              <p>
                {ar
                  ? <>ريلز قصيرة بالأردني، خطوات حماية <mark className={styles.hlOrange}>بدقيقة وحدة</mark>، ومواعيد ورشات عمّان.</>
                  : <>Short Jordanian reels, <mark className={styles.hlOrange}>one-minute</mark> privacy tips, and Amman workshop updates.</>}
              </p>
            </div>
            <div className={styles.doorActionsSingle}>
              <a href={initiativeInstagramUrl} target="_blank" rel="noopener noreferrer" className={styles.btnNavy}>
                {t('افتح صفحة @fed3.ngo على إنستغرام', 'Open @fed3.ngo on Instagram')} <span aria-hidden="true">↗</span>
              </a>
            </div>
          </article>
        </div>
      </section>

      <section className={styles.checklistSection} aria-labelledby="checklist-heading">
        <div className={styles.sectionHeader}>
          <h2 id="checklist-heading">
            {ar
              ? <>3 خطوات عملية <mark className={styles.hlOrange}>بدقيقتين</mark></>
              : <>3 practical steps <mark className={styles.hlOrange}>in two minutes</mark></>}
          </h2>
        </div>
        <ol className={styles.checklistCard}>
          {steps.map(([num, title, body]) => (
            <li key={num} className={styles.checklistRow}>
              <span className={styles.stepNum}><bdi dir="ltr">{num}</bdi></span>
              <div className={styles.checklistText}>
                <strong>{title}</strong>
                <span>{body}</span>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.closingStrip} aria-labelledby="closing-heading">
        <p id="closing-heading" className={styles.closingNote}>
          {t(
            'مبادرة تطوعية من برنامج اليافعين في مؤسسة رواد التنمية (عمّان) — المقارنات مبنية على المصادر الرسمية المنشورة وليست تدقيقًا أمنيًا مستقلًا.',
            'Youth-program volunteers at Ruwwad Al Tanmeya (Amman) — comparisons reflect official documentation and are not independent security audits.'
          )}
        </p>
        <div className={styles.closingLinks}>
          <Link href={routes.contact} className={styles.closingBtn}>
            {t('راسلنا', 'Email us')} <span aria-hidden="true">{arrow}</span>
          </Link>
          <Link href={routes.privacy} className={styles.closingGhost}>
            {t('الخصوصية', 'Privacy')}
          </Link>
          <Link href={routes.home} className={styles.closingGhost}>
            {t('الرئيسية', 'Home')}
          </Link>
        </div>
      </section>
    </div>
  );
}
