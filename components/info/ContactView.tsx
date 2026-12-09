'use client';

import Link from 'next/link';
import { useState } from 'react';
import { fed3, type Locale } from '@/lib/fed3/config';
import {
  initiativeEmail,
  initiativeInstagramHandle,
  initiativeInstagramUrl,
  initiativeMailto,
  initiativeSignalGroupUrl,
} from '@/lib/fed3/public-info';
import styles from './contact-privacy.module.css';

export function ContactView({ locale }: { locale: Locale }) {
  const ar = locale === 'ar';
  const t = (arabic: string, english: string) => (ar ? arabic : english);
  const routes = fed3.routes[locale];
  const arrow = ar ? '←' : '→';
  const [copied, setCopied] = useState(false);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(initiativeEmail);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* Clipboard optional in restricted browsers */
    }
  };

  return (
    <div className={styles.view} data-contact-view>
      <section className={styles.cover} aria-labelledby="contact-title">
        <div className={styles.coverTop}>
          <p className={styles.kicker}>{t('Fed3 · تواصل معنا', 'Fed3 · Contact us')}</p>
          <span className={styles.updatedPill}>{t('Proton Mail مشفّر', 'Encrypted Proton Mail')}</span>
        </div>

        <h1 id="contact-title" className={styles.coverTitle}>
          {ar
            ? <>تواصل معنا <mark className={styles.hlDark}>مباشرة</mark></>
            : <>Reach the team <mark className={styles.hlDark}>directly</mark></>}
        </h1>
        <p className={styles.coverLead}>
          {t(
            'عندك سؤال عن المبادرة، ملاحظة على مقارنة، أو بدك تنسّق ورشة لمؤسسة؟ تواصل معنا بالطريقة الأسرع إلك.',
            'Have a question about Fed3, a correction on a comparison, or want to coordinate a workshop? Use the channel that fits best.'
          )}
        </p>

        <div className={styles.mailBox}>
          <div className={styles.mailAddressWrap}>
            <span className={styles.mailLabel}>{t('البريد المعتمد للفريق', 'Official team email')}</span>
            <a href={initiativeMailto} className={styles.mailAddress}>
              <bdi dir="ltr">{initiativeEmail}</bdi>
            </a>
          </div>
          <div className={styles.mailActions}>
            <a href={initiativeMailto} className={styles.btnOrange}>
              {t('اكتب رسالة', 'Email team')} <span aria-hidden="true">↗</span>
            </a>
            <button type="button" className={styles.btnGhostLight} onClick={() => void copyEmail()} data-copy-email>
              {copied ? t('تم النسخ ✓', 'Copied ✓') : t('نسخ الإيميل', 'Copy email')}
            </button>
          </div>
        </div>
      </section>

      <section className={styles.channelsGrid} aria-label={t('قنوات التواصل المتاحة', 'Available contact channels')}>
        <article className={styles.channelCard}>
          <div>
            <span className={styles.channelTag}>{t('للتصحيحات والورشات', 'Corrections & workshops')}</span>
            <h2><bdi dir="ltr">Proton Mail</bdi></h2>
            <p>{t('للتصحيحات الموثّقة، المشاكل التقنية، واستفسارات المؤسسات والورشات بدون نموذج إرسال أو حفظ بيانات زيادة.', 'For documented corrections, technical issues, and organization enquiries with no site form or extra tracking.')}</p>
          </div>
          <a href={initiativeMailto} className={styles.channelLink}>
            {t('افتح تطبيق البريد', 'Open email app')} <span aria-hidden="true">↗</span>
          </a>
        </article>

        <article className={styles.channelCard}>
          <div>
            <span className={styles.channelTag}>{t('أسئلة سريعة وتجارب', 'Quick questions & trials')}</span>
            <h2>{t('مجتمع Signal', 'Signal community')}</h2>
            <p>{t('إذا عندك سؤال سريع عن البدائل أو السحابة المحلية، ادخل مجتمع السيادة الرقمية وتفاعل مع الفريق والأعضاء.', 'Have a quick question about alternatives or local cloud? Join our Digital Sovereignty group on Signal.')}</p>
          </div>
          <a href={initiativeSignalGroupUrl} target="_blank" rel="noopener noreferrer" className={styles.channelLink}>
            {t('انضم لمجتمع Signal', 'Join Signal group')} <span aria-hidden="true">↗</span>
          </a>
        </article>

        <article className={styles.channelCard}>
          <div>
            <span className={styles.channelTag}>{t('متابعة وريلز', 'Reels & updates')}</span>
            <h2><bdi dir="ltr">{initiativeInstagramHandle}</bdi></h2>
            <p>{t('تابع الريلز القصيرة بالأردني، خطوات الحماية السريعة، وتغطية ورشاتنا في عمّان على إنستغرام.', 'Follow our short Jordanian reels, quick privacy steps, and Amman workshop updates on Instagram.')}</p>
          </div>
          <a href={initiativeInstagramUrl} target="_blank" rel="noopener noreferrer" className={styles.channelLink}>
            {t('افتح إنستغرام', 'Open Instagram')} <span aria-hidden="true">↗</span>
          </a>
        </article>
      </section>

      <section className={styles.twoColGrid} aria-label={t('تفاصيل المراسلة', 'Email details')}>
        <article className={styles.card}>
          <h2>{t('شو تبعث بالرسالة؟', 'What to include')}</h2>
          <ul className={styles.cardBullets}>
            <li>{t('للتصحيح: أرفق رابط الصفحة، المعلومة، والمصدر الرسمي إن وجد.', 'For corrections: share the page URL, the disputed item, and an official source.')}</li>
            <li>{t('لمشكلة تقنية: اذكر نوع الجهاز والمتصفح والخطوات اللي سبقتها.', 'For technical issues: mention your device, browser, and the steps before it occurred.')}</li>
            <li>{t('احذف أي بيانات شخصية من الصور، ولا تبعث كلمات مرور أو رموز دخول.', 'Remove personal details from screenshots, and never send passwords or login codes.')}</li>
          </ul>
        </article>

        <article className={styles.card}>
          <h2>{t('خصوصية مراسلتك', 'Email privacy')}</h2>
          <p>
            {t(
              'بتوصل الرسالة وعنوان المرسل وأي مرفقات تختارها لصندوق بريد الفريق على Proton Mail للرد ومتابعة استفسارك فقط؛ ما بنضيفك لأي قائمة نشر، وتقدر تطلب حذف رسالتك بأي وقت. خدمة بريدك وProton Mail إلهم سياساتهم الخاصة.',
              'Your message, sender address, and chosen attachments reach the team’s Proton Mail inbox solely to reply and follow up; an enquiry never adds you to a mailing list, and you can email the same address to request deletion. Your email provider and Proton Mail have their own policies.'
            )}
          </p>
          <Link href={routes.privacy} className={styles.inlineLink}>
            {t('اقرأ سياسة خصوصية الموقع', 'Read the site privacy policy')} <span aria-hidden="true">{arrow}</span>
          </Link>
        </article>
      </section>

      <section className={styles.noticeBar} aria-labelledby="contact-notice-heading">
        <h2 id="contact-notice-heading">{t('التسجيل والشهادات والساعات التطوعية', 'Registration, certificates and volunteer hours')}</h2>
        <p>
          {t(
            'قريبًا. المواعيد وشروط الانضمام وآلية إصدار الشهادات واحتساب الساعات لم تُعلن بعد. إرسال بريد للاستفسار لا يُعدّ تسجيلًا أو تأكيد قبول، ولا يضمن شهادة أو ساعات تطوعية.',
            'Coming soon. Dates, eligibility, certificate rules and volunteer-hour arrangements have not been announced yet. An email enquiry does not count as registration or confirmation of acceptance and does not guarantee a certificate or volunteer hours.'
          )}
        </p>
        <Link href={`${routes.communities}#community-participation`} className={styles.inlineLink}>
          {t('حالة المشاركة بالمجتمعات', 'Community participation status')} <span aria-hidden="true">{arrow}</span>
        </Link>
      </section>
    </div>
  );
}
