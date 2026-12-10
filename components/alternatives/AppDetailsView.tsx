import { DownloadLink } from '@/components/engagement/DownloadLink';
import { SiteLinks } from '@/components/shared/SiteLinks';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { categories, reviewDate, type Alternative } from '@/lib/fed3/alternatives';
import { fed3, isLocale } from '@/lib/fed3/config';
import { AlternativesHeader } from '@/components/alternatives/AlternativesHeader';
import { AppLogo } from '@/components/alternatives/AppLogo';
import { DirectionalArrow, DownloadIcon } from '@/components/alternatives/DirectionalArrow';
import styles from '@/components/alternatives/alternatives.module.css';
import { AppUseVisual } from '@/components/alternatives/AppUseVisual';
import { ComparisonExplorer } from '@/components/alternatives/ComparisonExplorer';
import { AppFacts } from '@/components/alternatives/AppFacts';

import type { Locale } from '@/lib/fed3/config';
import { CatalogProvider } from './CatalogContext';
export function AppDetailsView({app,locale,catalog=[app],preview=false}:{app:Alternative;locale:Locale;catalog?:Alternative[];preview?:boolean}) {
  const other = locale === 'ar' ? 'en' : 'ar';
  const c = locale === 'ar' ? {
    directory: 'دليل البدائل', replacement: 'بديل لـ', download: 'تنزيل التطبيق', official: 'الموقع الرسمي',
    downloadNote: 'يفتح الزر صفحة التنزيل الرسمية لتختار نسخة جهازك. التنزيل والتثبيت يتمان لدى الناشر.',
    cloudNote: 'اختر تطبيق جهازك للمزامنة. إعداد خادم خاص يحتاج تجهيزًا منفصلًا؛ راجع Home-Cloud قبل البدء.',
    gain: 'ما الذي تكسبه؟', tradeoff: 'ما الذي تحتاج معرفته؟', facts: 'تعرّف على التطبيق',
    start: 'خطوتك الأولى', steps: 'دليل بداية مبسّط', compare: 'قارن قبل أن تختار', compareAction: 'افتح المقارنة الكاملة',
    sources: 'المصادر الرسمية', reviewed: 'مراجعة المصادر', home: 'العودة إلى الرئيسية', back: 'العودة لدليل البدائل', cloud: 'تعرّف على Home-Cloud',
  } : {
    directory: 'Alternatives', replacement: 'Alternative to', download: 'Download app', official: 'Official website',
    downloadNote: 'The button opens the official download page so you can choose your device. The publisher handles downloading and installation.',
    cloudNote: 'Choose your device’s sync client. Running your own server needs separate setup; review Home-Cloud before starting.',
    gain: 'What do you gain?', tradeoff: 'What should you know?', facts: 'Get to know the app',
    start: 'Your first step', steps: 'Getting started', compare: 'Compare before choosing', compareAction: 'Open full comparison',
    sources: 'Official sources', reviewed: 'Sources reviewed', home: 'Back to home', back: 'Back to alternatives', cloud: 'Discover Home-Cloud',
  };
  return <CatalogProvider items={catalog}><div className={styles.page}>
    <AlternativesHeader locale={locale} languageHref={preview?`/${other}/admin/preview/${app.id}/`:`/${other}/apps/${app.id}/`} />
    <main className={styles.appDetail}>
      <nav className={styles.breadcrumb} aria-label={locale === 'ar' ? 'مسار الصفحة' : 'Breadcrumb'}><Link href={`${fed3.routes[locale].alternatives}#catalog`}>{c.directory}</Link><DirectionalArrow /><span dir="ltr">{app.name}</span></nav>
      <section className={styles.detailHeroIntro}>
        <div><p className={styles.eyebrow}>{locale === 'ar' ? 'خيارك التالي' : 'YOUR NEXT OPTION'} / {(app.categoryLabel ?? categories[app.category as keyof typeof categories])[locale]}</p><div className={styles.appTitle}><span className={styles.largeLogo}><AppLogo name={app.name} size={66} /></span><div><h1 dir="ltr">{app.name}</h1><p className={styles.replaces}>{c.replacement}<AppLogo name={app.current} size={18} /><bdi>{app.current}</bdi></p></div></div><p className={styles.appDescription}>{app.description[locale]}</p><a className={styles.textLink} href="#app-facts">{locale === 'ar' ? 'شوف إذا بناسبك' : 'See if it fits your needs'}<DirectionalArrow /></a></div>
        <AppUseVisual app={app} locale={locale} />
      </section>
      <nav className={styles.detailNav} aria-label={locale === 'ar' ? 'أقسام التطبيق' : 'App sections'}>{[['app-facts', c.facts], ['app-comparison', c.compare], ['app-start', c.steps], ['app-sources', c.sources]].map(([id, label], i) => <a key={id} href={`#${id}`}><small>0{i + 1}</small>{label}</a>)}</nav>
      <div className={styles.takeaways}><div><span className={styles.takeawayLabel}>{c.gain}</span><p>{app.gain[locale]}</p></div><div><span className={styles.takeawayLabel}>{c.tradeoff}</span><p>{app.tradeoff[locale]}</p></div></div>
      <AppFacts app={app} locale={locale} />
      <section id="app-comparison" className={styles.detailComparison}><p className={styles.eyebrow}>{c.compare}</p><h2>{locale === 'ar' ? 'شو بيتغيّر معك؟' : 'What changes for you?'}</h2><ComparisonExplorer app={app} rows={app.rows} locale={locale} /></section>
      <section id="app-start" className={styles.detailStart}><aside className={styles.installPanel}><span className={styles.installLabel}><DownloadIcon />{c.start}</span><h2>{locale === 'ar' ? 'جرّب على مهلك.' : 'Try it at your pace.'}</h2><p>{app.firstStep[locale]}</p><DownloadLink appId={app.id} measured={!preview} data-download className={styles.primary} href={app.download} target="_blank" rel="noopener noreferrer"><span>{c.download} <bdi>{app.name}</bdi></span><DownloadIcon /></DownloadLink><a className={styles.publisherLink} href={app.official} target="_blank" rel="noopener noreferrer">{c.official} ↗</a><p className={styles.guideNote}>{app.id === 'nextcloud' ? c.cloudNote : c.downloadNote}</p>{app.id === 'nextcloud' && <Link className={styles.textLink} href={fed3.routes[locale]['home-cloud']}>{c.cloud}<DirectionalArrow /></Link>}{app.id === 'signal' && <Link className={styles.textLink} href={`${fed3.routes[locale].toolkit}#whatsapp-vault`}>{locale === 'ar' ? 'افتح أدوات الانتقال: حفظ ونقل محادثات واتساب' : 'Open Transition Tools: Archive & Bridge WhatsApp'}<DirectionalArrow /></Link>}</aside><div className={styles.detailSteps}><p className={styles.eyebrow}>{c.steps}</p><ol>{app.steps.map((step, index) => <li key={index}><span aria-hidden="true">0{index + 1}</span><div><small>{locale === 'ar' ? `الخطوة ${index + 1}` : `STEP ${index + 1}`}</small><p>{step[locale]}</p></div></li>)}</ol></div></section>
      <section className={styles.appCompareCallout}><div><p className={styles.eyebrow}>{c.compare}</p><div className={styles.detailPair}><span><AppLogo name={app.current} size={30} /><bdi>{app.current}</bdi></span><DirectionalArrow /><span><AppLogo name={app.name} size={30} /><bdi>{app.name}</bdi></span></div></div><Link className={styles.primary} href={`${fed3.routes[locale].alternatives}?app=${app.id}#comparison`}>{c.compareAction}<DirectionalArrow /></Link></section>
      {Boolean(app.downloads?.length) && <section className={styles.appSources}><h2>{locale === 'ar' ? 'نسخ الأجهزة' : 'Device downloads'}</h2>{app.downloads?.map(item => <DownloadLink appId={app.id} platform={item.platform} measured={!preview} key={item.platform} href={item.url} target="_blank" rel="noopener noreferrer">{item.platform} ↗</DownloadLink>)}</section>}
      {Boolean(app.media?.length) && <section className={styles.appSources}><h2>{locale === 'ar' ? 'صور وفيديوهات التطبيق' : 'App images and videos'}</h2><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,260px),1fr))',gap:24}}>{app.media?.map(item => <figure key={item.id} style={{margin:0}}>{item.mime.startsWith('video/') ? <video src={item.url} controls preload="none" aria-label={item.alt[locale]} style={{width:'100%',aspectRatio:'16/9'}}/> : <img src={item.url} alt={item.alt[locale]} style={{width:'100%',height:'auto',aspectRatio:'16/10',objectFit:'contain'}}/>}<figcaption>{item.alt[locale]} · {item.license}{item.sourceUrl && <> · <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">{locale === 'ar' ? 'المصدر' : 'Source'}</a></>}</figcaption></figure>)}</div></section>}
      <section id="app-sources" className={styles.appSources}><h2>{c.sources}</h2><p>{c.reviewed}: <time dateTime={app.reviewedOn ?? '2026-10-24'}>{app.reviewedOn ?? reviewDate[locale]}</time></p><ol>{app.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.name[locale]} ↗</a></li>)}</ol></section>
    </main>
    <footer className={`${styles.footer} ${styles.appFooter}`}><Link href={`${fed3.routes[locale].alternatives}#catalog`}>{c.back}<DirectionalArrow /></Link><Link href={fed3.routes[locale].home}>{c.home}<DirectionalArrow /></Link></footer>
    <SiteLinks locale={locale} />
  </div></CatalogProvider>;
}
