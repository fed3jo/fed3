import { useEffect, useState } from 'react';
import type { Locale } from '@/lib/fed3/config';
import { FeatureIcon } from '@/components/shared/FeatureIcon';
import styles from './file-journey.module.css';

const copy = {
  ar: {
    kicker: 'موشن معماري · كيف تتحرك بياناتك',
    title: 'ارفعوا ملف. شوفوا وين بينحفظ.',
    sample: 'خطة الورشة.pdf',
    device: 'جهاز الفريق',
    server: 'خادم المؤسسة (Nextcloud)',
    backup: 'قرص احتياطي منفصل',
    button: 'جرّبوا رفع الملف',
    retry: 'أعيدوا التجربة',
    access: 'مين بوصل للملف؟ (اختَر طريقة الربط)',
    modes: ['على شبكة المؤسسة (LAN)', 'عبر شبكة خاصة (WireGuard)', 'عبر الإنترنت (HTTPS)'],
    modeBadges: ['نفق محلي · UFW 80/443', 'نفق WireGuard مشفّر', 'نطاق + شهادة HTTPS'],
    accessNotes: [
      'الفريق بيفتح الملف من نفس الشبكة بحساب وصلاحية، بدون رفع الملف لأي شركة خارجية.',
      'أجهزة مخوّلة بتوصل من خارج المؤسسة عبر نفق WireGuard المشفّر كما في الدليل.',
      'المسؤول بيجهّز عنوانًا آمنًا عبر HTTPS. صلاحيات الملفات وجدار الحماية بتظل فعّالة.',
    ],
    states: [
      'اضغط لتشوف مسار الملف من جهازك مباشرة إلى خادمكم داخل المؤسسة.',
      'الملف يمر عبر النفق المباشر نحو خادم المؤسسة…',
      'انحفظ الملف على خادمكم! لا يزال في انتظار نسخة احتياطية مستقلة.',
      'نسختان بأمان: الأصل على خادم المؤسسة، ونسخة على قرص منفصل للاستعادة.',
    ],
    copy: 'اعملوا نسخة احتياطية',
    kept: 'ملفك داخل جدرانكم',
    separate: 'قرص منفصل للاستعادة',
    firewall: 'جدار الحماية UFW نشط',
  },
  en: {
    kicker: 'ARCHITECTURAL MOTION · WHERE YOUR DATA GOES',
    title: 'Send a file. See where it lives.',
    sample: 'Workshop plan.pdf',
    device: 'Team device',
    server: 'Local server (Nextcloud)',
    backup: 'Separate backup drive',
    button: 'Try sending the file',
    retry: 'Replay the example',
    access: 'Who can open the file? (Choose connection mode)',
    modes: ['On site (LAN)', 'Private network (WireGuard)', 'Over the internet (HTTPS)'],
    modeBadges: ['Local LAN · UFW 80/443', 'Encrypted WireGuard tunnel', 'Domain + HTTPS'],
    accessNotes: [
      'People on the same network open the file with an account and permission, without third-party servers.',
      'Authorized devices connect from outside through an encrypted WireGuard tunnel as in the guide.',
      'An administrator configures an HTTPS address. File permissions and firewall rules still apply.',
    ],
    states: [
      'Press to trace how a file moves directly from your device to your local server.',
      'The file is travelling through the direct tunnel to your server…',
      'Saved on your local server! Ready for an independent backup copy.',
      'Two safe copies: the original on your server, and a copy on a separate drive.',
    ],
    copy: 'Make a backup',
    kept: 'Stored on your premises',
    separate: 'Separate recovery drive',
    firewall: 'UFW firewall active',
  },
};

export function CloudFileJourney({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [phase, setPhase] = useState(0);
  const [mode, setMode] = useState(0);

  useEffect(() => {
    if (phase !== 1) return;
    const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 620;
    const timer = window.setTimeout(() => setPhase(2), delay);
    return () => window.clearTimeout(timer);
  }, [phase]);

  return (
    <section id="cloud-flow" tabIndex={-1} className={styles.section} aria-labelledby="cloud-flow-heading">
      <p className={styles.kicker}>{c.kicker}</p>
      <h2 id="cloud-flow-heading">{c.title}</h2>
      <div className={styles.story} data-file-phase={phase} data-cloud-motion>
        <div className={styles.telemetryBar}>
          <span className={styles.tunnelPill}>
            <i aria-hidden="true" />
            {c.modeBadges[mode]}
          </span>
          <span className={styles.firewallPill}>{c.firewall}</span>
        </div>

        <div className={styles.diagram}>
          <div className={styles.node}>
            <FeatureIcon name="platforms" size={31} />
            <strong>{c.device}</strong>
            <span>{c.sample}</span>
          </div>

          <span className={styles.connection} aria-hidden="true">
            <svg viewBox="0 0 120 36" className={styles.conduitSvg}>
              <line x1="6" y1="18" x2="114" y2="18" stroke="rgba(255, 190, 119, 0.35)" strokeWidth="2.5" strokeDasharray="6 6" className={styles.conduitStream} />
              <circle cx="14" cy="18" r="5" fill="#F16E00" className={styles.packetOrb} />
            </svg>
            <i />
            <FeatureIcon name="folder" size={18} />
          </span>

          <div className={styles.server}>
            <span className={styles.serverLed} aria-hidden="true" />
            <FeatureIcon name="control" size={33} />
            <strong>{c.server}</strong>
            <span>{c.kept}</span>
          </div>

          <span className={styles.branch} aria-hidden="true">+</span>

          <div className={styles.node} data-backed-up={phase === 3}>
            <FeatureIcon name="backup" size={30} />
            <strong>{c.backup}</strong>
            <span>{c.separate}</span>
          </div>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            onClick={() => setPhase(phase === 2 ? 3 : 1)}
            disabled={phase === 1}
          >
            {phase === 2 ? c.copy : phase === 3 ? c.retry : c.button}
          </button>
          <p role="status">{c.states[phase]}</p>
        </div>
      </div>

      <details className={styles.access}>
        <summary>{c.access}</summary>
        <div role="group" aria-label={locale === 'ar' ? 'طريقة الوصول' : 'Access method'}>
          {c.modes.map((name, index) => (
            <button key={name} aria-pressed={index === mode} type="button" onClick={() => setMode(index)}>
              {name}
            </button>
          ))}
        </div>
        <p role="status">{c.accessNotes[mode]}</p>
      </details>
    </section>
  );
}
