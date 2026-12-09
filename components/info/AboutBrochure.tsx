import Image from 'next/image';
import Link from 'next/link';
import { fed3, type Locale } from '@/lib/fed3/config';
import { homeCloudGuideUrl } from '@/lib/fed3/cloud-guide';
import { initiativeInstagramHandle, initiativeInstagramUrl, initiativeSignalGroupUrl } from '@/lib/fed3/public-info';
import { AboutMotionGraphic } from './AboutMotionGraphic';
import styles from './about-brochure.module.css';

const coreApps = [
  { id: 'signal', name: 'Signal', logo: '/app-logos/signal.svg', arCurrent: 'بديل WhatsApp', enCurrent: 'For WhatsApp' },
  { id: 'brave', name: 'Brave', logo: '/app-logos/brave.svg', arCurrent: 'بديل Chrome', enCurrent: 'For Chrome' },
  { id: 'proton-mail', name: 'Proton Mail', logo: '/app-logos/proton-mail.svg', arCurrent: 'بديل Gmail', enCurrent: 'For Gmail' },
  { id: 'onlyoffice', name: 'ONLYOFFICE', logo: '/app-logos/onlyoffice.webp', arCurrent: 'بديل Docs', enCurrent: 'For Docs' },
  { id: 'nextcloud', name: 'Nextcloud', logo: '/app-logos/nextcloud.svg', arCurrent: 'بديل Drive', enCurrent: 'For Drive' },
] as const;

function DoorIcon({ kind }: { kind: 'apps' | 'manual' | 'communities' | 'instagram' }) {
  const common = { viewBox: '0 0 24 24', width: 21, height: 21, fill: 'none', stroke: 'currentColor', strokeWidth: 1.85, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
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
      tag: t('5 تطبيقات + 3D', '5 apps + 3D'),
      title: t('البدائل العملية', 'Alternatives'),
      sub: t('قارن وحمّل + مكشوف', 'Apps & Exposed game'),
      tone: 'orange' as const,
    },
    {
      id: 'manual',
      kind: 'manual' as const,
      href: routes['home-cloud'],
      external: false,
      tag: t('دليل Nextcloud', 'Nextcloud guide'),
      title: t('المانوال', 'The manual'),
      sub: t('دليل السحابة المحلية', 'Home-Cloud manual'),
      tone: 'navy' as const,
    },
    {
      id: 'communities',
      kind: 'communities' as const,
      href: routes.communities,
      external: false,
      tag: t('مفتوح الآن', 'Open now'),
      title: t('المجتمعات الرقمية', 'Communities'),
      sub: t('قروبات Signal والورش', 'Signal & workshops'),
      tone: 'indigo' as const,
    },
    {
      id: 'instagram',
      kind: 'instagram' as const,
      href: initiativeInstagramUrl,
      external: true,
      tag: t('ريلز وتوعية', 'Reels & tips'),
      title: t('إنستغرام', 'Instagram'),
      sub: initiativeInstagramHandle,
      tone: 'purple' as const,
    },
  ];

  const steps = [
    [t('01', '01'), t('راجع أذونات تطبيقاتك', 'Review app permissions'), t('وقّف صلاحيات الكاميرا والمايك عن التطبيقات اللي ما بتحتاجها، وخلّي الموقع «أثناء الاستخدام فقط».', 'Turn off camera and mic permissions apps do not need, and switch location to “While Using”.')],
    [t('02', '02'), t('فعّل التحقق بخطوتين', 'Turn on 2-step verification'), t('أضف قفل حماية إضافي لحساباتك الأساسية مثل البريد وإنستغرام والمراسلة.', 'Add an extra protection lock to your main email, Instagram, and messaging accounts.')],
    [t('03', '03'), t('ابدأ ببديل واحد بس', 'Start with just one alternative'), t('جرّب تطبيقًا واحدًا هالأسبوع لحالك أو مع شخص بتعرفه، وشوف كيف بفرق معك.', 'Try one practical app this week on your own or with someone you know.')],
  ] as const;

  return (
    <div className={styles.brochure} data-about-brochure>
      <section className={styles.cover} aria-labelledby="brochure-title">
        <div className={styles.coverTop}>
          <div className={styles.coverMark}>
            <span className={styles.logoBadge}>
              <Image src="/fed3-logo.svg" width={40} height={27} alt="" />
            </span>
            <div>
              <strong className={styles.brandName}><bdi>Fed3</bdi></strong>
              <span className={styles.tagline}>{t('بياناتك. قرارك!', 'Your data. Your decision!')}</span>
            </div>
          </div>
          <p className={styles.originPill}>{t('مبادرة السيادة الرقمية · عمّان', 'Digital Sovereignty Initiative · Amman')}</p>
        </div>

        <h1 id="brochure-title" className={styles.coverTitle}>
          {ar
            ? <>صورك وبياناتك وشغلك… <mark className={styles.hlDark}>مين بتحكّم فيهم؟</mark></>
            : <>Your photos, data, and work… <mark className={styles.hlDark}>who controls them?</mark></>}
        </h1>
        <p className={styles.coverLead}>
          {ar
            ? <>ما بنطلب تترك التكنولوجيا. هذا بروشورك السريع لتفهم شو بصير لبياناتك، وتفتح <mark className={styles.hlDarkInline}>البدائل العملية</mark> أو <mark className={styles.hlDarkInline}>المانوال</mark> أو <mark className={styles.hlDarkInline}>مجتمع Signal</mark> وصفحة إنستغرام <mark className={styles.hlDarkInline}>بخطوة وحدة</mark>.</>
            : <>We do not ask you to quit tech. This is your quick brochure to understand your data and open <mark className={styles.hlDarkInline}>practical alternatives</mark>, <mark className={styles.hlDarkInline}>the manual</mark>, <mark className={styles.hlDarkInline}>Signal communities</mark>, and Instagram <mark className={styles.hlDarkInline}>in one tap</mark>.</>}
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
                <span className={styles.quickHead}>
                  <span className={styles.quickIconWrap}><DoorIcon kind={door.kind} /></span>
                  <span className={styles.quickTag}>
                    {door.id === 'communities' && <i className={styles.liveDot} aria-hidden="true" />}
                    {door.tag}
                  </span>
                </span>
                <span className={styles.quickBody}>
                  <span className={styles.quickText}>
                    <strong>{door.title}</strong>
                    <small>{door.external ? <bdi dir="ltr">{door.sub}</bdi> : door.sub}</small>
                  </span>
                  <span className={styles.quickArrow} aria-hidden="true">{door.external ? '↗' : arrow}</span>
                </span>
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
              ? <>ابدأ من المسار اللي <mark className={styles.hlOrange}>بناسبك اليوم</mark></>
              : <>Start from the door that <mark className={styles.hlOrange}>fits your day</mark></>}
          </h2>
          <p>{t('كل مسار بوصلك لأداة أو دليل جاهز للتجربة العملية مباشرة.', 'Each door opens a tool or guide ready for practical use.')}</p>
        </div>

        <div className={styles.doorsGrid}>
          <article className={`${styles.doorCard} ${styles.doorFeatured}`} data-door-card="alternatives">
            <div className={styles.doorBody}>
              <div className={styles.doorMeta}>
                <span className={styles.doorBadgeOrange}><DoorIcon kind="apps" /></span>
                <span className={styles.doorLabel}>{t('المسار 01 · التطبيقات واللعبة', 'Track 01 · Apps & Game')}</span>
              </div>
              <h3>{t('البدائل العملية ومقارنة الخصوصية', 'Practical alternatives & privacy comparisons')}</h3>
              <p>
                {ar
                  ? <>مقارنات واضحة <mark className={styles.hlOrange}>بمصادرها الرسمية</mark> بين التطبيقات اليومية والبدائل مفتوحة المصدر، مع خطوات تنزيل سهلة و<mark className={styles.hlPurple}>لعبة «مكشوف»</mark> التفاعلية.</>
                  : <>Comparisons <mark className={styles.hlOrange}>backed by official sources</mark> between everyday apps and open alternatives, with simple download steps and the interactive 3D game <mark className={styles.hlPurple}>Exposed</mark>.</>}
              </p>

              <div className={styles.appChips} aria-label={t('اختصارات البدائل الخمسة', 'Five core alternative shortcuts')}>
                {coreApps.map(item => (
                  <Link
                    key={item.id}
                    href={`${routes.alternatives}?app=${item.id}#comparison`}
                    className={styles.appChip}
                    data-app-shortcut={item.id}
                  >
                    <Image src={item.logo} width={22} height={22} alt="" unoptimized />
                    <span className={styles.appChipText}>
                      <strong><bdi dir="ltr">{item.name}</bdi></strong>
                      <small>{ar ? item.arCurrent : item.enCurrent}</small>
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            <div className={styles.doorActions}>
              <Link href={routes.alternatives} className={styles.btnOrange}>
                {t('افتح دليل البدائل', 'Open alternatives guide')} <span aria-hidden="true">{arrow}</span>
              </Link>
              <Link href={`${routes.alternatives}#game`} className={styles.btnOutline}>
                {t('العب «مكشوف» 3D', 'Play Exposed 3D')} <span aria-hidden="true">{arrow}</span>
              </Link>
            </div>
          </article>

          <article className={`${styles.doorCard} ${styles.doorNavy}`} data-door-card="manual">
            <div className={styles.doorBody}>
              <div className={styles.doorMeta}>
                <span className={styles.doorBadgeNavy}><DoorIcon kind="manual" /></span>
                <span className={styles.doorLabel}>{t('المسار 02 · المانوال', 'Track 02 · The Manual')}</span>
              </div>
              <h3>{t('المانوال — دليل السحابة المحلية', 'The manual — Home-Cloud guide')}</h3>
              <p>
                {ar
                  ? <>دليل عملي خطوة بخطوة لتحويل <mark className={styles.hlOrange}>جهاز متوافق</mark> إلى سحابة خاصة لمؤسستك أو فريقك باستخدام Nextcloud <mark className={styles.hlOrange}>بدون اشتراك شهري</mark>.</>
                  : <>A step-by-step handbook for turning <mark className={styles.hlOrange}>suitable hardware</mark> into a private cloud with Nextcloud and <mark className={styles.hlOrange}>no monthly fees</mark>.</>}
              </p>
            </div>
            <div className={styles.doorActions}>
              <Link href={routes['home-cloud']} className={styles.btnNavy}>
                {t('افتح صفحة المانوال', 'Open manual page')} <span aria-hidden="true">{arrow}</span>
              </Link>
              <a href={homeCloudGuideUrl} target="_blank" rel="noopener noreferrer" className={styles.btnOutline}>
                {t('الدليل المصوّر (Google Docs)', 'Illustrated guide (Google Docs)')} <span aria-hidden="true">↗</span>
              </a>
              <Link href={`${routes['home-cloud']}#cloud-readiness`} className={styles.textLink}>
                {t('استبيان جاهزية المؤسسة', 'Organization readiness survey')} <span aria-hidden="true">{arrow}</span>
              </Link>
            </div>
          </article>

          <article className={`${styles.doorCard} ${styles.doorPurple}`} data-door-card="communities">
            <div className={styles.doorBody}>
              <div className={styles.doorMeta}>
                <span className={styles.doorBadgePurple}><DoorIcon kind="communities" /></span>
                <span className={styles.doorLabel}>{t('المسار 03 · المجتمعات', 'Track 03 · Communities')}</span>
              </div>
              <h3>{t('المجتمعات الرقمية على Signal', 'Digital communities on Signal')}</h3>
              <p>
                {ar
                  ? <>جرّب البدائل <mark className={styles.hlPurple}>مع ناس بتعرفهم</mark> واسأل عن أي خطوة وقفت عندها داخل <mark className={styles.hlPurple}>مجتمع Signal</mark> ومسارات الورش وسفراء التحوّل.</>
                  : <>Try alternatives <mark className={styles.hlPurple}>with people you know</mark> and get real help inside our <mark className={styles.hlPurple}>Signal community</mark>, workshops, and peer tracks.</>}
              </p>
            </div>
            <div className={styles.doorActions}>
              <Link href={routes.communities} className={styles.btnPurple}>
                {t('استكشف المجتمعات الرقمية', 'Explore digital communities')} <span aria-hidden="true">{arrow}</span>
              </Link>
              <a href={initiativeSignalGroupUrl} target="_blank" rel="noopener noreferrer" className={styles.btnOutline}>
                {t('انضم لمجتمع Signal مباشرة', 'Join Signal community directly')} <span aria-hidden="true">↗</span>
              </a>
            </div>
          </article>

          <article className={`${styles.doorCard} ${styles.doorInsta}`} data-door-card="instagram">
            <div className={styles.doorBody}>
              <div className={styles.doorMeta}>
                <span className={styles.doorBadgeInsta}><DoorIcon kind="instagram" /></span>
                <span className={styles.doorLabel}>{t('المسار 04 · إنستغرام', 'Track 04 · Instagram')}</span>
              </div>
              <h3>{t('صفحة إنستغرام الرسمية', 'Official Instagram page')}</h3>
              <p className={styles.instaHandleLine}><bdi dir="ltr">{initiativeInstagramHandle}</bdi></p>
              <p>
                {ar
                  ? <>ريلز قصيرة بالأردني، خطوات خصوصية <mark className={styles.hlOrange}>بدقيقة وحدة</mark>، وكاروسيلات عن البدائل الرقمية ومواعيد ورشاتنا الجاية.</>
                  : <>Short Jordanian reels, <mark className={styles.hlOrange}>one-minute</mark> privacy steps, carousels on digital alternatives, and upcoming workshop dates.</>}
              </p>
            </div>
            <div className={styles.doorActions}>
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
              ? <>3 خطوات عملية تقدر تبدأ فيها <mark className={styles.hlOrange}>بدقيقتين</mark></>
              : <>3 practical steps you can do <mark className={styles.hlOrange}>in two minutes</mark></>}
          </h2>
          <p>{t('مستوحاة من ظهر بروشور Fed3 المطبوع — خطوات صغيرة بتفرق فورًا.', 'From the back of the printed Fed3 brochure — small steps that make an immediate difference.')}</p>
        </div>
        <ol className={styles.stepsGrid}>
          {steps.map(([num, title, body]) => (
            <li key={num} className={styles.stepCard}>
              <span className={styles.stepNum}><bdi dir="ltr">{num}</bdi></span>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.closingStrip} aria-labelledby="closing-heading">
        <div className={styles.closingText}>
          <h2 id="closing-heading">{t('عن الفريق والشفافية', 'About the team & transparency')}</h2>
          <p>
            {t(
              'يقود Fed3 متطوعون من برنامج اليافعين في مؤسسة رواد التنمية في عمّان، الأردن. جميع المقارنات مبنية على الوثائق الرسمية المنشورة للناشرين وليست تدقيقًا أمنيًا مستقلًا أو استشارة قانونية.',
              'Fed3 is led by youth-program volunteers at Ruwwad Al Tanmeya in Amman, Jordan. All comparisons reflect official publisher documentation and are not independent security audits or legal advice.'
            )}
          </p>
        </div>
        <div className={styles.closingLinks}>
          <Link href={routes.contact} className={styles.closingBtn}>
            {t('راسل الفريق (Proton Mail)', 'Email the team (Proton Mail)')} <span aria-hidden="true">{arrow}</span>
          </Link>
          <Link href={routes.privacy} className={styles.closingGhost}>
            {t('خصوصيتك على الموقع', 'Site privacy')}
          </Link>
          <Link href={routes.home} className={styles.closingGhost}>
            {t('الرئيسية التفاعلية', 'Interactive home')}
          </Link>
        </div>
      </section>
    </div>
  );
}
