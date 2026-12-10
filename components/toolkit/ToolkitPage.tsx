'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AlternativesHeader } from '@/components/alternatives/AlternativesHeader';
import { SiteLinks } from '@/components/shared/SiteLinks';
import { fed3, type Locale } from '@/lib/fed3/config';
import { ExifCleanerTool } from './ExifCleanerTool';
import { WhatsAppVaultTool } from './WhatsAppVaultTool';
import styles from './toolkit.module.css';

type ToolId = 'whatsapp' | 'exif';

/** Links from other pages open the right tool through the address */
const toolByHash: Record<string, ToolId> = {
  '#whatsapp-vault': 'whatsapp',
  '#signal-guide': 'whatsapp',
  '#photo-cleaner': 'exif',
};

const copy = {
  ar: {
    skip: 'انتقل إلى الأدوات',
    eyebrow: 'أدوات محلية ١٠٠٪ داخل متصفحك',
    title: 'أدوات الانتقال',
    subtitle: 'أدوات عملية تنقل بياناتك وتحميها على جهازك — صفر رفع لأي خادم',
    lead:
      'الانتقال إلى بدائل تحترم خصوصيتك ما لازم يضيع ذكرياتك أو يكشف بياناتك. كل أداة هنا تعمل داخل المتصفح فقط؛ ملفاتك ما بتغادر جهازك ولا لحظة.',
    trustTitle: 'عهد صفر سيرفرات',
    trustBody:
      'كل فك ضغط، تشفير AES-256-GCM، وقراءة لبيانات الصور يتم داخل ذاكرة متصفحك فقط عبر واجهات المتصفح القياسية.',
    metricUpload: '0 بايت',
    metricUploadLabel: 'مرفوع لأي خادم',
    metricCrypto: 'AES-256',
    metricCryptoLabel: 'تشفير محلي بالمتصفح',
    metricOffline: 'Offline',
    metricOfflineLabel: 'الخزنة تفتح بدون نت',
    tabWaNum: '01 / المحادثات',
    tabWaTitle: 'انقل محادثاتك من واتساب إلى Signal',
    tabWaDesc: 'افتح أرشيف واتساب (.zip أو .txt)، أنشئ خزنة مشفّرة، أو انقل المحادثة إلى Signal خطوة بخطوة.',
    tabExifNum: '02 / الصور',
    tabExifTitle: 'احذف الموقع والبيانات المخفية من صورك',
    tabExifDesc: 'اكشف موديل جهازك وإحداثيات GPS المخفية في الصورة واحذفها قبل النشر.',
    howTitle: 'كيف نضمن لك إنه فعلاً صفر رفع؟',
    howCards: [
      {
        num: '01',
        title: 'راقب تبويب الشبكة (Network)',
        body: 'افتح أدوات المطور في متصفحك أثناء فك ضغط المحادثة أو تنظيف الصور — ستشاهد 0 طلبات خارجة بأي بيانات شخصية.',
      },
      {
        num: '02',
        title: 'تقنيات متصفح معيارية فقط',
        body: 'نعتمد على Web Crypto API وDecompressionStream وDataView دون إرسال ملفاتك لمعالجتها على أي API خارجي.',
      },
      {
        num: '03',
        title: 'ابدأ بخطوة واحدة',
        body: 'مش مطلوب تحذف كل تطبيقاتك بيوم واحد. احفظ أرشيفك على جهازك، نظّف صورك، وابدأ أول محادثة على Signal على مهلك.',
      },
    ],
    footerTagline: 'بياناتك. قرارك.',
    backCatalog: 'تصفح دليل البدائل الرقمية',
  },
  en: {
    skip: 'Skip to tools',
    eyebrow: '100% client-side browser tools',
    title: 'Transition Tools',
    subtitle: 'Local-first tools to move and protect your data on your device — zero server uploads',
    lead:
      'Switching to tools that respect your privacy should never cost your memories or expose hidden metadata. Everything here executes strictly inside your browser tab.',
    trustTitle: 'Zero-Server Guarantee',
    trustBody:
      'ZIP decompression, AES-256-GCM encryption, and EXIF inspection run purely in browser memory using standard Web APIs.',
    metricUpload: '0 Bytes',
    metricUploadLabel: 'Uploaded to any server',
    metricCrypto: 'AES-256',
    metricCryptoLabel: 'Client-side encryption',
    metricOffline: 'Offline',
    metricOfflineLabel: 'HTML vault works offline',
    tabWaNum: '01 / CHATS',
    tabWaTitle: 'Move your chats from WhatsApp to Signal',
    tabWaDesc: 'Open WhatsApp exports (.zip / .txt), seal an offline encrypted HTML vault, or move the chat to Signal step by step.',
    tabExifNum: '02 / PHOTOS',
    tabExifTitle: 'Remove location and hidden data from your photos',
    tabExifDesc: 'Reveal hidden camera model & GPS coordinates inside your photo and strip them locally.',
    howTitle: 'How to verify zero uploads yourself',
    howCards: [
      {
        num: '01',
        title: 'Watch the Network tab',
        body: 'Open browser DevTools while loading chats or stripping EXIF — you will observe zero outgoing upload requests.',
      },
      {
        num: '02',
        title: 'Standard Web APIs only',
        body: 'Built on Web Crypto, DecompressionStream, and DataView with no backend processing or third-party trackers.',
      },
      {
        num: '03',
        title: 'Switch at your pace',
        body: 'You do not have to abandon everything overnight. Archive safely on your device and move one chat or habit at a time.',
      },
    ],
    footerTagline: 'Your data. Your decision.',
    backCatalog: 'Browse Digital Alternatives directory',
  },
} as const;

export function ToolkitPage({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [activeTool, setActiveTool] = useState<ToolId>('whatsapp');

  useEffect(() => {
    const openLinkedTool = () => {
      const tool = toolByHash[window.location.hash];
      if (tool) setActiveTool(tool);
    };
    openLinkedTool();
    window.addEventListener('hashchange', openLinkedTool);
    return () => window.removeEventListener('hashchange', openLinkedTool);
  }, []);

  const navItems = [
    { id: 'tools-workspace', label: locale === 'ar' ? 'مساحة الأدوات' : 'Tools workspace' },
    { id: 'how-it-works', label: locale === 'ar' ? 'الأمان والشرح' : 'Zero-upload proof' },
  ];

  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#tools-workspace">{c.skip}</a>

      <AlternativesHeader
        locale={locale}
        languageHref={fed3.routes[locale === 'ar' ? 'en' : 'ar'].toolkit}
        inDirectory={true}
        navItems={navItems}
        navigationId="toolkit-navigation"
        sectionBaseHref={fed3.routes[locale].toolkit}
        currentStation="toolkit"
      />

      <main className={styles.main}>
        <section className={styles.hero} aria-labelledby="toolkit-title">
          <div>
            <p className={styles.eyebrow}><span className={styles.dot} aria-hidden="true" />{c.eyebrow}</p>
            <h1 id="toolkit-title">
              {c.title}
              <span>{c.subtitle}</span>
            </h1>
            <p className={styles.lead}>{c.lead}</p>
          </div>

          <aside className={styles.trustCard} aria-label={c.trustTitle}>
            <div className={styles.trustCardTop}>
              <span className={styles.trustBadge}>{c.trustTitle}</span>
            </div>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.85, color: '#e6ecf5' }}>{c.trustBody}</p>
            <div className={styles.trustMetrics}>
              <div>
                <strong>{c.metricUpload}</strong>
                <span>{c.metricUploadLabel}</span>
              </div>
              <div>
                <strong>{c.metricCrypto}</strong>
                <span>{c.metricCryptoLabel}</span>
              </div>
              <div>
                <strong>{c.metricOffline}</strong>
                <span>{c.metricOfflineLabel}</span>
              </div>
            </div>
          </aside>
        </section>

        <section id="tools-workspace" className={styles.workspace}>
          <div id="whatsapp-vault" />
          <div id="photo-cleaner" />
          <div className={styles.tabBar} role="tablist" aria-label={c.title}>
            <button
              id="tab-whatsapp"
              type="button"
              role="tab"
              aria-selected={activeTool === 'whatsapp'}
              aria-controls="panel-whatsapp"
              className={styles.tabButton}
              onClick={() => setActiveTool('whatsapp')}
            >
              <span className={styles.tabNum}>{c.tabWaNum}</span>
              <span className={styles.tabTitle}>{c.tabWaTitle}</span>
              <span className={styles.tabDesc}>{c.tabWaDesc}</span>
            </button>

            <button
              id="tab-exif"
              type="button"
              role="tab"
              aria-selected={activeTool === 'exif'}
              aria-controls="panel-exif"
              className={styles.tabButton}
              onClick={() => setActiveTool('exif')}
            >
              <span className={styles.tabNum}>{c.tabExifNum}</span>
              <span className={styles.tabTitle}>{c.tabExifTitle}</span>
              <span className={styles.tabDesc}>{c.tabExifDesc}</span>
            </button>
          </div>

          <div
            id="panel-whatsapp"
            role="tabpanel"
            aria-labelledby="tab-whatsapp"
            hidden={activeTool !== 'whatsapp'}
          >
            <WhatsAppVaultTool locale={locale} />
          </div>

          <div
            id="panel-exif"
            role="tabpanel"
            aria-labelledby="tab-exif"
            hidden={activeTool !== 'exif'}
          >
            <ExifCleanerTool locale={locale} />
          </div>
        </section>

        <section id="how-it-works" className={styles.howSection} aria-labelledby="how-heading">
          <h2 id="how-heading">{c.howTitle}</h2>
          <div className={styles.howGrid}>
            {c.howCards.map(card => (
              <article key={card.num} className={styles.howCard}>
                <span>{card.num}</span>
                <h3>{card.title}</h3>
                <p>{card.body}</p>
              </article>
            ))}
          </div>
        </section>

        <footer className={styles.footer}>
          <div>
            <Link href={fed3.routes[locale].home} className={styles.footerBrand}>Fed3<span>.</span></Link>
            <p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--body)' }}>{c.footerTagline}</p>
          </div>
          <Link href={fed3.routes[locale].alternatives} className={styles.secondaryBtn} style={{ textDecoration: 'none' }}>
            {c.backCatalog}
          </Link>
        </footer>
        <SiteLinks locale={locale} />
      </main>
    </div>
  );
}
