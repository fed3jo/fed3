'use client';

import { useState } from 'react';
import type { Locale } from '@/lib/fed3/config';
import { initiativeSignalGroupUrl } from '@/lib/fed3/public-info';
import styles from './community-motion.module.css';

type StageId = 'individual' | 'circle' | 'network';

export function CommunityMotionGraphic({ locale }: { locale: Locale }) {
  const ar = locale === 'ar';
  const t = (arabic: string, english: string) => (ar ? arabic : english);
  const [stage, setStage] = useState<StageId>('network');

  const stages: {
    id: StageId;
    num: string;
    label: string;
    headline: string;
    detail: string;
    metric: string;
  }[] = [
    {
      id: 'individual',
      num: '01',
      label: t('شخص واحد يبدأ', '1 person starts'),
      headline: t('خطوة فردية واحدة تكفي لكسر مفارقة الخصوصية', 'One personal step breaks the privacy paradox'),
      detail: t('بتنزل بديل عملي واحد (مثل Signal أو Brave) وبتلاقي إجابات حقيقية جوّا المجتمع إذا علقت بأي خطوة.', 'Try one practical alternative (like Signal or Brave) and get real answers inside the community whenever you get stuck.'),
      metric: t('1 تطبيق بديل', '1 alternative app'),
    },
    {
      id: 'circle',
      num: '02',
      label: t('دائرتك القريبة', 'Your close circle'),
      headline: t('المسؤولية الجماعية: تحمي عيلتك وفريقك معك', 'Collective responsibility: protect family & team together'),
      detail: t('بتنقل قروب العيلة، صحاب الجامعة، أو فريق الشغل تدريجياً بدون قطيعة — وبشوفوا فرق الأمان والخصوصية عملياً.', 'Bring your family group, university classmates, or small team over gradually without isolation — seeing the privacy difference firsthand.'),
      metric: t('3–5 أشخاص حولك', '3–5 close contacts'),
    },
    {
      id: 'network',
      num: '03',
      label: t('مجتمعات رقمية مستقلة', 'Resilient communities'),
      headline: t('من نواة 15 شاباً و10 سفراء نحو 6 مجتمعات رقمية', 'From 15 core youth & 10 peers toward 6 communities'),
      detail: t('أدمنز القروبات وممثلو الطلبة والجمعيات بفتحوا مساحات آمنة على Signal وورشات 4 ساعات بتنقل المعرفة لغيرها.', 'Group admins, student reps, and associations build safe Signal hubs and 4-hour workshops that pass knowledge forward.'),
      metric: t('الهدف: 6 مجتمعات × ~100 عضو', 'Target: 6 groups × ~100 members'),
    },
  ];

  const current = stages.find(s => s.id === stage) ?? stages[2];

  return (
    <section className={styles.wrap} data-community-motion data-motion-stage={stage} aria-labelledby="community-motion-heading">
      <div className={styles.header}>
        <div>
          <p className={styles.kicker}>{t('موشن الشبكة · كيف بكبر الأثر', 'NETWORK MOTION · HOW THE RIPPLE GROWS')}</p>
          <h2 id="community-motion-heading">
            {ar
              ? <>لماذا تنجح <mark className={styles.hlDark}>المجتمعات الرقمية</mark> حيث يتعب الفرد وحده؟</>
              : <>Why <mark className={styles.hlDark}>digital communities</mark> succeed where solo attempts stall</>}
          </h2>
        </div>

        <div className={styles.tabs} role="tablist" aria-label={t('مراحل نمو المجتمع الرقمي', 'Community growth stages')}>
          {stages.map(item => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={stage === item.id}
              data-stage-tab={item.id}
              className={`${styles.tab} ${stage === item.id ? styles.tabActive : ''}`}
              onClick={() => setStage(item.id)}
            >
              <bdi dir="ltr">{item.num}</bdi>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={styles.stageGrid}>
        <div className={styles.svgBox} aria-hidden="true">
          <svg viewBox="0 0 420 260" className={styles.svg}>
            <defs>
              <radialGradient id="commCenterGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#F16E00" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#062759" stopOpacity="0" />
              </radialGradient>
            </defs>

            <circle cx="210" cy="130" r="118" fill="url(#commCenterGlow)" />

            {/* Expanding radar ripples */}
            <circle cx="210" cy="130" r="56" fill="none" stroke="rgba(255,180,107,0.34)" strokeWidth="1.5" className={stage !== 'individual' ? styles.rippleActive : styles.rippleSoft} />
            <circle cx="210" cy="130" r="98" fill="none" stroke="rgba(229,168,244,0.28)" strokeWidth="1.5" strokeDasharray="6 6" className={stage === 'network' ? styles.rippleOrbit : ''} />

            {/* Stage 2: Circle connection lines (4 close contacts) */}
            <g className={stage === 'circle' || stage === 'network' ? styles.groupVisible : styles.groupMuted}>
              <line x1="210" y1="130" x2="132" y2="74" stroke="#ffb36b" strokeWidth="2.2" strokeDasharray="5 5" className={styles.arcFlow} />
              <line x1="210" y1="130" x2="288" y2="74" stroke="#ffb36b" strokeWidth="2.2" strokeDasharray="5 5" className={styles.arcFlow} />
              <line x1="210" y1="130" x2="132" y2="186" stroke="#ffb36b" strokeWidth="2.2" strokeDasharray="5 5" className={styles.arcFlow} />
              <line x1="210" y1="130" x2="288" y2="186" stroke="#ffb36b" strokeWidth="2.2" strokeDasharray="5 5" className={styles.arcFlow} />

              <circle cx="132" cy="74" r="14" fill="#173865" stroke="#ffb36b" strokeWidth="2.2" />
              <circle cx="288" cy="74" r="14" fill="#173865" stroke="#ffb36b" strokeWidth="2.2" />
              <circle cx="132" cy="186" r="14" fill="#173865" stroke="#ffb36b" strokeWidth="2.2" />
              <circle cx="288" cy="186" r="14" fill="#173865" stroke="#ffb36b" strokeWidth="2.2" />
            </g>

            {/* Stage 3: Outer independent communities */}
            <g className={stage === 'network' ? styles.groupVisible : styles.groupHidden}>
              <line x1="132" y1="74" x2="54" y2="54" stroke="#e5a8f4" strokeWidth="1.8" strokeDasharray="4 5" className={styles.arcFlow} />
              <line x1="132" y1="74" x2="62" y2="128" stroke="#e5a8f4" strokeWidth="1.8" strokeDasharray="4 5" className={styles.arcFlow} />
              <line x1="288" y1="74" x2="366" y2="54" stroke="#e5a8f4" strokeWidth="1.8" strokeDasharray="4 5" className={styles.arcFlow} />
              <line x1="288" y1="74" x2="358" y2="128" stroke="#e5a8f4" strokeWidth="1.8" strokeDasharray="4 5" className={styles.arcFlow} />
              <line x1="132" y1="186" x2="58" y2="212" stroke="#e5a8f4" strokeWidth="1.8" strokeDasharray="4 5" className={styles.arcFlow} />
              <line x1="288" y1="186" x2="362" y2="212" stroke="#e5a8f4" strokeWidth="1.8" strokeDasharray="4 5" className={styles.arcFlow} />

              <circle cx="54" cy="54" r="11" fill="#562474" stroke="#e5a8f4" strokeWidth="2" />
              <circle cx="62" cy="128" r="11" fill="#562474" stroke="#e5a8f4" strokeWidth="2" />
              <circle cx="366" cy="54" r="11" fill="#562474" stroke="#e5a8f4" strokeWidth="2" />
              <circle cx="358" cy="128" r="11" fill="#562474" stroke="#e5a8f4" strokeWidth="2" />
              <circle cx="58" cy="212" r="11" fill="#562474" stroke="#e5a8f4" strokeWidth="2" />
              <circle cx="362" cy="212" r="11" fill="#562474" stroke="#e5a8f4" strokeWidth="2" />
            </g>

            {/* Core Hub (Fed3 / First Spark) */}
            <circle cx="210" cy="130" r="28" fill="#F16E00" stroke="#fffaf0" strokeWidth="3" className={styles.hubPulse} />
            <g transform="translate(210 130)" fill="none" stroke="#062759" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="0" cy="-4" r="5" />
              <path d="M-9 10c0-5 18-5 18 0" />
            </g>
          </svg>
        </div>

        <div className={styles.panel} role="tabpanel">
          <span className={styles.metricPill}><bdi>{current.metric}</bdi></span>
          <h3>{current.headline}</h3>
          <p>{current.detail}</p>
          <a
            href={initiativeSignalGroupUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.joinBtn}
          >
            {t('ادخل مجتمع Signal الآن', 'Join the Signal community now')} <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </section>
  );
}
