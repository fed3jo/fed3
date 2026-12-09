import { useState, type ReactNode } from 'react';
import type { Locale } from '@/lib/fed3/config';
import { cloudSources } from '@/lib/fed3/cloud';
import { homeCloudGuideUrl } from '@/lib/fed3/cloud-guide';
import type { CloudScreenshotId } from '@/lib/fed3/cloud-screenshots';
import { CloudScreenshot } from './CloudScreenshot';
import styles from './trial.module.css';

type TrialStep = {
  title: string;
  summary: ReactNode;
  bullets: string[];
  shot?: CloudScreenshotId;
  extraShots?: CloudScreenshotId[];
  commands?: string[];
  links?: [string, string][];
};

const steps: Record<Locale, TrialStep[]> = {
  ar: [
    {
      title: 'جهّز جهاز Lubuntu ومنَع السكون',
      summary: <>الخطوة الأولى في دليل المبادرة: حرق نظام <mark>Lubuntu</mark> على فلاشة وتثبيته بأخف نسخة على الجهاز القديم.</>,
      bullets: [
        'نزّل ملف Lubuntu ISO واحرقه على فلاشة 4GB+ عبر Rufus.',
        'عند التثبيت اختَر Minimal Installation ثم Erase Disk (على SSD إن وُجد).',
        'بعد التشغيل افتح Power Management وأوقف السكون عند إغلاق شاشة اللابتوب (Lid / Idle).',
      ],
      shot: 'lubuntu',
      links: [['تنزيل Lubuntu', 'https://lubuntu.me/downloads/'], ['أداة Rufus للفلاشة', 'https://rufus.ie/']],
    },
    {
      title: 'فعّل جدار الحماية وثبّت Nextcloud',
      summary: <>من Terminal على جهاز الخادم: حدّث النظام، افتح منافذ الويب في <mark>UFW</mark>، ونزّل Nextcloud عبر Snap.</>,
      bullets: [
        'حدّث النظام وثبّت snapd إذا لم يكن موجودًا.',
        'فعّل جدار الحماية UFW وافتح المنفذين 80 و443.',
        'ثبّت Nextcloud وتأكد من اكتمال العملية عبر snap changes.',
      ],
      commands: [
        'sudo apt update && sudo apt install snapd -y',
        'sudo ufw enable && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp',
        'sudo snap install nextcloud',
        'snap changes nextcloud',
      ],
      links: [['تعليمات Nextcloud Snap', cloudSources.snap]],
    },
    {
      title: 'أنشئ حساب المدير وافتح عنوان الشبكة',
      summary: <>أنشئ حساب المدير مباشرة، ثم أضف عنوان الـ IP المحلي في <mark>trusted_domains</mark> لتفتح السحابة من أجهزتك.</>,
      bullets: [
        'أنشئ حساب المدير بكلمة مرور قوية مختلفة عن كلمة مرور Linux.',
        'انسخ أول IP يظهر من أمر hostname -I (مثال 192.168.1.15).',
        'أضفه للخانة رقم 1 في trusted_domains ثم افتحه بالمتصفح.',
      ],
      commands: [
        'sudo nextcloud.manual-install admin StrongPass123',
        'hostname -I',
        'sudo nextcloud.occ config:system:set trusted_domains 1 --value="192.168.1.15"',
      ],
      shot: 'updates',
      links: [['إعداد العنوان المحلي', cloudSources.snap + '/Hosts-and-FQDN-for-Nextcloud-snap']],
    },
    {
      title: 'ارفع أول ملف وفعّل العربية والأوفيس',
      summary: <>جرّب رفع أول ملف، حوّل الواجهة إلى <mark>اللغة العربية</mark>، وأضف تطبيقات الصور والمستندات حسب حاجة جهازك.</>,
      bullets: [
        'من Files اضغط New ثم Upload files لرفع مستند تجريبي.',
        'من Personal settings → Language اختَر اللغة العربية.',
        'من قائمة التطبيقات فعّل Contacts وCalendar وMemories وCollabora (أو ONLYOFFICE — واحد فقط).',
      ],
      shot: 'upload',
      extraShots: ['collabora'],
      links: [['شرح الملفات والمشاركة', cloudSources.daily]],
    },
    {
      title: 'اربط أجهزتك وشارك بصلاحيات ونسخ',
      summary: <>المرحلة الأخيرة: اربط الهاتف والكمبيوتر عبر التطبيق الرسمي وجرّب <mark>المشاركة الآمنة واستعادة النسخ</mark>.</>,
      bullets: [
        'نزّل تطبيق Nextcloud الرسمي على الهاتف أو اللابتوب وأدخل عنوان السحابة.',
        'شارك مجلدًا بصلاحية عرض فقط، كلمة مرور، وتاريخ انتهاء.',
        'جرّب استعادة ملف محذوف وتابع تبويب التحديثات دوريًا.',
      ],
      shot: 'files',
      extraShots: ['sharing', 'versions'],
      links: [['تنزيل تطبيق Nextcloud', cloudSources.clients]],
    },
  ],
  en: [
    {
      title: 'Prepare Lubuntu & disable sleep',
      summary: <>Step 1 from the initiative guide: flash <mark>Lubuntu</mark> to a USB drive and install the minimal system on your old device.</>,
      bullets: [
        'Download the Lubuntu ISO and flash it onto a 4GB+ USB using Rufus.',
        'Choose Minimal Installation and Erase Disk (prefer an SSD if available).',
        'After boot, open Power Management and disable sleep on Lid close and Idle.',
      ],
      shot: 'lubuntu',
      links: [['Download Lubuntu', 'https://lubuntu.me/downloads/'], ['Create USB with Rufus', 'https://rufus.ie/']],
    },
    {
      title: 'Enable firewall & install Nextcloud',
      summary: <>In Terminal on the server: update packages, open web ports in <mark>UFW</mark>, and install Nextcloud via Snap.</>,
      bullets: [
        'Update apt and install snapd if needed.',
        'Enable UFW firewall and allow ports 80 and 443.',
        'Install Nextcloud and verify completion with snap changes.',
      ],
      commands: [
        'sudo apt update && sudo apt install snapd -y',
        'sudo ufw enable && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp',
        'sudo snap install nextcloud',
        'snap changes nextcloud',
      ],
      links: [['Nextcloud Snap instructions', cloudSources.snap]],
    },
    {
      title: 'Create admin account & trust local IP',
      summary: <>Create your admin user from Terminal, then add the local IP to <mark>trusted_domains</mark> so your devices can connect.</>,
      bullets: [
        'Create an admin account with a strong password separate from your Linux login.',
        'Copy the first IP printed by hostname -I (e.g. 192.168.1.15).',
        'Set trusted_domains slot 1 to that IP, then open it in your browser.',
      ],
      commands: [
        'sudo nextcloud.manual-install admin StrongPass123',
        'hostname -I',
        'sudo nextcloud.occ config:system:set trusted_domains 1 --value="192.168.1.15"',
      ],
      shot: 'updates',
      links: [['Configure the local address', cloudSources.snap + '/Hosts-and-FQDN-for-Nextcloud-snap']],
    },
    {
      title: 'Upload first file & enable Arabic + Office',
      summary: <>Upload a sample file, switch the interface to <mark>Arabic</mark> if preferred, and add only the apps your server needs.</>,
      bullets: [
        'In Files, select New → Upload files to test a sample document.',
        'Open Personal settings → Language to switch languages.',
        'From Apps, enable Contacts, Calendar, Memories, and Collabora (or ONLYOFFICE — pick one).',
      ],
      shot: 'upload',
      extraShots: ['collabora'],
      links: [['Files and sharing guide', cloudSources.daily]],
    },
    {
      title: 'Connect devices, share & test restore',
      summary: <>Final check: connect your phone and laptop using the official client and test <mark>scoped sharing and file recovery</mark>.</>,
      bullets: [
        'Install the official Nextcloud client on your phone or laptop and enter the server IP.',
        'Share a test folder with read-only access, password, and expiry date.',
        'Test restoring a deleted version and check Updates periodically.',
      ],
      shot: 'files',
      extraShots: ['sharing', 'versions'],
      links: [['Download the Nextcloud app', cloudSources.clients]],
    },
  ],
};

export function CloudTrialGuide({ locale }: { locale: Locale }) {
  const ar = locale === 'ar';
  const [active, setActive] = useState(0);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [shotVariant, setShotVariant] = useState<CloudScreenshotId | null>(null);
  const list = steps[locale];
  const step = list[active];
  const shotOptions: CloudScreenshotId[] = [
    ...(step.shot ? [step.shot] : []),
    ...(step.extraShots ?? []),
  ];
  const activeShot = shotVariant && shotOptions.includes(shotVariant) ? shotVariant : step.shot;

  const shotLabels: Record<CloudScreenshotId, string> = ar
    ? {
        lubuntu: 'شاشة تثبيت Lubuntu',
        updates: 'تحديثات Nextcloud',
        upload: 'رفع الملفات (New)',
        collabora: 'إعداد Collabora Office',
        files: 'واجهة الملفات',
        sharing: 'إعدادات المشاركة',
        versions: 'استعادة الإصدارات',
      }
    : {
        lubuntu: 'Lubuntu installer',
        updates: 'Nextcloud updates',
        upload: 'Upload menu (New)',
        collabora: 'Collabora Office setup',
        files: 'Files view',
        sharing: 'Sharing permissions',
        versions: 'Version restore',
      };

  const copyCommand = async (cmd: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedIndex(idx);
      window.setTimeout(() => setCopiedIndex(prev => (prev === idx ? null : prev)), 1800);
    } catch {
      /* Clipboard optional in restricted contexts */
    }
  };

  return (
    <section id="cloud-trial" tabIndex={-1} className={styles.trial} aria-labelledby="cloud-trial-heading">
      <div className={styles.heading}>
        <div>
          <h2 id="cloud-trial-heading">
            {ar
              ? <>نفّذ خطوات Nextcloud <mark>بـ 5 محطات مختصرة</mark></>
              : <>Run Nextcloud in <mark>5 concise steps</mark></>}
          </h2>
          <p>{ar ? 'ملخص عملي مباشر من دليل المبادرة — مع أوامر جاهزة للنسخ ولقطات شاشة حقيقية.' : 'A fast, executable summary of the initiative guide — with copyable commands and real screenshots.'}</p>
        </div>
        <a href={homeCloudGuideUrl} target="_blank" rel="noopener noreferrer">
          {ar ? 'دليل المبادرة المصوّر الكامل' : 'Full illustrated initiative guide'} ↗
        </a>
      </div>

      <div className={styles.workspace}>
        <ol className={styles.steps} aria-label={ar ? 'خطوات التجربة' : 'Trial steps'}>
          {list.map(({ title }, index) => (
            <li key={title}>
              <button
                type="button"
                aria-label={title}
                aria-current={active === index ? 'step' : undefined}
                onClick={() => {
                  setActive(index);
                  setCopiedIndex(null);
                  setShotVariant(null);
                }}
              >
                <bdi>{index + 1}</bdi>
                <span>{title}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className={styles.detail} aria-live="polite">
          <p className={styles.position}>
            {ar ? 'الخطوة' : 'Step'} <bdi>{active + 1} / {list.length}</bdi>
          </p>
          <h3>{step.title}</h3>
          <p className={styles.summary}>{step.summary}</p>
          <ul className={styles.bullets}>
            {step.bullets.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>

          {step.commands && (
            <div className={styles.commands}>
              {step.commands.map((command, idx) => (
                <div key={command} className={styles.commandRow}>
                  <pre dir="ltr"><code>{command}</code></pre>
                  <button
                    type="button"
                    className={styles.copyBtn}
                    onClick={() => void copyCommand(command, idx)}
                    aria-label={ar ? `نسخ الأمر ${idx + 1}` : `Copy command ${idx + 1}`}
                  >
                    {copiedIndex === idx ? (ar ? 'تم النسخ ✓' : 'Copied ✓') : (ar ? 'نسخ' : 'Copy')}
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeShot && (
            <div className={styles.shotPrimary}>
              {shotOptions.length > 1 && (
                <div className={styles.shotTabs} role="tablist" aria-label={ar ? 'لقطات الشاشة لهذه الخطوة' : 'Screenshots for this step'}>
                  {shotOptions.map(id => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={activeShot === id}
                      className={activeShot === id ? styles.shotTabActive : styles.shotTab}
                      onClick={() => setShotVariant(id)}
                    >
                      {shotLabels[id]}
                    </button>
                  ))}
                </div>
              )}
              <CloudScreenshot id={activeShot} locale={locale} sizes="(max-width: 790px) 85vw, 58vw" />
            </div>
          )}

          <div className={styles.links}>
            {step.links?.map(([label, href]) => (
              <a key={href} href={href} target="_blank" rel="noopener noreferrer">
                {label} ↗
              </a>
            ))}
          </div>

          <div className={styles.buttons}>
            <button type="button" onClick={() => { setActive(active - 1); setShotVariant(null); setCopiedIndex(null); }} disabled={active === 0}>
              {ar ? 'الخطوة السابقة' : 'Previous step'}
            </button>
            <button type="button" onClick={() => { setActive(active + 1); setShotVariant(null); setCopiedIndex(null); }} disabled={active === list.length - 1}>
              {ar ? 'الخطوة التالية' : 'Next step'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
