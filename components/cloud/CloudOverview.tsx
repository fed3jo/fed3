import type { Locale } from '@/lib/fed3/config';
import { FeatureIcon } from '@/components/shared/FeatureIcon';
import { CloudScreenshot } from './CloudScreenshot';
import styles from './redesign.module.css';

export function CloudOverview({ locale }: { locale: Locale }) {
  const ar = locale === 'ar';
  const features = ar ? [
    ['folder', 'ملفات بمكان واحد', 'ارفعوا الصور والمستندات وحدّدوا المجلدات للمزامنة بين الهاتف والكمبيوتر.'],
    ['people', 'صلاحيات دقيقة للفريق', 'حساب لكل شخص مع تحكّم كامل بالعرض والتعديل وانتهاء روابط المشاركة.'],
    ['backup', 'نسخة منفصلة للاستعادة', 'المزامنة بتنقل الحذف أيضاً؛ لذلك نجهّز نسخة مستقلة ونجرّب استعادتها.'],
  ] : [
    ['folder', 'Files in one place', 'Upload photos and documents, then pick which folders sync across phone and computer.'],
    ['people', 'Clear team permissions', 'One account per person with full control over viewing, editing, and link expiry.'],
    ['backup', 'A separate recovery copy', 'Sync carries deletions too, so we keep a separate backup and practise restoring it.'],
  ];

  const replaces = ar
    ? ['بديل Google Drive / iCloud', 'بديل Google Photos', 'بديل Google Docs / Office', 'بديل اشتراكات التخزين']
    : ['Replaces Google Drive / iCloud', 'Replaces Google Photos', 'Replaces Google Docs / Office', 'No monthly storage fees'];

  return <section id="cloud-overview" tabIndex={-1} className={styles.overview} aria-labelledby="cloud-overview-heading">
    <div className={styles.sectionHead}>
      <div>
        <h2 id="cloud-overview-heading">
          {ar
            ? <>جهاز قديم عندكم… <mark className={styles.overviewMark}>سحابة خاصة لفريقكم</mark></>
            : <>Hardware you already have… <mark className={styles.overviewMark}>your team’s private cloud</mark></>}
        </h2>
        <div className={styles.replacesStrip} aria-label={ar ? 'الخدمات التي يغني عنها Nextcloud' : 'Services Nextcloud replaces'}>
          {replaces.map(item => <span key={item} className={styles.replacePill}>{item}</span>)}
        </div>
      </div>
      <p>{ar ? 'مركز مجتمعي أو عائلة بتقدر تحفظ ملفاتها وصورها على جهازها مع Nextcloud — بدون وسطاء وبدون اشتراك شهري.' : 'A community center or family can store files and photos on its own hardware with Nextcloud — no third-party servers and no monthly fees.'}</p>
    </div>
    <div className={styles.serviceLayout}>
      <div className={styles.serviceFeatures}>{features.map(([icon, title, detail]) => <article key={icon}>
        <span><FeatureIcon name={icon} size={23} /></span>
        <div><h3>{title}</h3><p>{detail}</p></div>
      </article>)}</div>
      <CloudScreenshot id="files" locale={locale} sizes="(max-width: 800px) 88vw, 49vw" />
    </div>
    <div className={styles.sectionActions}>
      <a href="#cloud-flow">{ar ? 'شوفوا مسار الملف' : 'Follow a file'} <span aria-hidden="true">↓</span></a>
      <a href="#cloud-requirements">{ar ? 'قارنوا مواصفات الأجهزة' : 'Compare hardware specs'} <span aria-hidden="true">↓</span></a>
      <a href="#cloud-trial">{ar ? 'ابدأوا التثبيت بـ 5 خطوات' : 'Jump to 5-step install'} <span aria-hidden="true">↓</span></a>
    </div>
  </section>;
}
