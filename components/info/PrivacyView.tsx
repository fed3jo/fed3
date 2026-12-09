import Link from 'next/link';
import { MetricsPreference } from '@/components/engagement/MetricsPreference';
import { fed3, type Locale } from '@/lib/fed3/config';
import { initiativeEmail, initiativeMailto, policyUpdated } from '@/lib/fed3/public-info';
import styles from './contact-privacy.module.css';

export function PrivacyView({
  locale,
  cmsEnabled,
  singaporeDatabase,
}: {
  locale: Locale;
  cmsEnabled: boolean;
  singaporeDatabase: boolean;
}) {
  const ar = locale === 'ar';
  const t = (arabic: string, english: string) => (ar ? arabic : english);
  const routes = fed3.routes[locale];
  const arrow = ar ? '←' : '→';

  const promises = [
    t('بدون حساب زائر', 'No visitor account'),
    t('بدون إعلانات أو تتبّع', 'Zero ads or trackers'),
    t('حفظ اللعبة محليًا', 'Local game saves'),
    t('إيقاف الإحصاءات بضغطة', '1-tap opt-out'),
  ];

  return (
    <div className={styles.view} data-privacy-view>
      <section className={styles.cover} aria-labelledby="privacy-title">
        <div className={styles.coverTop}>
          <p className={styles.kicker}>{t('Fed3 · الشفافية والخصوصية', 'Fed3 · Transparency & privacy')}</p>
          <p className={styles.updatedPill}>
            {t('آخر تحديث: ', 'Last updated: ')}
            <time dateTime={policyUpdated}>{t('16 تشرين الثاني 2026', 'November 16, 2026')}</time>
          </p>
        </div>

        <h1 id="privacy-title" className={styles.coverTitle}>
          {ar
            ? <>خصوصيتك <mark className={styles.hlDark}>على الموقع</mark></>
            : <>Your privacy <mark className={styles.hlDark}>on this site</mark></>}
        </h1>
        <p className={styles.coverLead}>
          {t(
            'هون بنوضح بصراحة شو بنحفظ على جهازك، شو الإحصاءات المحدودة اللي بتنعدّ، وكيف توقفها بضغطة وحدة.',
            'Here is a plain-language breakdown of what stays on your device, the limited measurements we count, and how to turn them off in one tap.'
          )}
        </p>

        <div className={styles.promisesGrid}>
          {promises.map(label => (
            <div key={label} className={styles.promisePill}>
              <span className={styles.promiseIcon} aria-hidden="true">✓</span>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.controlCard} aria-labelledby="metrics-control-heading">
        <h2 id="metrics-control-heading">{t('تحكّم بإحصاءات النقر واللعب من متصفحك', 'Control click & game measurements')}</h2>
        <MetricsPreference ar={ar} />
        <p>
          {t(
            'تعطيل الإحصاءات بيبقى محفوظًا على جهازك حتى تغيّره أو تمسح بيانات الموقع، وما بعطّل روابط التنزيل أو اللعبة.',
            'The disable-measurement preference stays local until changed or site data is cleared, and never disables download links or gameplay.'
          )}
        </p>
      </section>

      <section className={styles.card} aria-labelledby="local-storage-heading">
        <h2 id="local-storage-heading">{t('شو بنحفظ على جهازك؟', 'What is stored on your device?')}</h2>
        <p>
          {t(
            'التفضيلات وحفظ اللعبة بتستخدم تخزين المتصفح على نفس الجهاز والمتصفح. ما في حساب زائر. تُرسل مراحل المحاولة اللازمة للتحقق من إكمالها، بينما حفظ موقعك وقراراتك باللعبة يبقى محليًا.',
            'Preferences and game saves use browser storage on the same device and browser. There is no visitor account. The run stages needed to validate completion are sent; saved game position and choices stay local.'
          )}
        </p>
        <div className={styles.tableWrap}>
          <table>
            <caption className="sr-only">{t('التخزين المحلي ومدته', 'Browser storage and retention')}</caption>
            <thead>
              <tr>
                {[t('البيان', 'Data'), t('الغاية', 'Purpose'), t('المدة', 'Retention')].map(s => (
                  <th scope="col" key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">{t('تفضيل اللغة', 'Language preference')}</th>
                <td>{t('تذكّر اللغة بعد تبديلها. تُحفظ محليًا وبملف تعريف ارتباط يقرأه الموقع عند فتح العنوان الرئيسي.', 'Remember your language after switching. Stored locally and in a cookie that the site reads when you open its root address.')}</td>
                <td>{t('ملف الارتباط حتى سنة. النسخة المحلية حتى مسحها.', 'Cookie: up to one year. Local copy: until cleared.')}</td>
              </tr>
              <tr>
                <th scope="row">{t('تفضيل تقليل الحركة', 'Reduced-motion preference')}</th>
                <td>{t('تذكّر خيار الحركة، مع احترام إعداد تقليل الحركة بجهازك.', 'Remember your motion choice while respecting your device’s reduced-motion setting.')}</td>
                <td>{t('حتى تمسح بيانات الموقع أو تغيّر التفضيل.', 'Until you clear site data or change the preference.')}</td>
              </tr>
              <tr>
                <th scope="row">{t('حفظ لعبة مكشوف', 'Exposed game save')}</th>
                <td>{t('المرحلة والقرارات ووقت المهمة وعدد النبضات، لاستكمال المحاولة.', 'Checkpoint, choices, mission time and pulse count, so you can resume a run.')}</td>
                <td>{t('حتى إنهاء المهمة أو استبداله بمحاولة جديدة أو مسح بيانات الموقع.', 'Until the mission is completed, a new run replaces it, or site data is cleared.')}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          {t(
            'تقدر تمسحها من إعدادات المتصفح: بيانات المواقع، ثم اختَر هذا الموقع واحذف بياناته وملفات تعريف ارتباطه. هالخطوة بتمسح حفظ اللعبة وبتعيد التفضيلات.',
            'To clear them, open your browser’s site-data settings, select this site and remove its data and cookies. This clears game saves and resets preferences.'
          )}
        </p>
      </section>

      <section className={styles.accordions} aria-label={t('تفاصيل المعالجة والاستضافة', 'Processing and hosting details')}>
        <details className={styles.accordion} open>
          <summary>
            <span>{t('اللعبة واستبيان جاهزية السحابة', 'The game and cloud readiness survey')}</span>
            <span className={styles.accIcon} aria-hidden="true">+</span>
          </summary>
          <div className={styles.accordionBody}>
            <p>{t('الموقع وجهات الاتصال والملفات داخل مكشوف خيالية. اللعبة ما بتطلب موقع جهازك الحقيقي أو دفتر عناوينك أو ملفاتك. الاستبيان يحفظ الإجابات التي تختار إرسالها واسم المؤسسة ووسائل التواصل إذا طلبتها الأسئلة المنشورة، مع نسخة الأسئلة واللغة ووقت الإرسال والموافقة ونتيجة الجاهزية. تبقى الإجابات في ذاكرة الصفحة قبل الإرسال، ولا نحفظ مسودتها محليًا.', 'Locations, contacts and files in Exposed are fictional. The game does not request your real device location, address book or files. The survey stores the answers you choose to submit, including organization name and contact details when requested by published questions, together with the question revision, language, submission time, consent and readiness result. Before submission, answers stay in page memory; no local draft is saved.')}</p>
            <p>{t('ردود الاستبيان للمراجعة والتواصل من المديرين المخوّلين، وتحليل الجاهزية يعتمد على نقاط الاختيارات الظاهرة ولا يعني قبولًا أو وعدًا بالخدمة. تُحذف تفاصيل الردود وملاحظات المتابعة بعد سنة، وتبقى أعداد الاختيارات وفئات الجاهزية اليومية حسب نسخة الأسئلة بدون أسماء أو نصوص. التنظيف مجدول كل ساعة؛ قد يتأخر إذا كانت الخدمة متوقفة. تقدر تطلب حذف ردك عبر بريد الفريق مع مرجع الرد. صادرات المدير ونسخ المزود لها إدارة احتفاظ منفصلة ويجب حذف نسخ التفاصيل عند انتهاء الغرض منها.', 'Responses are reviewed by authorized managers for follow-up. Readiness uses points assigned to choices and does not confirm acceptance or a service. Detailed responses and follow-up notes are deleted after one year. Daily choice counts and readiness bands remain by question revision, without names or free text. Cleanup is scheduled hourly and may be delayed if the service is stopped. You can request deletion by emailing the team with your response reference. Manager exports and provider backups have separate retention controls; detailed copies should be deleted when no longer needed.')}</p>
            <Link href={`${routes['home-cloud']}#cloud-readiness`} className={styles.inlineLink}>
              {t('استبيان الجاهزية', 'Readiness survey')} <span aria-hidden="true">{arrow}</span>
            </Link>
          </div>
        </details>

        <details className={styles.accordion}>
          <summary>
            <span>{t('إحصاءات النقر واللعب وحماية الخادم', 'Click and game measurements & rate limiting')}</span>
            <span className={styles.accIcon} aria-hidden="true">+</span>
          </summary>
          <div className={styles.accordionBody}>
            <p>{t('نعدّ نقرات روابط التنزيل حسب التطبيق والنظام المختار وتاريخ عمّان، ومرات بدء اللعبة وإكمال تسليم الملفات. نقر الرابط لا يثبت تنزيل الملف أو تثبيت التطبيق، وعدد الجلسات والإكمالات لا يثبت عدد الأشخاص الفريدين. نسبة الإكمال تقارن المحاولات التي بدأت واكتملت ضمن الفترة نفسها بالمحاولات التي بدأت فيها.', 'We count download-link clicks by app, selected platform and Amman date, and game starts and successful file-delivery completions. A click does not prove downloading or installing. Session and completion counts do not establish unique people. The completion rate compares runs that started and completed within the selected period with runs started in that period.')}</p>
            <p>{t('لكل نقرة معرّف حدث عشوائي لمنع إعادة احتساب الإرسال. ولكل محاولة لعب معرّف عشوائي وتذكرة موقّعة صالحة حتى 24 ساعة، محفوظة بتخزين جلسة التبويب حتى إغلاقه أو استبدال المحاولة. نرسل رقم المرحلة للتحقق من الترتيب ولا نرسل قرارات الخصوصية أو الموقع داخل المدينة. نحذف أحداث القياس التفصيلية بعد 30 يومًا، والمحاولات بعد انتهاء صلاحيتها، ونُبقي المجاميع اليومية بدون معرّفات. الشبكة ومنع القياس وإعادة اللعب والعبث تؤثر على الدقة.', 'Each click has a random event ID for deduplication. Each game attempt has a random ID and a signed ticket valid for up to 24 hours, held in tab session storage until the tab closes or the attempt is replaced. Stage numbers validate sequence; privacy choices and city position are not sent. Detailed measurement events are deleted after 30 days, attempts after expiry, and daily totals remain without identifiers. Connectivity, disabled measurement, replay and manipulation affect accuracy.')}</p>
            <p>{t('جداول القياس ما فيها أسماء أو جهات اتصال أو موقع دقيق أو بصمة جهاز أو عنوان IP. للحد من الطلبات نستخدم مشتق HMAC من عنوان الاتصال ومفتاح خادم يتغير نطاقه كل يوم، في جدول حماية منفصل؛ لا نربطه بالأحداث أو الردود، ويُنظّف خلال ساعتين في التشغيل المعتاد. عنوان IP الخام لا يُحفظ في جداولنا، لكن مزودي الاتصال والاستضافة قد يعالجوه بسجلاتهم المستقلة. قاعدة المحتوى والردود والقياس لدى Supabase في سنغافورة، والخادم على Vercel.', 'Measurement tables contain no names, contacts, precise location, device fingerprints or IP addresses. Rate limiting uses an HMAC derived from the connection address and a server secret with a daily scope, in a separate security table. It is not linked to events or responses and is cleaned within two hours in normal operation. Raw IP addresses are not saved in our tables, but connection and hosting providers may process them in separate logs. Content, responses and measurements are stored with Supabase in Singapore; the server runs on Vercel.')}</p>
          </div>
        </details>

        <details className={styles.accordion}>
          <summary>
            <span>{t('الاستضافة والروابط الخارجية', 'Hosting and external links')}</span>
            <span className={styles.accIcon} aria-hidden="true">+</span>
          </summary>
          <div className={styles.accordionBody}>
            <p>{t('النسخة العامة مستضافة على Vercel. فتح الموقع يتطلب إرسال طلبات اتصال لمزوّد الاستضافة؛ وقد تعالج البنية التحتية بيانات تقنية مثل عنوان IP ووقت الطلب والمسار ومعلومات المتصفح لأغراض التشغيل والحماية. هاد منفصل عن حفظ اللعبة المحلي وعن إحصاءاتنا المحددة. ما بنحدّد هون مدة لسجلات المزود بدون إعداد موثّق.', 'The public site is hosted on Vercel. Opening it sends connection requests to the hosting provider; infrastructure may process technical data such as IP address, request time and path, and browser information for operation and security. This is separate from local game saves and our limited measurements. We do not state a provider-log retention period without a documented configuration.')}</p>
            <p>{t((cmsEnabled ? 'الخطوط والوسائط المرفقة بالموقع تُقدّم منه، ووسائط المكتبة الجديدة من Supabase.' : 'الخطوط ووسائط النسخة الحالية تُقدّم من الموقع،') + ' بدون تضمين مشغّل YouTube أو أدوات إعلانات. روابط تنزيل التطبيقات والمراجع ودليل Google Docs تفتح خدمات خارجية عند اختيارك؛ بتخضع لسياساتها وقد تسجّل زيارتك. قراءة ملخص دليل السحابة هون ما بتحتاج حساب Google، وفتح المرجع الخارجي اختياري.', (cmsEnabled ? 'Fonts and bundled media are served from the site; new media-library files come from Supabase.' : 'Current fonts and media are served from the site,') + ' without an embedded YouTube player or advertising tools. App downloads, references and the Google Docs guide open external services when you choose them; those services have their own policies and may record your visit. Reading the cloud-guide summary here does not require a Google account, and opening the external reference is optional.')}</p>
            <div className={styles.sourceLinks}>
              <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer" className={styles.inlineLink}>{t('خصوصية Vercel', 'Vercel privacy')} ↗</a>
              <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className={styles.inlineLink}>{t('خصوصية Google', 'Google privacy')} ↗</a>
              <a href="https://proton.me/mail/privacy-policy" target="_blank" rel="noopener noreferrer" className={styles.inlineLink}>{t('خصوصية Proton Mail', 'Proton Mail privacy')} ↗</a>
            </div>
          </div>
        </details>

        {cmsEnabled && (
          <details className={styles.accordion}>
            <summary>
              <span>{t('إدارة المحتوى والوسائط وقاعدة البيانات', 'Content administration, media and database')}</span>
              <span className={styles.accIcon} aria-hidden="true">+</span>
            </summary>
            <div className={styles.accordionBody}>
              {singaporeDatabase && (
                <p>{t('قاعدة بيانات مشروع المبادرة الحالي مستضافة في منطقة سنغافورة لدى Supabase (ap-southeast-1). هاي خدمة سحابية خارجية لإدارة محتوى الموقع وحسابات المشرفين، وتختلف عن نموذج السحابة المحلية الذي نشرحه للمؤسسات. استضافة الموقع على Vercel وتوصيل الوسائط لهما مسارات تشغيل منفصلة.', 'The initiative’s current Supabase database is hosted in the Singapore region (ap-southeast-1). This external cloud service manages site content and staff accounts. It is separate from the local-cloud model we explain to organizations. Vercel site hosting and media delivery have separate operational paths.')}</p>
              )}
              <p>{t('تستخدم لوحة الإدارة Supabase للمصادقة وحفظ التطبيقات ووسائطها. حسابات الإدارة للمشرفين المعتمدين فقط؛ قراءة الموقع ما بتحتاج حساب. عند دخول المشرف تُرسل بيانات دخوله إلى خدمة المصادقة من خلال الخادم، وتُحفظ جلسة بملفات تعريف ارتباط HttpOnly حتى ثماني ساعات من آخر تحديث للجلسة. تسجيل الخروج يمسح جلسة هذا المتصفح. سجل الإدارة يحفظ بريد المشرف والإجراء والوقت، ويطلع عليه الفريق المصرّح له.', 'The dashboard uses Supabase for authentication, app content and media. Admin accounts are restricted to approved staff; reading the site requires no account. Staff sign-in details are sent to the authentication service through the server. HttpOnly session cookies last up to eight hours from the last session refresh. Signing out clears the session in this browser. The admin log records the staff email, action and time and is accessible to authorized staff.')}</p>
              <p>{t('ملفات مكتبة الوسائط معدّة للنشر وروابطها عامة، حتى لو لم تُرفق بمنشور بعد. فتح صورة أو فيديو محفوظ في Supabase يرسل طلبًا لمزوّد التخزين قد يتضمن بيانات الاتصال التقنية. المسودات النصية وصلاحيات الفريق والنسخ الاحتياطية ليست متاحة للزوار. اختيار منطقة المشروع وإدارة سجلاته ونسخه يتمان ضمن إعداد الخدمة.', 'Media-library files are intended for publication and their URLs are public, even before attachment to a published app. Opening a Supabase-hosted image or video sends a storage request that may include technical connection data. Text drafts, staff permissions and backups are not available to visitors. Project region, logs and backups are managed through the service configuration.')}</p>
              <a href="https://supabase.com/privacy" target="_blank" rel="noopener noreferrer" className={styles.inlineLink}>{t('خصوصية Supabase', 'Supabase privacy')} ↗</a>
            </div>
          </details>
        )}

        <details className={styles.accordion}>
          <summary>
            <span>{t('إذا راسلتنا عبر Proton Mail', 'If you email us on Proton Mail')}</span>
            <span className={styles.accIcon} aria-hidden="true">+</span>
          </summary>
          <div className={styles.accordionBody}>
            <p>{t('تصل رسالتك وبيانات المرسل والمرفقات التي تختارها إلى بريد الفريق على Proton Mail للرد ومتابعة استفسارك. لا تُعدّ الرسالة تسجيلًا بفرصة أو اشتراكًا بقائمة نشر. تجنّب إرسال بيانات حساسة، وراسلنا للاستفسار عن رسالتك أو طلب حذفها. إرسال البريد يخضع أيضًا لخدمة البريد التي تستخدمها.', 'Your message, sender details and attachments you choose reach the team’s Proton Mail inbox to respond and follow up. An email is not registration for an opportunity or a mailing-list subscription. Avoid sending sensitive data, and contact us to ask about your message or request deletion. Sending email also involves your own email provider.')}</p>
            <a href={initiativeMailto} className={styles.inlineLink}><bdi dir="ltr">{initiativeEmail}</bdi></a>
          </div>
        </details>
      </section>
    </div>
  );
}
