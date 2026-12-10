'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { fed3, type Locale } from '@/lib/fed3/config';
import { Arrow } from './StationContent';
import landing from './landing.module.css';
import styles from './tools-showcase.module.css';

const copy = {
  ar: {
    title: 'أدوات بتساعدك تحمي خصوصيتك وتنتقل لتطبيقات أكثر أمانًا',
    lead: 'مجانية وبتشتغل على جهازك. محادثاتك وصورك ما بتنرفع لأي خادم.',
    chat: {
      title: 'انقل محادثاتك من واتساب إلى Signal',
      body: 'رسائلك القديمة بتنتقل مع صورها وفيديوهاتها وتواريخها، وبتلاقيها بمحادثتك مع نفس الشخص.',
      needs: 'تجريبية، لأندرويد و iPhone. بدك كمبيوتر، ومعك دليل خطوة بخطوة.',
      action: 'ابدأ نقل المحادثات',
      from: 'واتساب', to: 'Signal',
      hello: 'وصلت الصور؟', reply: 'وصلت، ما أحلاها!',
    },
    photo: {
      title: 'احذف الموقع والبيانات المخفية من صورك',
      body: 'الصورة ممكن تحمل مكان تصويرها ووقتها ونوع تلفونك. شوف شو مخفي فيها، واحذفه قبل ما تشاركها.',
      needs: 'بتشتغل جوّا المتصفح، على التلفون والكمبيوتر.',
      action: 'افحص صورة',
      alt: 'رسم لصورة من عمّان: بيوت حجرية على جبل وقت الغروب',
      clean: 'نظّف الصورة',
      found: 'مثال: هاي البيانات مخفية جوّا الصورة',
      cleaned: 'انحذفت البيانات، والصورة نفسها ما تغيّرت',
      details: [['الموقع', '31.9539, 35.9106'], ['الوقت', '10/03/2026 17:42'], ['التلفون', 'Camera Pro 15']],
    },
  },
  en: {
    title: 'Tools that help you protect your privacy and move to safer apps',
    lead: 'Free, and they run on your own device. Your chats and photos are never uploaded to a server.',
    chat: {
      title: 'Move your chats from WhatsApp to Signal',
      body: 'Your old messages move with their photos, videos and dates, into your chat with the same person.',
      needs: 'Experimental, for Android and iPhone. You need a computer, and a step-by-step guide comes with it.',
      action: 'Start moving chats',
      from: 'WhatsApp', to: 'Signal',
      hello: 'Did the photos arrive?', reply: 'Yes, they look great!',
    },
    photo: {
      title: 'Remove location and hidden data from your photos',
      body: 'A photo can carry where and when it was taken, and which phone you use. See what is hidden and remove it before you share.',
      needs: 'Runs in your browser, on a phone or a computer.',
      action: 'Check a photo',
      alt: 'Drawing of a photo from Amman: stone houses on a hill at sunset',
      clean: 'Clean the photo',
      found: 'Example: this data is hidden inside the photo',
      cleaned: 'The data is gone, and the photo itself has not changed',
      details: [['Location', '31.9539, 35.9106'], ['Time', '10/03/2026 17:42'], ['Phone', 'Camera Pro 15']],
    },
  },
} as const;

// Houses on the hill: x, y, width, height, and whether the wall faces the sun
const houses: [number, number, number, number, boolean][] = [
  [0, 214, 62, 126, false], [54, 190, 58, 150, true], [106, 206, 50, 134, false], [150, 170, 66, 170, true],
  [210, 186, 48, 154, false], [252, 148, 60, 192, true], [306, 164, 56, 176, false], [356, 132, 64, 208, true],
  [414, 152, 52, 188, false], [460, 176, 62, 164, true], [516, 160, 50, 180, false], [560, 188, 80, 152, true],
  [28, 250, 70, 90, true], [120, 242, 74, 98, false], [206, 228, 70, 112, true], [290, 236, 66, 104, false],
  [372, 220, 76, 120, true], [464, 238, 68, 102, false], [548, 246, 92, 94, true],
];

function AmmanHill({ label }: { label?: string }) {
  return <svg className={styles.hill} viewBox="0 0 640 340" preserveAspectRatio="xMidYMax slice" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    <rect width="640" height="340" fill="#f6b87c" />
    <circle cx="486" cy="104" r="40" fill="#f2efe9" />
    <path d="M0 196 110 158 250 120 390 104 520 134 640 168V340H0Z" fill="#562474" opacity=".55" />
    {houses.map(([x, y, width, height, lit], index) => <g key={index}>
      <rect x={x} y={y} width={width} height={height} fill={lit ? '#f2efe9' : '#cdb9b4'} />
      <rect x={x} y={y} width={width} height="4" fill="#062759" opacity=".22" />
      {[0, 1, 2].map(row => [0, 1].map(column => <rect key={`${row}${column}`} x={x + width * (.2 + column * .38)} y={y + 16 + row * 26} width={width * .2} height="13" rx="1" fill={(index + row + column) % 4 === 0 ? '#f16e00' : '#062759'} opacity={(index + row + column) % 4 === 0 ? .9 : .62} />))}
    </g>)}
  </svg>;
}

function Thread({ logo, name, hello, reply }: { logo: string; name: string; hello: string; reply: string }) {
  return <div className={styles.thread}>
    <div className={styles.threadApp}><Image src={logo} width={26} height={26} alt="" unoptimized /><bdi>{name}</bdi></div>
    <span className={styles.day} dir="ltr">31/01/2025</span>
    <p className={styles.incoming}>{hello}</p>
    <div className={styles.picture}><AmmanHill /></div>
    <p className={styles.outgoing}>{reply}</p>
  </div>;
}

export function ToolsShowcase({ locale }: { locale: Locale }) {
  const t = copy[locale];
  const [clean, setClean] = useState(false);
  const toolkit = fed3.routes[locale].toolkit;

  return <section id="toolkit" className={styles.section} aria-labelledby="toolkit-heading">
    <div className={styles.heading}>
      <h2 id="toolkit-heading">{t.title}</h2>
      <p>{t.lead}</p>
    </div>

    <div className={styles.panel}>
      <article className={styles.tool}>
        <div className={styles.transfer} aria-hidden="true">
          <Thread logo="/app-logos/whatsapp.svg" name={t.chat.from} hello={t.chat.hello} reply={t.chat.reply} />
          <span className={styles.direction}><Arrow /></span>
          <Thread logo="/app-logos/signal.svg" name={t.chat.to} hello={t.chat.hello} reply={t.chat.reply} />
        </div>
        <div className={styles.details}>
          <h3>{t.chat.title}</h3>
          <p>{t.chat.body}</p>
          <p className={styles.needs}>{t.chat.needs}</p>
          <Link className={landing.primary} href={`${toolkit}#signal-guide`}>{t.chat.action}<Arrow /></Link>
        </div>
      </article>

      <article className={styles.tool}>
        <div className={styles.photo} data-clean={clean}>
          <AmmanHill label={t.photo.alt} />
          <dl className={styles.hidden} aria-hidden={clean}>
            {t.photo.details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd><bdi dir="ltr">{value}</bdi></dd></div>)}
          </dl>
          <div className={styles.control}>
            <p aria-live="polite">{clean ? t.photo.cleaned : t.photo.found}</p>
            <button type="button" role="switch" aria-checked={clean} onClick={() => setClean(!clean)}>
              {t.photo.clean}<span className={styles.track} aria-hidden="true"><span /></span>
            </button>
          </div>
        </div>
        <div className={styles.details}>
          <h3>{t.photo.title}</h3>
          <p>{t.photo.body}</p>
          <p className={styles.needs}>{t.photo.needs}</p>
          <Link className={landing.primary} href={`${toolkit}#photo-cleaner`}>{t.photo.action}<Arrow /></Link>
        </div>
      </article>
    </div>
  </section>;
}
