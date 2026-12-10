'use client';

import { useEffect, useState } from 'react';
import type { Locale } from '@/lib/fed3/config';
import styles from './toolkit.module.css';

const TOOL_ZIP_URL = 'https://github.com/fed3jo/fed3/archive/refs/heads/main.zip';
const NODE_URL = 'https://nodejs.org/en/download';
const COMMANDS = {
  // Windows blocks npx.ps1 in PowerShell by default, while npx.cmd always runs
  windows: 'npx.cmd -y tsx@4 scripts/signal-merge/index.ts',
  unix: 'npx -y tsx@4 scripts/signal-merge/index.ts',
} as const;

type Phone = 'android' | 'iphone';
type Step = { title: string; body: string; command?: boolean; link?: { href: string; label: string } };
type Phase = { title: string; steps: Step[] };
/** What differs on an iPhone: step texts by their number in the Android guide, warnings and help. */
type PhoneText = { steps: Record<number, Step>; tested: string; help: [string, string][] };

// Button names are Signal's own, from the English and Arabic translations of its Android and iPhone apps
const copy = {
  ar: {
    tag: 'لأندرويد و iPhone',
    phoneLabel: 'شو تلفونك؟',
    title: 'انقل محادثتك مع صورها إلى Signal، خطوة بخطوة',
    intro:
      'تحتاج تلفونك وعليه Signal، وكمبيوتر، وحوالي نصف ساعة. كل الشغل يتم على أجهزتك، ولا شيء يُرفع لأي خادم.',
    warningTitle: 'اقرأ هذا قبل ما تبدأ',
    warnings: [
      'في الخطوة 11 تحذف Signal من التلفون. لا تحذفه قبل أن تكون نسختك الأصلية ومفتاح الاستعادة محفوظين خارج التلفون.',
      'الأداة تنقل المحادثات بين شخصين، وليس المجموعات. والشخص لازم يكون عندك في Signal أصلًا.',
    ],
    phases: [
      {
        title: 'على التلفون: جهّز الملفين',
        steps: [
          {
            title: 'صدّر المحادثة من واتساب',
            body: 'افتح المحادثة ← النقاط الثلاث ← المزيد ← تصدير الدردشة ← «تضمين الوسائط». احفظ ملف ZIP.',
          },
          {
            title: 'فعّل النسخ الاحتياطي في Signal',
            body: 'الإعدادات ← «النُسخ الاحتياطية» ← «النُسخ الاحتياطية على الجهاز» ← «تفعيل النسخ الاحتياطية»، ثم اختر مجلدًا. إذا كانت مفعّلة عندك، انتقل للخطوة التالية.',
          },
          {
            title: 'احفظ مفتاح الاستعادة',
            body: 'من نفس الشاشة اضغط «عرض مفتاح الاستعادة». المفتاح 64 خانة. اكتبه على ورقة أو في مدير كلمات السر، ولا ترسله لأي شخص. بدونه لا تفتح النسخة أبدًا.',
          },
          {
            title: 'أنشئ نسخة جديدة الآن',
            body: 'من نفس الشاشة اضغط «إنشاء نسخة احتياطية» وانتظر حتى تنتهي. أي رسالة Signal تصلك بعدها لن تكون في النسخة، فكمّل باقي الخطوات في نفس الجلسة.',
          },
        ],
      },
      {
        title: 'على الكمبيوتر: ادمج المحادثة',
        steps: [
          {
            title: 'انقل الملفين للكمبيوتر',
            body: 'وصّل التلفون بكيبل USB، وانسخ ملف ZIP من واتساب والمجلد SignalBackups كاملًا كما هو. لازم تكون النسخة من التلفون نفسه؛ نسخة Signal على الكمبيوتر فيها رسائل أقل.',
          },
          {
            title: 'نصّب Node.js',
            body: 'حمّل النسخة المكتوب بجانبها LTS ونصّبها بالخيارات العادية. إذا كان عندك الإصدار 22 أو أحدث، انتقل للخطوة التالية.',
            link: { href: NODE_URL, label: 'صفحة تحميل Node.js' },
          },
          {
            title: 'حمّل الأداة وفك الضغط',
            body: 'الكود مفتوح ومنشور كاملًا على GitHub. حمّل الملف وفك ضغطه، ثم ادخل المجلد ⁦fed3-main⁩ حتى ترى ملف ⁦package.json⁩.',
            link: { href: TOOL_ZIP_URL, label: 'حمّل الأداة (ZIP، حوالي 90 ميغابايت)' },
          },
          {
            title: 'شغّل الأداة',
            body: 'اختر نظام جهازك، وافتح نافذة الأوامر داخل المجلد نفسه:',
            command: true,
          },
          {
            title: 'جاوب على أسئلة الأداة بالترتيب',
            body: 'اسحب ملف ZIP إلى النافذة واضغط Enter. اسحب مجلد SignalBackups واضغط Enter. الصق مفتاح الاستعادة واضغط Enter، ومن الطبيعي ألا يظهر شيء أثناء اللصق. تأكد من اسمك واسم الشخص، ثم اكتب y واضغط Enter.',
          },
          {
            title: 'انتظر كلمة Done',
            body: 'تعيد الأداة فتح النسخة الجديدة وتفحصها قبل أن تكتب Done. تجد النتيجة في مجلد «Signal Merged» بجانب ملف واتساب. إذا ظهر أي خطأ، توقف هنا ولا تلمس التلفون؛ نسختك الأصلية لم تتغير.',
          },
        ],
      },
      {
        title: 'على التلفون: استعد النسخة المدموجة',
        steps: [
          {
            title: 'انسخ النسخة الجديدة للتلفون، ثم احذف Signal',
            body: 'انسخ مجلد «Signal Merged» كاملًا إلى مجلد التنزيلات في التلفون. تأكد أن النسخة الأصلية والمفتاح محفوظان على الكمبيوتر، وبعدها احذف Signal ونصّبه من جديد.',
          },
          {
            title: 'اختر الاستعادة، ولا تنشئ حسابًا جديدًا',
            body: 'افتح Signal ← «الاستعادة أو النقل» ← «هاتفي القديم ليس بحوزتي» ← «استعادة النسخة الاحتياطية على الجهاز». إذا طلب رقمك، أكمل التحقق بنفس الرقم. لا تضغط «تخطِّي الاستعادة»، لأنك لن تقدر ترجع لها.',
          },
          {
            title: 'اختر المجلد وأدخل المفتاح',
            body: 'اضغط «اختر مجلد النسخة الاحتياطية» وحدد المجلد «Signal Merged» نفسه، وليس الملفات داخله. اضغط «استعادة النسخة الاحتياطية» وأدخل مفتاح الاستعادة نفسه.',
          },
          {
            title: 'تأكد قبل ما تحذف أي شيء',
            body: 'افتح المحادثة وتأكد أن الرسائل القديمة موجودة. الصور والفيديوهات قد تأخذ دقائق حتى تظهر. احتفظ بالنسخة الأصلية وملف واتساب لأسبوع على الأقل.',
          },
        ],
      },
    ],
    windows: 'ويندوز',
    unix: 'ماك ولينكس',
    openTerminal: {
      windows: 'اضغط بالزر اليمين على مكان فارغ داخل المجلد واختر «Open in Terminal». ثم الصق هذا الأمر واضغط Enter:',
      unix: 'افتح تطبيق Terminal، واكتب cd وبعدها مسافة، واسحب المجلد إلى النافذة واضغط Enter. ثم الصق هذا الأمر واضغط Enter:',
    },
    copyCommand: 'انسخ الأمر',
    copied: 'تم النسخ!',
    helpTitle: 'إذا واجهتك مشكلة',
    tested: 'الأداة تجريبية. جرّبنا النقل كاملًا على تلفون أندرويد حقيقي ونجح، لكن احتفظ بنسختك الأصلية لأن كل تلفون مختلف.',
    help: [
      ['«This key does not open this backup»', 'المفتاح لا يخص هذه النسخة. ارجع إلى «عرض مفتاح الاستعادة» في Signal وانسخه من جديد.'],
      ['«No Signal backup found»', 'اسحب المجلد SignalBackups نفسه، الذي بداخله مجلد files ومجلد يبدأ بـ signal-backup.'],
      ['عندك ملف واحد ينتهي بـ ⁦.backup⁩', 'هذه صيغة Signal القديمة. حدّث Signal وأنشئ نسخة جديدة، أو استخدم result.json مع signalbackup-tools.'],
    ],
    iphone: {
      tested: 'الأداة تجريبية على iPhone: كود Signal المنشور يقرأ نفس النسخة التي تكتبها الأداة، لكن لم نجرّب بعد الاستعادة على iPhone حقيقي.',
      steps: {
        1: {
          title: 'صدّر المحادثة من واتساب',
          body: 'افتح المحادثة ← اضغط اسم الشخص فوق ← انزل لآخر الصفحة ← تصدير الدردشة، واختر التصدير مع الوسائط. ثم اختر «حفظ في الملفات».',
        },
        2: {
          title: 'فعّل النسخ الاحتياطي في Signal',
          body: 'حدّث Signal أولًا، لأن هذه الميزة موجودة من الإصدار 8.30. الإعدادات ← «النسخ الاحتياطية» ← «النُسخ الاحتياطية على الجهاز»، ثم «اختر مجلدًا». اختر مجلدًا داخل «على الـ iPhone»، وليس iCloud Drive. إذا كان «تحسين مساحة التخزين على سيجنال» مفعّلًا عندك، أوقفه حتى تدخل صورك القديمة في النسخة.',
        },
        4: {
          title: 'أنشئ نسخة جديدة الآن',
          body: 'من نفس الشاشة اضغط «إنشاء نسخة احتياطية الآن» وانتظر حتى تنتهي. أي رسالة Signal تصلك بعدها لن تكون في النسخة، فكمّل باقي الخطوات في نفس الجلسة.',
        },
        5: {
          title: 'انقل الملفين للكمبيوتر',
          body: 'في تطبيق «الملفات» اضغط مطولًا على المجلد SignalBackups واختر «ضغط»، فيصير ملف ZIP واحد. ابعثه مع ملف واتساب للكمبيوتر عن طريق LocalSend، أو AirDrop إذا عندك ماك. على الكمبيوتر فك ضغط SignalBackups فقط، واترك ملف واتساب كما هو.',
          link: { href: '/ar/apps/localsend/', label: 'تعرّف على LocalSend' },
        },
        11: {
          title: 'ابعث النسخة الجديدة للـ iPhone، ثم احذف Signal',
          body: 'على الكمبيوتر اضغط المجلد «Signal Merged» في ملف ZIP وابعثه للـ iPhone. في تطبيق «الملفات» احفظه داخل «على الـ iPhone» واضغط عليه ليفك الضغط، وتأكد أن بداخله مجلد SignalBackups. تأكد أن النسخة الأصلية والمفتاح محفوظان على الكمبيوتر، وبعدها احذف Signal ونصّبه من جديد.',
        },
        12: {
          title: 'اختر الاستعادة، ولا تنشئ حسابًا جديدًا',
          body: 'افتح Signal ← «استعادة أو نقل الحساب» ← «هاتفي القديم ليس بحوزتي» ← «استعادة النسخة الاحتياطية على الجهاز». إذا طلب رقمك، أكمل التحقق بنفس الرقم. لا تضغط «تسجيل بدون نقل»، لأنك لن تقدر ترجع لها.',
        },
        13: {
          title: 'اختر المجلد وأدخل المفتاح',
          body: 'حدد المجلد «Signal Merged» نفسه، وليس الملفات داخله، واضغط «افتح». ثم أدخل مفتاح الاستعادة نفسه.',
        },
      },
      help: [
        ['لا تجد «النُسخ الاحتياطية على الجهاز»', 'حدّث Signal من App Store. الميزة موجودة على iPhone من الإصدار 8.30.'],
        ['Signal يقول إنه لا توجد نسخة في المجلد', 'اختر المجلد الذي تجد داخله SignalBackups مباشرة. أحيانًا فك الضغط يضع المجلد داخل مجلد ثانٍ بنفس الاسم.'],
      ],
    },
    after:
      'رسائلك القديمة ستظهر بعلامة «مُرسلة» فقط، لأن ملف واتساب لا يذكر إذا وصلت أو قُرئت. والملفات التي لم يضعها واتساب في التصدير يظهر مكانها ⁦<Media omitted>⁩.',
  },
  en: {
    tag: 'For Android and iPhone',
    phoneLabel: 'Which phone do you have?',
    title: 'Move your chat and its photos to Signal, step by step',
    intro:
      'You need your phone with Signal on it, a computer, and about half an hour. Everything happens on your own devices and nothing is uploaded to any server.',
    warningTitle: 'Read this before you start',
    warnings: [
      'In step 11 you delete Signal from the phone. Do not delete it until your original backup and recovery key are saved somewhere else.',
      'The tool moves chats between two people, not groups. The person must already be in your Signal.',
    ],
    phases: [
      {
        title: 'On the phone: prepare the two files',
        steps: [
          {
            title: 'Export the chat from WhatsApp',
            body: 'Open the chat → three dots → More → Export chat → "Include media". Save the ZIP file.',
          },
          {
            title: 'Turn on backups in Signal',
            body: 'Settings → "Backups" → "On-device backups" → "Turn on backups", then choose a folder. If they are already on, go to the next step.',
          },
          {
            title: 'Save your recovery key',
            body: 'On the same screen tap "View recovery key". It has 64 characters. Write it on paper or keep it in a password manager, and never send it to anyone. Without it the backup can never be opened.',
          },
          {
            title: 'Make a fresh backup now',
            body: 'On the same screen tap "Create backup" and wait for it to finish. Signal messages that arrive later will not be in it, so do the remaining steps in one sitting.',
          },
        ],
      },
      {
        title: 'On the computer: merge the chat',
        steps: [
          {
            title: 'Copy both to the computer',
            body: 'Connect the phone by USB, then copy the WhatsApp ZIP and the whole SignalBackups folder exactly as it is. Use the backup made on the phone; one made by Signal on a computer holds fewer messages.',
          },
          {
            title: 'Install Node.js',
            body: 'Download the version marked LTS and install it with the normal options. If you have version 22 or newer, go to the next step.',
            link: { href: NODE_URL, label: 'Node.js download page' },
          },
          {
            title: 'Download the tool and unzip it',
            body: 'The code is open and fully published on GitHub. Download the file, unzip it, and open the fed3-main folder until you see the file package.json.',
            link: { href: TOOL_ZIP_URL, label: 'Download the tool (ZIP, about 90 MB)' },
          },
          {
            title: 'Run the tool',
            body: 'Choose your system and open a command window inside that same folder:',
            command: true,
          },
          {
            title: "Answer the tool's questions in order",
            body: 'Drag the ZIP into the window and press Enter. Drag the SignalBackups folder and press Enter. Paste the recovery key and press Enter; it is normal that nothing shows while you paste. Check your name and the other person, then type y and press Enter.',
          },
          {
            title: 'Wait for the word Done',
            body: 'The tool opens the new backup again and checks it before it prints Done. The result is in a folder called "Signal Merged" next to your WhatsApp file. If you see an error, stop here and leave the phone alone; your original backup has not changed.',
          },
        ],
      },
      {
        title: 'On the phone: restore the merged backup',
        steps: [
          {
            title: 'Copy the new backup to the phone, then delete Signal',
            body: 'Copy the whole "Signal Merged" folder into Downloads on the phone. Make sure the original backup and the key are saved on the computer, then uninstall Signal and install it again.',
          },
          {
            title: 'Choose restore, do not create a new account',
            body: 'Open Signal → "Restore or transfer" → "I don\'t have my old phone" → "Restore on-device backup". If it asks for your number, verify the same number. Do not tap "Skip restore", because you cannot come back to it.',
          },
          {
            title: 'Choose the folder and enter the key',
            body: 'Tap "Choose backup folder" and select the "Signal Merged" folder itself, not the files inside it. Tap "Restore backup" and enter the same recovery key.',
          },
          {
            title: 'Check before you delete anything',
            body: 'Open the chat and make sure the old messages are there. Photos and videos can take a few minutes to appear. Keep the original backup and the WhatsApp file for at least a week.',
          },
        ],
      },
    ],
    windows: 'Windows',
    unix: 'Mac and Linux',
    openTerminal: {
      windows: 'Right-click an empty spot inside the folder and choose "Open in Terminal". Then paste this command and press Enter:',
      unix: 'Open the Terminal app, type cd and a space, drag the folder into the window and press Enter. Then paste this command and press Enter:',
    },
    copyCommand: 'Copy command',
    copied: 'Copied!',
    helpTitle: 'If something goes wrong',
    tested: 'The tool is experimental. We completed a full transfer on a real Android phone, but keep your original backup because every phone is different.',
    help: [
      ['"This key does not open this backup"', 'The key belongs to a different backup. Go back to "View recovery key" in Signal and copy it again.'],
      ['"No Signal backup found"', 'Drag the SignalBackups folder itself: it holds a files folder and one whose name starts with signal-backup.'],
      ['You have a single file ending in .backup', "That is Signal's old format. Update Signal and make a new backup, or use result.json with signalbackup-tools."],
    ],
    iphone: {
      tested: "The tool is experimental on iPhone: Signal's published code reads the same backup the tool writes, but we have not yet tried the restore on a real iPhone.",
      steps: {
        1: {
          title: 'Export the chat from WhatsApp',
          body: 'Open the chat → tap the person\'s name at the top → scroll to the end → Export Chat, and choose to attach media. Then choose "Save to Files".',
        },
        2: {
          title: 'Turn on backups in Signal',
          body: 'Update Signal first, because this feature starts with version 8.30. Settings → "Backups" → "On-Device Backups", then "Choose Folder". Choose a folder inside "On My iPhone", not iCloud Drive. If "Optimize Signal Storage" is on, turn it off so your older photos are included.',
        },
        4: {
          title: 'Make a fresh backup now',
          body: 'On the same screen tap "Back Up Now" and wait for it to finish. Signal messages that arrive later will not be in it, so do the remaining steps in one sitting.',
        },
        5: {
          title: 'Copy both to the computer',
          body: 'In the Files app, touch and hold the SignalBackups folder and choose "Compress" to get one ZIP file. Send it and the WhatsApp file to the computer with LocalSend, or with AirDrop if you have a Mac. On the computer unzip SignalBackups only, and leave the WhatsApp file as it is.',
          link: { href: '/en/apps/localsend/', label: 'About LocalSend' },
        },
        11: {
          title: 'Send the new backup to the iPhone, then delete Signal',
          body: 'On the computer, compress the "Signal Merged" folder into a ZIP and send it to the iPhone. In the Files app save it inside "On My iPhone", tap it to unzip, and check that it holds a SignalBackups folder. Make sure the original backup and the key are saved on the computer, then delete Signal and install it again.',
        },
        12: {
          title: 'Choose restore, do not create a new account',
          body: 'Open Signal → "Restore or Transfer Account" → "I don\'t have my old phone" → "Restore On-Device Backup". If it asks for your number, verify the same number. Do not tap "Register without Transferring", because you cannot come back to it.',
        },
        13: {
          title: 'Choose the folder and enter the key',
          body: 'Select the "Signal Merged" folder itself, not the files inside it, and tap "Open". Then enter the same recovery key.',
        },
      },
      help: [
        ['You cannot find "On-Device Backups"', 'Update Signal from the App Store. The iPhone app has it from version 8.30.'],
        ['Signal says there is no backup in the folder', 'Choose the folder that directly holds SignalBackups. Unzipping sometimes puts a folder inside another one with the same name.'],
      ],
    },
    after:
      'Your old messages will only show as "sent", because the WhatsApp file does not say whether they were delivered or read. Files that WhatsApp left out of the export show as <Media omitted>.',
  },
} satisfies Record<Locale, { phases: Phase[]; help: [string, string][]; iphone: PhoneText } & Record<string, unknown>>;

export function SignalTransferGuide({ locale }: { locale: Locale }) {
  const t = copy[locale];
  const [system, setSystem] = useState<keyof typeof COMMANDS>('windows');
  const [phone, setPhone] = useState<Phone>('android');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (/iPhone|iPad|iPod/.test(navigator.userAgent)) setPhone('iphone');
  }, []);

  const iphone: PhoneText | null = phone === 'iphone' ? t.iphone : null;
  // The single-file .backup only ever existed on Android, so iPhone swaps that entry for its own
  const help = iphone ? [...t.help.slice(0, -1), ...iphone.help] : t.help;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(COMMANDS[system]);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable; the command stays selectable
    }
  };

  const firstNumber = (phase: number) => t.phases.slice(0, phase).reduce((total, p) => total + p.steps.length, 1);

  return (
    <section id="signal-guide" className={styles.guide} aria-labelledby="signal-guide-title">
      <header className={styles.guideHeader}>
        <span className={styles.exportTag}>{t.tag}</span>
        <h3 id="signal-guide-title">{t.title}</h3>
        <p>{t.intro}</p>
        <div className={styles.guidePhone} role="group" aria-labelledby="signal-guide-phone">
          <span id="signal-guide-phone">{t.phoneLabel}</span>
          {([['android', 'Android'], ['iphone', 'iPhone']] as const).map(([id, label]) => (
            <button key={id} type="button" className={styles.secondaryBtn} aria-pressed={phone === id} onClick={() => setPhone(id)}>
              {label}
            </button>
          ))}
        </div>
      </header>

      <div className={styles.noticeBox} role="note">
        <strong>{t.warningTitle}</strong>
        <ul className={styles.guideWarnings}>
          <li>{iphone?.tested ?? t.tested}</li>
          {t.warnings.map(warning => <li key={warning}>{warning}</li>)}
        </ul>
      </div>

      {t.phases.map((phase, position) => (
        <div key={phase.title} className={styles.guidePhase}>
          <h4>{phase.title}</h4>
          <ol className={styles.guideSteps} start={firstNumber(position)}>
            {phase.steps.map((shared: Step, index) => {
              const number = firstNumber(position) + index;
              const step = iphone?.steps[number] ?? shared;
              return (
              <li key={number} className={styles.guideStep}>
                <span className={styles.guideNumber} aria-hidden="true">{number}</span>
                <div className={styles.guideStepBody}>
                  <strong>{step.title}</strong>
                  <p>{step.body}</p>
                  {step.link && (
                    <a href={step.link.href} target="_blank" rel="noopener noreferrer" className={styles.guideLink}>
                      {step.link.label}
                    </a>
                  )}
                  {step.command && (
                    <div className={styles.guideCommand}>
                      <div className={styles.dropzoneActions}>
                        {(['windows', 'unix'] as const).map(id => (
                          <button
                            key={id}
                            type="button"
                            className={styles.secondaryBtn}
                            aria-pressed={system === id}
                            onClick={() => setSystem(id)}
                          >
                            {t[id]}
                          </button>
                        ))}
                      </div>
                      <p>{t.openTerminal[system]}</p>
                      <pre className={styles.codeBlock} tabIndex={0}>{COMMANDS[system]}</pre>
                      <button type="button" className={`${styles.primaryBtn} ${styles.navyBtn}`} onClick={() => void handleCopy()}>
                        {copied ? t.copied : t.copyCommand}
                      </button>
                    </div>
                  )}
                </div>
              </li>
              );
            })}
          </ol>
        </div>
      ))}

      <p className={styles.guideAfter}>{t.after}</p>

      <div className={styles.guidePhase}>
        <h4>{t.helpTitle}</h4>
        <dl className={styles.guideHelp}>
          {help.map(([problem, answer]) => (
            <div key={problem}>
              <dt>{problem}</dt>
              <dd>{answer}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
