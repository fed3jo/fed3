'use client';

import Link from 'next/link';
import { useState } from 'react';
import { fed3, type Locale } from '@/lib/fed3/config';
import { initiativeInstagramHandle, initiativeInstagramUrl } from '@/lib/fed3/public-info';
import styles from './about-motion.module.css';

type MotionMode = 'sovereign' | 'lockin';

export function AboutMotionGraphic({ locale }: { locale: Locale }) {
  const ar = locale === 'ar';
  const t = (arabic: string, english: string) => (ar ? arabic : english);
  const [mode, setMode] = useState<MotionMode>('sovereign');
  const routes = fed3.routes[locale];

  const sovereignNodes = [
    {
      id: 'apps',
      href: routes.alternatives,
      external: false,
      tag: t('01 · البدائل', '01 · Apps'),
      title: t('تطبيقات مفتوحة المصدر', 'Open alternatives'),
      meta: t('Signal · Brave · Proton · ONLYOFFICE', 'Signal · Brave · Proton · ONLYOFFICE'),
    },
    {
      id: 'cloud',
      href: routes['home-cloud'],
      external: false,
      tag: t('02 · السحابة', '02 · Cloud'),
      title: t('سحابتك على جهازك', 'Cloud on your hardware'),
      meta: t('Nextcloud · تحكم كامل بالملفات', 'Nextcloud · Full file ownership'),
    },
    {
      id: 'signal',
      href: routes.communities,
      external: false,
      tag: t('03 · المجتمع', '03 · Community'),
      title: t('مجتمعات Signal', 'Signal communities'),
      meta: t('تجربة مشتركة ودعم فوري', 'Shared practice & real support'),
    },
    {
      id: 'insta',
      href: initiativeInstagramUrl,
      external: true,
      tag: t('04 · الوعي', '04 · Awareness'),
      title: t('إنستغرام المبادرة', 'Initiative Instagram'),
      meta: initiativeInstagramHandle,
    },
  ] as const;

  const lockinNodes = [
    {
      id: 'ads',
      tag: t('تتبّع وإعلانات', 'Tracking & ads'),
      title: t('ملفاتك تبني ملفك الإعلاني', 'Your activity builds ad profiles'),
      meta: t('أذونات مفتوحة ومشاركة مع أطراف ثالثة', 'Broad permissions & third-party brokers'),
    },
    {
      id: 'ai',
      tag: t('تدريب نماذج AI', 'AI training data'),
      title: t('صورك ومستنداتك مادة مجانية', 'Photos & docs feed commercial models'),
      meta: t('شروط طويلة يُوافق عليها بدون قراءة', 'Long terms accepted without reading'),
    },
    {
      id: 'lockout',
      tag: t('خطر الإغلاق المفاجئ', 'Single-switch lockout'),
      title: t('قرار استمرارية حسابك مش بإيدك', 'Account continuity is out of your hands'),
      meta: t('عطل أو حظر آلي يوقف شغلك بلحظة', 'One outage or automated ban stops your work'),
    },
    {
      id: 'fees',
      tag: t('اشتراكات متكررة', 'Recurring lock-in'),
      title: t('تخزين محدود يكبر تكلفته مع الوقت', 'Small free tier, growing monthly fees'),
      meta: t('صعوبة نقل بياناتك لخيار آخر', 'Harder to export and move elsewhere'),
    },
  ] as const;

  return (
    <section
      className={styles.stage}
      data-about-motion
      data-motion-mode={mode}
      aria-labelledby="about-motion-heading"
    >
      <div className={styles.topBar}>
        <div>
          <p className={styles.kicker}>{t('موشن توضيحي · الفرق عملياً', 'INTERACTIVE MOTION · HOW IT SHIFTS')}</p>
          <h2 id="about-motion-heading" className={styles.heading}>
            {ar
              ? <>شوف الفرق بين <mark className={styles.hlDark}>تبعية المنصات</mark> و<mark className={styles.hlDark}>السيادة الرقمية</mark></>
              : <>See the shift from <mark className={styles.hlDark}>platform lock-in</mark> to <mark className={styles.hlDark}>digital sovereignty</mark></>}
          </h2>
        </div>

        <div className={styles.switcher} role="group" aria-label={t('وضع المقارنة الحركي', 'Motion comparison mode')}>
          <button
            type="button"
            className={`${styles.switchBtn} ${mode === 'sovereign' ? styles.switchActiveSovereign : ''}`}
            aria-pressed={mode === 'sovereign'}
            data-motion-toggle="sovereign"
            onClick={() => setMode('sovereign')}
          >
            <span className={styles.dotSovereign} aria-hidden="true" />
            {t('مع Fed3: بياناتك. قرارك!', 'With Fed3: Your data. Your call!')}
          </button>
          <button
            type="button"
            className={`${styles.switchBtn} ${mode === 'lockin' ? styles.switchActiveLockin : ''}`}
            aria-pressed={mode === 'lockin'}
            data-motion-toggle="lockin"
            onClick={() => setMode('lockin')}
          >
            <span className={styles.dotLockin} aria-hidden="true" />
            {t('الوضع المعتاد', 'Usual setup')}
          </button>
        </div>
      </div>

      <div className={styles.canvasGrid}>
        <div className={styles.coreColumn}>
          <div className={styles.coreVisual} aria-hidden="true">
            <svg viewBox="0 0 280 240" className={styles.coreSvg}>
              <defs>
                <radialGradient id="aboutCoreGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor={mode === 'sovereign' ? '#F16E00' : '#d9483b'} stopOpacity="0.34" />
                  <stop offset="100%" stopColor="#062759" stopOpacity="0" />
                </radialGradient>
              </defs>
              <circle cx="140" cy="120" r="102" fill="url(#aboutCoreGlow)" />

              {/* Outer dashed telemetry ring */}
              <circle
                cx="140"
                cy="120"
                r="88"
                fill="none"
                stroke={mode === 'sovereign' ? 'rgba(241,110,0,0.55)' : 'rgba(255,120,104,0.45)'}
                strokeWidth="2"
                strokeDasharray="10 8"
                className={styles.spinRing}
              />

              {/* Inner orbital ring */}
              <circle
                cx="140"
                cy="120"
                r="62"
                fill="none"
                stroke={mode === 'sovereign' ? 'rgba(242,239,233,0.28)' : 'rgba(255,150,140,0.24)'}
                strokeWidth="1.5"
                strokeDasharray="4 6"
                className={styles.spinRingReverse}
              />

              {/* Flowing beams */}
              <path d="M140 32 V10 M140 208 V230 M52 120 H18 M228 120 H262" stroke={mode === 'sovereign' ? '#F16E00' : '#ff7b6b'} strokeWidth="2.4" strokeDasharray="6 6" className={styles.beamFlow} />

              {/* Center core */}
              <circle cx="140" cy="120" r="42" fill={mode === 'sovereign' ? '#0b326e' : '#2a121b'} stroke={mode === 'sovereign' ? '#F16E00' : '#ff7b6b'} strokeWidth="3" className={styles.corePulse} />

              {mode === 'sovereign' ? (
                <g transform="translate(140 120)" fill="none" stroke="#fffaf0" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M0 -18 L15 -11 V1 C15 11 0 19 0 19 C0 19 -15 11 -15 1 V-11 Z" fill="rgba(241,110,0,0.22)" />
                  <path d="M-6 1 L-1.5 5.5 L7 -4" stroke="#ffb36b" strokeWidth="2.8" />
                </g>
              ) : (
                <g transform="translate(140 120)" fill="none" stroke="#ffd2cd" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="-13" y="-7" width="26" height="19" rx="4" fill="rgba(217,72,59,0.25)" />
                  <path d="M-7 -7 V-12 A7 7 0 0 1 7 -12" />
                  <path d="M-4 2 L4 8 M4 2 L-4 8" stroke="#ff8a7e" />
                </g>
              )}
            </svg>
          </div>
          <div className={styles.coreText}>
            <strong>
              {mode === 'sovereign'
                ? t('مفتاح بياناتك بإيدك', 'You hold the key')
                : t('ملفك مكشوف برّا سيطرتك', 'Data flows outside your control')}
            </strong>
            <span>
              {mode === 'sovereign'
                ? t('نواة تحكّم واحدة تربطك ببدائل عملية وموثّقة', 'One control hub linking practical, documented tools')
                : t('تطبيقات متفرقة ترفع بياناتك لخوادم طرف ثالث', 'Disconnected apps streaming data to third-party servers')}
            </span>
          </div>
        </div>

        <div className={styles.nodesGrid}>
          {mode === 'sovereign'
            ? sovereignNodes.map((node, idx) => {
                const content = (
                  <>
                    <span className={styles.nodeSignal} aria-hidden="true">
                      <i className={styles.pulseDot} style={{ animationDelay: `${idx * 180}ms` }} />
                    </span>
                    <div className={styles.nodeContent}>
                      <span className={styles.nodeTag}>{node.tag}</span>
                      <strong>{node.title}</strong>
                      <small><bdi>{node.meta}</bdi></small>
                    </div>
                    <span className={styles.nodeGo} aria-hidden="true">{node.external ? '↗' : (ar ? '←' : '→')}</span>
                  </>
                );
                return node.external ? (
                  <a key={node.id} href={node.href} target="_blank" rel="noopener noreferrer" className={`${styles.nodeCard} ${styles.nodeSovereign}`}>
                    {content}
                  </a>
                ) : (
                  <Link key={node.id} href={node.href} className={`${styles.nodeCard} ${styles.nodeSovereign}`}>
                    {content}
                  </Link>
                );
              })
            : lockinNodes.map((node, idx) => (
                <div key={node.id} className={`${styles.nodeCard} ${styles.nodeLockin}`}>
                  <span className={styles.nodeSignalWarn} aria-hidden="true">
                    <i className={styles.pulseDotWarn} style={{ animationDelay: `${idx * 180}ms` }} />
                  </span>
                  <div className={styles.nodeContent}>
                    <span className={styles.nodeTagWarn}>{node.tag}</span>
                    <strong>{node.title}</strong>
                    <small>{node.meta}</small>
                  </div>
                </div>
              ))}
        </div>
      </div>

      <p className={styles.statusLine} role="status">
        {mode === 'sovereign'
          ? (ar
              ? <>مع <mark className={styles.hlDark}>Fed3</mark>: ابدأ بتطبيق بديل واحد أو سحابة محلية، وخلي قرار حفظ ومشاركة بياناتك واضح وبإيدك.</>
              : <>With <mark className={styles.hlDark}>Fed3</mark>: start with one alternative app or local cloud, keeping storage and sharing choices clearly in your hands.</>)
          : (ar
              ? <>في الوضع المعتاد: الراحة السريعة بتقابِلها <mark className={styles.hlWarn}>أذونات واسعة وتتبّع مستمر</mark> بدون ما تعرف وين بتتخزّن ملفاتك.</>
              : <>In the usual setup: instant convenience often trades away <mark className={styles.hlWarn}>broad permissions and continuous tracking</mark> without clear control.</>)}
      </p>
    </section>
  );
}
