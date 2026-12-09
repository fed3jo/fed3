'use client';

import { useState } from 'react';
import type { Locale } from '@/lib/fed3/config';
import styles from './about-motion.module.css';

type MotionMode = 'sovereign' | 'lockin';

export function AboutMotionGraphic({ locale }: { locale: Locale }) {
  const ar = locale === 'ar';
  const t = (arabic: string, english: string) => (ar ? arabic : english);
  const [mode, setMode] = useState<MotionMode>('sovereign');

  const outcomes =
    mode === 'sovereign'
      ? [
          { id: 'apps', label: t('البدائل', 'Apps') },
          { id: 'cloud', label: t('السحابة', 'Cloud') },
          { id: 'signal', label: 'Signal' },
          { id: 'insta', label: '@fed3.ngo' },
        ]
      : [
          { id: 'ads', label: t('إعلانات', 'Ads') },
          { id: 'ai', label: t('تدريب AI', 'AI training') },
          { id: 'ban', label: t('حظر مفاجئ', 'Lockouts') },
          { id: 'fees', label: t('اشتراكات', 'Fees') },
        ];

  return (
    <section
      className={styles.stage}
      data-about-motion
      data-motion-mode={mode}
      aria-labelledby="about-motion-heading"
    >
      <div className={styles.topBar}>
        <h2 id="about-motion-heading" className={styles.heading}>
          {t('شوف الفرق بـ 5 ثواني', 'See the difference in 5 seconds')}
        </h2>

        <div className={styles.switcher} role="group" aria-label={t('وضع المقارنة الحركي', 'Motion comparison mode')}>
          <button
            type="button"
            className={`${styles.switchBtn} ${mode === 'sovereign' ? styles.switchActiveSovereign : ''}`}
            aria-pressed={mode === 'sovereign'}
            data-motion-toggle="sovereign"
            onClick={() => setMode('sovereign')}
          >
            {t('مع Fed3', 'With Fed3')}
          </button>
          <button
            type="button"
            className={`${styles.switchBtn} ${mode === 'lockin' ? styles.switchActiveLockin : ''}`}
            aria-pressed={mode === 'lockin'}
            data-motion-toggle="lockin"
            onClick={() => setMode('lockin')}
          >
            {t('الوضع المعتاد', 'Usual setup')}
          </button>
        </div>
      </div>

      <div className={styles.flowRow}>
        <div className={styles.startNode}>
          <span className={styles.nodeIcon} aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="7" y="2.5" width="10" height="19" rx="2.2" />
              <path d="M11 18.5h2" />
            </svg>
          </span>
          <strong>{t('أنت وجهازك', 'You & device')}</strong>
        </div>

        <span className={styles.conduit} aria-hidden="true">
          <svg viewBox="0 0 72 24" className={styles.conduitSvg}>
            <line
              x1="4"
              y1="12"
              x2="68"
              y2="12"
              stroke={mode === 'sovereign' ? '#F16E00' : '#ff7b6b'}
              strokeWidth="2.2"
              strokeDasharray="5 5"
              className={styles.beamFlow}
            />
            <circle cx="12" cy="12" r="3.6" fill={mode === 'sovereign' ? '#ffb36b' : '#ff8a7e'} className={styles.pulseOrb} />
          </svg>
        </span>

        <div className={styles.coreNode}>
          <svg viewBox="0 0 88 88" className={styles.coreSvg} aria-hidden="true">
            <circle
              cx="44"
              cy="44"
              r="38"
              fill="none"
              stroke={mode === 'sovereign' ? 'rgba(241,110,0,0.62)' : 'rgba(255,123,107,0.52)'}
              strokeWidth="2"
              strokeDasharray="7 6"
              className={styles.spinRing}
            />
            <circle
              cx="44"
              cy="44"
              r="27"
              fill={mode === 'sovereign' ? '#0b326e' : '#35161f'}
              stroke={mode === 'sovereign' ? '#F16E00' : '#ff7b6b'}
              strokeWidth="2.4"
              className={styles.corePulse}
            />
            {mode === 'sovereign' ? (
              <g transform="translate(44 44)" fill="none" stroke="#fffaf0" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M0 -13 L11 -8 V1 C11 8 0 14 0 14 C0 14 -11 8 -11 1 V-8 Z" fill="rgba(241,110,0,0.22)" />
                <path d="M-4.5 1 L-1 4.5 L5 -3" stroke="#ffb36b" strokeWidth="2.4" />
              </g>
            ) : (
              <g transform="translate(44 44)" fill="none" stroke="#ffd2cd" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="-9" y="-5" width="18" height="14" rx="3" fill="rgba(217,72,59,0.25)" />
                <path d="M-5 -5 V-9 A5 5 0 0 1 5 -9" />
                <path d="M-3 1 L3 6 M3 1 L-3 6" stroke="#ff8a7e" />
              </g>
            )}
          </svg>
          <span className={styles.coreCaption}>
            {mode === 'sovereign' ? t('قرارك بإيدك', 'In your hands') : t('قرار مش بإيدك', 'Out of your hands')}
          </span>
        </div>

        <span className={styles.conduit} aria-hidden="true">
          <svg viewBox="0 0 72 24" className={styles.conduitSvg}>
            <line
              x1="4"
              y1="12"
              x2="68"
              y2="12"
              stroke={mode === 'sovereign' ? '#F16E00' : '#ff7b6b'}
              strokeWidth="2.2"
              strokeDasharray="5 5"
              className={styles.beamFlow}
            />
            <circle cx="12" cy="12" r="3.6" fill={mode === 'sovereign' ? '#ffb36b' : '#ff8a7e'} className={styles.pulseOrbDelay} />
          </svg>
        </span>

        <div className={styles.outcomesGrid}>
          {outcomes.map(item => (
            <span key={item.id} className={mode === 'sovereign' ? styles.outcomePill : styles.outcomeWarn}>
              <bdi>{item.label}</bdi>
            </span>
          ))}
        </div>
      </div>

      <p className={styles.statusLine} role="status">
        {mode === 'sovereign'
          ? (ar
              ? <>مع <mark className={styles.hlDark}>Fed3</mark>: بتبدأ بتطبيق بديل واحد أو سحابة خاصة، وبياناتك بتضل تحت قرارك.</>
              : <>With <mark className={styles.hlDark}>Fed3</mark>: start with one alternative or a private cloud, keeping your data under your decision.</>)
          : (ar
              ? <>بالوضع المعتاد: الراحة السريعة بتقابلها <mark className={styles.hlWarn}>أذونات واسعة وتتبّع</mark> بدون ما تعرف وين ملفاتك.</>
              : <>In the usual setup: quick convenience trades away <mark className={styles.hlWarn}>broad permissions and tracking</mark> without clear control.</>)}
      </p>
    </section>
  );
}
