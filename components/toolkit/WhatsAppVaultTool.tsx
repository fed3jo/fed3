'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import type { Locale } from '@/lib/fed3/config';
import {
  VAULT_HTML_END,
  createVaultSealer,
  renderVaultHtmlStart,
  type VaultAttachmentAsset,
} from '@/lib/toolkit/encrypted-vault';
import { MediaStore } from '@/lib/toolkit/media-store';
import { UNKNOWN_MIME, kindFromMime, sniffMime } from '@/lib/toolkit/media-types';
import { buildSignalBackupCliCommand, buildSignalImportJson } from '@/lib/toolkit/signal-json';
import { parseWhatsAppChat, sampleWhatsAppChat, type WhatsAppChat } from '@/lib/toolkit/whatsapp-parser';
import { readZipArchive, type ZipArchive } from '@/lib/toolkit/zip-reader';
import { ChatFeed } from './ChatFeed';
import { SignalTransferGuide } from './SignalTransferGuide';
import styles from './toolkit.module.css';

// Base64 adds a third, and browsers struggle to open an HTML file much larger than this becomes
const MAX_VAULT_MEDIA_BYTES = 500 * 1024 * 1024;
// WhatsApp itself stops a with-media export at about this many of the latest messages
const WHATSAPP_MEDIA_EXPORT_CAP = 10_000;

/** WhatsApp exports photos and videos sent "as document" with no extension; the file's own bytes say what they are. */
async function identifyNamelessMedia(chat: WhatsAppChat, zip: ZipArchive): Promise<WhatsAppChat> {
  const found = new Map<string, string>();
  for (const msg of chat.messages) {
    const name = msg.attachmentName;
    if (!name || msg.attachmentMime !== UNKNOWN_MIME || found.has(name)) continue;
    const entry = zip.findEntry(name);
    if (!entry) continue;
    try {
      const mime = sniffMime(await zip.readHead(entry, 16));
      if (mime) found.set(name, mime);
    } catch {
      // Stays a plain downloadable document
    }
  }
  if (found.size === 0) return chat;
  return {
    ...chat,
    messages: chat.messages.map(msg => {
      const mime = msg.attachmentName ? found.get(msg.attachmentName) : undefined;
      return mime ? { ...msg, attachmentMime: mime, attachmentKind: kindFromMime(mime) } : msg;
    }),
  };
}

/** In a two-person export the file is named after the other person. */
function guessSelf(chat: WhatsAppChat): string {
  const { participants, title } = chat;
  if (participants.length === 2 && participants.includes(title)) {
    return participants.find(name => name !== title) ?? '';
  }
  return participants[1] ?? participants[0] ?? '';
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000); // a large vault takes a while to write to disk
}

const copy = {
  ar: {
    title: 'خزنة محادثاتك + محوّل Signal',
    subtitle:
      'اقرأ ملف تصدير واتساب (.zip مع المرفقات أو .txt) داخل متصفحك فقط، احفظه كخزنة HTML مشفّرة بكلمة سر تفتح بدون إنترنت، أو انقله إلى Signal.',
    dropTitle: 'ارمي ملف تصدير واتساب هنا أو اختره من جهازك',
    dropHint: 'يدعم تصدير أندرويد وآيفون بالعربي والإنجليزي (.zip أو .txt). حتى تظهر الصور والفيديوهات والفويسات هنا، اختر «تضمين الوسائط» وقت التصدير.',
    pickFile: 'اختر ملف واتساب (.zip / .txt)',
    trySample: 'جرّب بمحادثة تجريبية',
    howExport: 'من واتساب: الدردشة ← المزيد / الاسم ← تصدير الدردشة (Export Chat)',
    statsMessages: 'عدد الرسائل',
    statsPeople: 'المشاركون',
    statsMedia: 'المرفقات في الملف',
    statsFormat: 'الصيغة المكتشفة',
    whoAmI: 'من أنا في هذه المحادثة؟',
    filterSender: 'تصفية حسب المرسل',
    allSenders: 'جميع المشاركين',
    searchLabel: 'ابحث داخل المحادثة',
    searchPlaceholder: 'ابحث عن كلمة أو اسم...',
    mediaOnly: 'رسائل بمرفقات فقط',
    showingCount: (shown: number, total: number) => `معروض ${shown} من أصل ${total} رسالة`,
    vaultTag: 'للجميع — iPhone و Android والكمبيوتر',
    vaultTitle: 'مسار أ: خزنة HTML مشفّرة بدون إنترنت',
    vaultDesc:
      'يُغلق محادثتك كاملة مع صورها وفيديوهاتها وفويساتها داخل ملف صفحة واحدة مشفّر بـ AES-256-GCM. تفتحه من أي متصفح بكلمة سرك حتى بدون شبكة.',
    passphraseLabel: 'كلمة سر فك التشفير (4 أحرف على الأقل)',
    passphrasePlaceholder: 'اختر كلمة سر قوية واحفظها...',
    downloadVault: 'حمّل الخزنة المشفّرة (.html)',
    encrypting: (done: number, total: number) =>
      total > 0 ? `جاري التشفير محليًا... ${done} / ${total}` : 'جاري التشفير محليًا...',
    reading: 'جاري قراءة الملف محليًا...',
    omittedNote: (n: number) =>
      `${n} مرفق مكتوب في المحادثة أن وسائطه مستبعدة (Media omitted): واتساب نفسه لم يضعها في ملف التصدير، فلا يمكن عرضها من هذا الملف.`,
    noMediaNote:
      'هذا الملف تصدير «بدون وسائط»، لذلك فيه نص فقط. لعرض الصور والفيديوهات أعد التصدير من واتساب واختر «تضمين الوسائط».',
    capNote:
      'واتساب يحدّ التصدير مع الوسائط بأحدث 10,000 رسالة تقريبًا. إذا كانت محادثتك أقدم من أول رسالة ظاهرة هنا، صدّرها مرة ثانية «بدون وسائط» لتحصل على نص أطول.',
    signalTag: 'لأندرويد و iPhone',
    signalTitle: 'مسار ب: انقلها إلى Signal مع صورها',
    signalDesc:
      'Signal لا يوفر استيرادًا رسميًا من واتساب، فبنينا أداة مفتوحة المصدر تشتغل على كمبيوترك وتدمج محادثتك بنسخة Signal الاحتياطية، مع الصور والفيديوهات والفويسات.',
    signalGuideLink: 'افتح الخطوات، خطوة بخطوة',
    oldFormatTitle: 'نسختك بالصيغة القديمة (ملف واحد ينتهي بـ ⁦.backup⁩)؟',
    signalWarn:
      'هذه الصيغة على أندرويد فقط. حمّل result.json وادمجه بالأداة المفتوحة signalbackup-tools. اكتب فيها --listrecipients لتعرف رقم جهة الاتصال، وحطه مكان <RECIPIENT_ID> في الأمر. هذا الملف فيه النص فقط بدون الصور والفيديو.',
    downloadJson: 'حمّل result.json',
    copyCmd: 'انسخ أمر التيرمينال',
    copied: 'تم النسخ!',
    signalLink: 'اقرأ مقارنة Signal الكاملة وخطوات الانتقال',
    parseError: 'تعذّر قراءة هذا الملف كملف تصدير واتساب صالح.',
    noMessagesError: 'لم نجد رسائل واضحة بنمط واتساب داخل الملف. تأكد أنه ملف تصدير دردشة (.txt أو .zip يحتوي _chat.txt).',
    vaultReady: (saved: number, skipped: number) =>
      `تم إنشاء وتحميل الخزنة المشفّرة محليًا على جهازك، وفيها ${saved} مرفق.${skipped > 0 ? ` لم يدخل ${skipped} مرفق لكبر الحجم أو لأنه غير موجود أو تالف، فاحتفظ بملف واتساب الأصلي.` : ''}`,
    vaultError: 'تعذّر إنشاء الخزنة في هذا المتصفح. جرّب من الكمبيوتر إذا كان ملفك كبيرًا.',
    jsonReady: 'تم إنشاء وتحميل ملف result.json محليًا.',
  },
  en: {
    title: 'WhatsApp Vault & Signal Bridge',
    subtitle:
      'Read WhatsApp exports (.zip with media or .txt) locally in your browser, seal an offline AES-256-GCM encrypted HTML vault, or move the chat to Signal.',
    dropTitle: 'Drop a WhatsApp export (.zip or .txt) here or pick a file',
    dropHint: 'Supports Android & iOS exports in Arabic and English. To see photos, videos and voice notes here, choose "Include media" when exporting.',
    pickFile: 'Choose WhatsApp file (.zip / .txt)',
    trySample: 'Try sample family chat',
    howExport: 'In WhatsApp: Chat menu -> More / Contact Info -> Export Chat',
    statsMessages: 'Messages',
    statsPeople: 'Participants',
    statsMedia: 'Attachments in file',
    statsFormat: 'Detected format',
    whoAmI: 'Who am I in this chat?',
    filterSender: 'Filter by sender',
    allSenders: 'All participants',
    searchLabel: 'Search messages',
    searchPlaceholder: 'Search text or sender...',
    mediaOnly: 'Media messages only',
    showingCount: (shown: number, total: number) => `Showing ${shown} of ${total} messages`,
    vaultTag: 'For Everyone — iOS, Android & Desktop',
    vaultTitle: 'Path A: Offline Encrypted HTML Vault',
    vaultDesc:
      'Seals your whole chat, with its photos, videos and voice notes, into a single AES-256-GCM encrypted HTML file. Open it anytime in any browser offline with your passphrase.',
    passphraseLabel: 'Vault passphrase (minimum 4 characters)',
    passphrasePlaceholder: 'Choose a strong passphrase...',
    downloadVault: 'Download Encrypted Vault (.html)',
    encrypting: (done: number, total: number) =>
      total > 0 ? `Encrypting locally... ${done} / ${total}` : 'Encrypting locally...',
    reading: 'Reading the file locally...',
    omittedNote: (n: number) =>
      `${n} attachments are marked "Media omitted": WhatsApp did not put them in the export, so they cannot be shown from this file.`,
    noMediaNote:
      'This is a "without media" export, so it holds text only. To see photos and videos, export again from WhatsApp and choose "Include media".',
    capNote:
      'WhatsApp limits exports with media to roughly the latest 10,000 messages. If your chat is older than the first message here, export it again "without media" for a longer text history.',
    signalTag: 'For Android and iPhone',
    signalTitle: 'Path B: Move it to Signal with its photos',
    signalDesc:
      'Signal has no official WhatsApp import, so we built an open-source tool that runs on your computer and merges your chat into a Signal backup, with its photos, videos and voice notes.',
    signalGuideLink: 'Open the step-by-step guide',
    oldFormatTitle: 'Is your backup in the old format (one file ending in .backup)?',
    signalWarn:
      'This format exists on Android only. Download result.json and merge it with the open-source signalbackup-tools. Run it with --listrecipients to find the contact id, and put it in place of <RECIPIENT_ID> in the command. This file holds text only, without photos or video.',
    downloadJson: 'Download result.json',
    copyCmd: 'Copy CLI command',
    copied: 'Copied!',
    signalLink: 'See full Signal comparison & migration guide',
    parseError: 'Could not read this file as a valid WhatsApp export.',
    noMessagesError: 'No WhatsApp messages matched inside this file. Make sure it is an exported chat .txt or .zip.',
    vaultReady: (saved: number, skipped: number) =>
      `Encrypted HTML vault generated and downloaded locally with ${saved} attachments.${skipped > 0 ? ` ${skipped} were left out because they were too large, missing or damaged, so keep the original WhatsApp file.` : ''}`,
    vaultError: 'Could not build the vault in this browser. For a large file, try a computer.',
    jsonReady: 'result.json generated and downloaded locally.',
  },
} as const;

export function WhatsAppVaultTool({ locale }: { locale: Locale }) {
  const t = copy[locale];
  const [chat, setChat] = useState<WhatsAppChat | null>(null);
  const [selfName, setSelfName] = useState('');
  const [senderFilter, setSenderFilter] = useState('');
  const [search, setSearch] = useState('');
  const [mediaOnly, setMediaOnly] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [copiedCmd, setCopiedCmd] = useState(false);

  const [archive, setArchive] = useState<ZipArchive | null>(null);
  const [store, setStore] = useState<MediaStore | null>(null);
  const [reading, setReading] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const latestLoad = useRef(0);
  const [chatKey, setChatKey] = useState(0);

  useEffect(() => () => store?.dispose(), [store]);

  const showChat = (next: WhatsAppChat | null, zip: ZipArchive | null) => {
    setChat(next);
    setChatKey(latestLoad.current);
    setSelfName(next ? guessSelf(next) : '');
    setSenderFilter('');
    setSearch('');
    setMediaOnly(false);
    setArchive(zip);
    setStore(zip ? new MediaStore(zip) : null);
    if (!next) setError(t.noMessagesError);
  };

  const handleFile = async (file: File) => {
    const load = ++latestLoad.current;
    setError('');
    setStatus('');
    setReading(true);

    try {
      let parsed: WhatsAppChat | null;
      let zip: ZipArchive | null = null;

      if (file.name.toLowerCase().endsWith('.zip')) {
        zip = await readZipArchive(file);
        const files = zip.entries.filter(entry => !entry.isDirectory);
        const texts = files.filter(entry => entry.name.toLowerCase().endsWith('.txt'));
        // A shared .txt attachment can sit beside the transcript, so take the file that reads as a chat
        const candidates = texts.sort((a, b) => b.uncompressedSize - a.uncompressedSize);
        const named = candidates.filter(entry => /_chat\.txt$|whatsapp|واتساب/i.test(entry.name));
        parsed = null;
        for (const entry of new Set([...named, ...candidates])) {
          const title = /_chat\.txt$/i.test(entry.name) ? file.name : entry.name.split('/').pop();
          const attempt = parseWhatsAppChat(await zip.extractText(entry), title, files.map(f => f.name));
          if (attempt.messages.length === 0) continue;
          parsed = await identifyNamelessMedia(attempt, zip);
          break;
        }
      } else {
        parsed = parseWhatsAppChat(await file.text(), file.name);
      }

      if (load !== latestLoad.current) return;
      showChat(parsed && parsed.messages.length > 0 ? parsed : null, zip);
    } catch {
      if (load === latestLoad.current) setError(t.parseError);
    } finally {
      if (load === latestLoad.current) setReading(false);
    }
  };

  const handleTrySample = () => {
    latestLoad.current += 1;
    setReading(false);
    setError('');
    setStatus('');
    const sample = sampleWhatsAppChat(locale);
    showChat(parseWhatsAppChat(sample.text, sample.filename), null);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const filteredMessages = useMemo(() => {
    if (!chat) return [];
    const q = search.trim().toLowerCase();
    return chat.messages.filter(m => {
      if (senderFilter && m.sender !== senderFilter) return false;
      if (mediaOnly && !m.attachmentName) return false;
      if (!q) return true;
      return (
        m.text.toLowerCase().includes(q) ||
        (m.sender ?? '').toLowerCase().includes(q) ||
        (m.attachmentName ?? '').toLowerCase().includes(q)
      );
    });
  }, [chat, search, senderFilter, mediaOnly]);

  const media = useMemo(() => {
    const names = chat?.attachmentNames ?? [];
    return {
      present: archive ? names.filter(name => archive.findEntry(name)).length : names.length,
      omitted: chat?.messages.filter(m => m.mediaOmitted).length ?? 0,
    };
  }, [chat, archive]);

  const cliCommand = useMemo(
    () => buildSignalBackupCliCommand('signal.backup', 'result.json', chat?.title),
    [chat?.title],
  );

  const handleExportVault = async () => {
    if (!chat || passphrase.length < 4) return;
    setBusy(true);
    setError('');
    setStatus('');

    try {
      const sealer = await createVaultSealer(passphrase);
      const assets: Record<string, VaultAttachmentAsset> = {};
      const blocks: Blob[] = [];
      const mimeOf = new Map(chat.messages.map(m => [m.attachmentName, m.attachmentMime]));
      const names = archive ? chat.attachmentNames : [];
      let mediaBytes = 0;

      for (const [index, name] of names.entries()) {
        setProgress({ done: index, total: names.length });
        const entry = archive?.findEntry(name);
        if (!entry || mediaBytes + entry.uncompressedSize > MAX_VAULT_MEDIA_BYTES) continue;
        try {
          const bytes = await archive!.extractBytes(entry);
          const sealed = await sealer.sealAsset(bytes, mimeOf.get(name) ?? UNKNOWN_MIME);
          blocks.push(new Blob([sealed.html])); // lets the browser move it out of script memory
          assets[name] = sealed.asset;
          mediaBytes += bytes.byteLength;
        } catch {
          // Counted as skipped in the final message
        }
      }

      const envelope = await sealer.sealPayload({
        version: 2,
        locale,
        exportedAt: new Date().toISOString(),
        selfName: selfName || null,
        chat,
        assets,
      });

      const safeSlug = chat.title.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '') || 'chat-vault';
      triggerDownload(
        new Blob([renderVaultHtmlStart(envelope, locale, chat.title), ...blocks, VAULT_HTML_END], {
          type: 'text/html;charset=utf-8',
        }),
        `${safeSlug}-vault.html`,
      );
      const saved = Object.keys(assets).length;
      setStatus(t.vaultReady(saved, names.length - saved));
    } catch {
      setError(t.vaultError);
    } finally {
      setBusy(false);
      setProgress({ done: 0, total: 0 });
    }
  };

  const handleExportSignalJson = () => {
    if (!chat) return;
    setError('');
    setStatus('');
    const payload = buildSignalImportJson(chat, { selfName: selfName || undefined });
    const json = JSON.stringify(payload, null, 2);
    triggerDownload(new Blob([json], { type: 'application/json;charset=utf-8' }), 'result.json');
    setStatus(t.jsonReady);
  };

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(cliCommand);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <h2>{t.title}</h2>
          <p>{t.subtitle}</p>
        </div>
      </div>

      <div
        className={styles.dropzone}
        data-active={dragActive}
        onDragOver={e => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
      >
        <div className={styles.dropzoneInfo}>
          <strong>{t.dropTitle}</strong>
          <span>{t.dropHint}</span>
          <span>{t.howExport}</span>
        </div>
        <div className={styles.dropzoneActions}>
          <label className={styles.fileInputLabel}>
            {t.pickFile}
            <input
              type="file"
              accept=".txt,.zip,text/plain,application/zip"
              className={styles.hiddenInput}
              onChange={e => {
                const file = e.target.files?.[0];
                e.target.value = ''; // picking the same file again should reload it
                if (file) void handleFile(file);
              }}
            />
          </label>
          <button type="button" className={styles.secondaryBtn} onClick={handleTrySample}>
            {t.trySample}
          </button>
        </div>
      </div>

      {reading && <div className={styles.statusBox} role="status">{t.reading}</div>}
      {error && <div className={styles.errorBox} role="alert">{error}</div>}
      {status && <div className={styles.statusBox} role="status">{status}</div>}

      {chat && (
        <>
          <div className={styles.statsRow}>
            <div className={styles.statTile}>
              <small>{t.statsMessages}</small>
              <strong>{chat.messages.length}</strong>
            </div>
            <div className={styles.statTile}>
              <small>{t.statsPeople}</small>
              <strong>{chat.participants.length}</strong>
            </div>
            <div className={styles.statTile}>
              <small>{t.statsMedia}</small>
              <strong>{media.present}</strong>
            </div>
            <div className={styles.statTile}>
              <small>{t.statsFormat}</small>
              <strong dir="ltr">{chat.format.toUpperCase()}</strong>
            </div>
          </div>

          {media.omitted > 0 && (
            <div className={styles.noticeBox} role="note">
              {media.present === 0 ? t.noMediaNote : t.omittedNote(media.omitted)}
            </div>
          )}
          {media.present > 0 && chat.messages.length >= WHATSAPP_MEDIA_EXPORT_CAP * 0.99 && (
            <div className={styles.noticeBox} role="note">{t.capNote}</div>
          )}

          <div className={styles.controlsRow}>
            <div className={styles.field}>
              <label htmlFor="wa-self-select">{t.whoAmI}</label>
              <select
                id="wa-self-select"
                className={styles.select}
                value={selfName}
                onChange={e => setSelfName(e.target.value)}
              >
                {chat.participants.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label htmlFor="wa-sender-filter">{t.filterSender}</label>
              <select
                id="wa-sender-filter"
                className={styles.select}
                value={senderFilter}
                onChange={e => setSenderFilter(e.target.value)}
              >
                <option value="">{t.allSenders}</option>
                {chat.participants.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label htmlFor="wa-search-input">{t.searchLabel}</label>
              <input
                id="wa-search-input"
                type="search"
                className={styles.input}
                placeholder={t.searchPlaceholder}
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={mediaOnly}
                onChange={e => setMediaOnly(e.target.checked)}
              />
              {t.mediaOnly}
            </label>
          </div>

          <p style={{ margin: 0, fontSize: 12, color: 'var(--body)' }}>
            {t.showingCount(filteredMessages.length, chat.messages.length)}
          </p>

          <ChatFeed
            key={`${chatKey}|${senderFilter}|${mediaOnly}|${search}`}
            messages={filteredMessages}
            selfName={selfName}
            store={store}
            locale={locale}
          />

          <div className={styles.exportGrid}>
            <div className={styles.exportCard}>
              <span className={`${styles.exportTag} ${styles.exportTagOrange}`}>{t.vaultTag}</span>
              <h3>{t.vaultTitle}</h3>
              <p>{t.vaultDesc}</p>
              <div className={styles.field}>
                <label htmlFor="vault-passphrase">{t.passphraseLabel}</label>
                <input
                  id="vault-passphrase"
                  type="password"
                  className={styles.input}
                  placeholder={t.passphrasePlaceholder}
                  value={passphrase}
                  onChange={e => setPassphrase(e.target.value)}
                />
              </div>
              <button
                type="button"
                className={styles.primaryBtn}
                disabled={busy || passphrase.length < 4}
                onClick={() => void handleExportVault()}
              >
                {busy ? t.encrypting(progress.done, progress.total) : t.downloadVault}
              </button>
            </div>

            <div className={styles.exportCard}>
              <span className={styles.exportTag}>{t.signalTag}</span>
              <h3>{t.signalTitle}</h3>
              <p>{t.signalDesc}</p>
              <a href="#signal-guide" className={`${styles.primaryBtn} ${styles.navyBtn}`}>{t.signalGuideLink}</a>
              <details className={styles.oldFormat}>
                <summary>{t.oldFormatTitle}</summary>
                <p>{t.signalWarn}</p>
                <pre className={styles.codeBlock} tabIndex={0}>{cliCommand}</pre>
                <div className={styles.dropzoneActions}>
                  <button type="button" className={styles.secondaryBtn} onClick={handleExportSignalJson}>
                    {t.downloadJson}
                  </button>
                  <button type="button" className={styles.secondaryBtn} onClick={() => void handleCopyCommand()}>
                    {copiedCmd ? t.copied : t.copyCmd}
                  </button>
                </div>
              </details>
              <Link
                href={`/${locale}/apps/signal/`}
                prefetch={false}
                style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 500, textDecoration: 'underline', textUnderlineOffset: 4 }}
              >
                {t.signalLink}
              </Link>
            </div>
          </div>
        </>
      )}

      <SignalTransferGuide locale={locale} />
    </div>
  );
}
