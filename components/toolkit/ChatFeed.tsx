'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Locale } from '@/lib/fed3/config';
import type { MediaStore } from '@/lib/toolkit/media-store';
import { UNKNOWN_MIME, downloadNameFor, formatBytes } from '@/lib/toolkit/media-types';
import type { WhatsAppMessage } from '@/lib/toolkit/whatsapp-parser';
import styles from './toolkit.module.css';

const PAGE = 150;
const AUTO_LOAD_LIMIT = 40 * 1024 * 1024;

const copy = {
  ar: {
    toStart: 'أول المحادثة',
    toEnd: 'آخر المحادثة',
    feed: 'رسائل المحادثة',
    loading: 'جاري الفتح...',
    play: 'شغّل الفيديو',
    download: 'نزّل الملف',
    failed: 'تعذّر فتح المرفق، اضغط لإعادة المحاولة',
    cantShow: 'متصفحك لا يعرض هذه الصيغة',
    missing: 'الملف غير موجود داخل ملف التصدير',
    omitted: 'ميديا لم يضمّنها واتساب في التصدير',
    open: 'افتح الصورة بحجمها الكامل',
  },
  en: {
    toStart: 'Start of chat',
    toEnd: 'End of chat',
    feed: 'Chat messages',
    loading: 'Opening...',
    play: 'Play video',
    download: 'Download file',
    failed: 'Could not open this attachment. Tap to retry',
    cantShow: 'Your browser cannot display this format',
    missing: 'This file is not inside the export',
    omitted: 'Media WhatsApp left out of the export',
    open: 'Open full-size image',
  },
} as const;

type AttachmentProps = {
  name: string;
  kind: NonNullable<WhatsAppMessage['attachmentKind']>;
  mime: string;
  store: MediaStore | null;
  locale: Locale;
};

function Attachment({ name, kind, mime, store, locale }: AttachmentProps) {
  const t = copy[locale];
  const size = store?.sizeOf(name) ?? null;
  const needsTap = kind === 'document' || (kind === 'video' && (size ?? 0) > AUTO_LOAD_LIMIT);

  const holder = useRef<HTMLDivElement>(null);
  const [wanted, setWanted] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [problem, setProblem] = useState<'failed' | 'cantShow' | null>(null);

  useEffect(() => {
    const el = holder.current;
    if (!el || needsTap || size === null) return;
    const observer = new IntersectionObserver(
      entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        setWanted(true);
        observer.disconnect();
      },
      { root: el.closest('[data-chat-feed]'), rootMargin: '500px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [needsTap, size]);

  useEffect(() => {
    if (!wanted || !store) return;
    let current = true;
    store.load(name, mime).then(
      next => current && setUrl(next),
      () => {
        if (!current) return;
        setWanted(false);
        setProblem('failed');
      },
    );
    return () => {
      current = false;
    };
  }, [wanted, store, name, mime]);

  const download = async () => {
    if (!store) return;
    try {
      const a = document.createElement('a');
      a.href = await store.load(name, mime);
      a.download = downloadNameFor(name, mime);
      a.click();
    } catch {
      setProblem('failed');
    }
  };

  if (size === null) {
    return (
      <div className={styles.bubbleMedia}>
        <span className={styles.attachmentChip} dir="auto">{name}</span>
        <span className={styles.mediaNote}>{t.missing}</span>
      </div>
    );
  }

  if (problem === 'failed') {
    return (
      <div className={styles.bubbleMedia}>
        <button
          type="button"
          className={styles.fileRow}
          onClick={() => {
            setProblem(null);
            if (kind === 'document') void download();
            else setWanted(true);
          }}
        >
          <strong dir="auto">{name}</strong>
          <span>{t.failed}</span>
        </button>
      </div>
    );
  }

  if (kind === 'document' || problem === 'cantShow') {
    return (
      <div className={styles.bubbleMedia}>
        <button type="button" className={styles.fileRow} onClick={() => void download()}>
          <strong dir="auto">{downloadNameFor(name, mime)}</strong>
          <span>{problem === 'cantShow' ? `${t.cantShow} · ` : ''}{t.download} · <bdi>{formatBytes(size)}</bdi></span>
        </button>
      </div>
    );
  }

  return (
    <div ref={holder} className={styles.bubbleMedia} data-kind={kind}>
      {url && kind === 'image' ? (
        <a href={url} target="_blank" rel="noopener" aria-label={t.open}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={name} onError={() => setProblem('cantShow')} />
        </a>
      ) : url && kind === 'audio' ? (
        <audio controls preload="metadata" src={url} onError={() => setProblem('cantShow')} />
      ) : url && kind === 'video' ? (
        <video
          controls
          playsInline
          preload="metadata"
          src={url}
          onError={() => setProblem('cantShow')}
          // HEVC clips load with sound and no picture where the codec is missing
          onLoadedMetadata={e => e.currentTarget.videoWidth === 0 && setProblem('cantShow')}
        />
      ) : needsTap && !wanted ? (
        <button type="button" className={styles.mediaPlaceholder} onClick={() => setWanted(true)}>
          {t.play} · <bdi>{formatBytes(size)}</bdi>
        </button>
      ) : (
        <span className={styles.mediaPlaceholder}>{t.loading}</span>
      )}
    </div>
  );
}

type ChatFeedProps = {
  messages: WhatsAppMessage[];
  selfName: string;
  store: MediaStore | null;
  locale: Locale;
};

/**
 * Shows every message it is given. Only a window around the reader is in the page, and it grows in
 * both directions on scroll, so a chat with tens of thousands of messages stays responsive.
 */
export function ChatFeed({ messages, selfName, store, locale }: ChatFeedProps) {
  const t = copy[locale];
  const total = messages.length;
  const box = useRef<HTMLDivElement>(null);
  const topEdge = useRef<HTMLDivElement>(null);
  const bottomEdge = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState({ start: 0, end: Math.min(PAGE, total) });
  // What the scroll position should do once the next window is in the page
  const pendingScroll = useRef<{ to: 'start' | 'end' } | { fromBottom: number } | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    const pending = pendingScroll.current;
    pendingScroll.current = null;
    if (!el || !pending) return;
    if ('fromBottom' in pending) el.scrollTop = el.scrollHeight - pending.fromBottom;
    else el.scrollTop = pending.to === 'start' ? 0 : el.scrollHeight;
  }, [range]);

  useEffect(() => {
    const el = box.current;
    if (!el || !topEdge.current || !bottomEdge.current) return;
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          if (entry.target === topEdge.current && range.start > 0) {
            pendingScroll.current = { fromBottom: el.scrollHeight - el.scrollTop };
            setRange(r => ({ ...r, start: Math.max(0, r.start - PAGE) }));
            return;
          }
          if (entry.target === bottomEdge.current && range.end < total) {
            setRange(r => ({ ...r, end: Math.min(total, r.end + PAGE) }));
            return;
          }
        }
      },
      { root: el, rootMargin: '800px' },
    );
    observer.observe(topEdge.current);
    observer.observe(bottomEdge.current);
    return () => observer.disconnect();
  }, [range, total]);

  const jump = (to: 'start' | 'end') => {
    pendingScroll.current = { to };
    setRange(to === 'start' ? { start: 0, end: Math.min(PAGE, total) } : { start: Math.max(0, total - PAGE), end: total });
  };

  return (
    <>
      <div className={styles.feedNav}>
        <button type="button" className={styles.secondaryBtn} onClick={() => jump('start')}>{t.toStart}</button>
        <button type="button" className={styles.secondaryBtn} onClick={() => jump('end')}>{t.toEnd}</button>
      </div>
      <div ref={box} className={styles.chatPreview} data-chat-feed role="region" aria-label={t.feed} tabIndex={0}>
        <div ref={topEdge} className={styles.feedEdge} aria-hidden="true" />
        {messages.slice(range.start, range.end).map(msg => {
          const isMe = !msg.isSystem && selfName !== '' && msg.sender === selfName;
          const tone = msg.isSystem ? styles.bubbleSystem : isMe ? styles.bubbleMe : styles.bubbleOther;
          return (
            <article key={msg.id} className={`${styles.bubble} ${tone}`}>
              {!msg.isSystem && (
                <div className={styles.bubbleMeta}>
                  <span dir="auto">{msg.sender}</span>
                  <time dir="ltr">{msg.displayTime}</time>
                </div>
              )}
              {msg.attachmentName && msg.attachmentKind && (
                <Attachment
                  name={msg.attachmentName}
                  kind={msg.attachmentKind}
                  mime={msg.attachmentMime ?? UNKNOWN_MIME}
                  store={store}
                  locale={locale}
                />
              )}
              {msg.mediaOmitted && <span className={styles.mediaNote}>{t.omitted}</span>}
              {msg.text && <p className={styles.bubbleText} dir="auto">{msg.text}</p>}
            </article>
          );
        })}
        <div ref={bottomEdge} className={styles.feedEdge} aria-hidden="true" />
      </div>
    </>
  );
}
