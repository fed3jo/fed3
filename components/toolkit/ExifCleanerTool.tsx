'use client';

import Link from 'next/link';
import { useEffect, useState, type DragEvent } from 'react';
import { fed3, type Locale } from '@/lib/fed3/config';
import {
  cleanImageFile,
  inspectImageMetadata,
  readFilenameClue,
  type CleanMethod,
  type ExifInspection,
  type MetadataDetailKey,
} from '@/lib/toolkit/exif-cleaner';
import styles from './toolkit.module.css';

function buildSampleJpegWithExif(): File {
  // Minimal valid JPEG with APP1 EXIF containing Make, Model, Software, DateTimeOriginal, and Amman GPS (31.9539 N, 35.9106 E)
  const buf = new ArrayBuffer(512);
  const bytes = new Uint8Array(buf);
  const view = new DataView(buf);

  const ascii = (off: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) bytes[off + i] = text.charCodeAt(i);
  };

  let p = 0;
  // SOI
  bytes[p++] = 0xff;
  bytes[p++] = 0xd8;

  // APP1 marker + placeholder length
  bytes[p++] = 0xff;
  bytes[p++] = 0xe1;
  const app1LenPos = p;
  p += 2;
  ascii(p, 'Exif');
  bytes[p + 4] = 0;
  bytes[p + 5] = 0;
  p += 6;

  const tiff = p;
  ascii(tiff, 'MM'); // Big-endian TIFF
  view.setUint16(tiff + 2, 42, false);
  view.setUint32(tiff + 4, 8, false); // IFD0 at tiff + 8

  const ifd0 = tiff + 8;
  view.setUint16(ifd0, 4, false); // Make, Model, DateTime, GPS IFD pointer
  let entry = ifd0 + 2;
  let dataCursor = ifd0 + 2 + 4 * 12 + 4;

  const writeAsciiTag = (tag: number, value: string) => {
    const full = `${value}\0`;
    view.setUint16(entry, tag, false);
    view.setUint16(entry + 2, 2, false); // ASCII
    view.setUint32(entry + 4, full.length, false);
    if (full.length <= 4) {
      ascii(entry + 8, value);
    } else {
      view.setUint32(entry + 8, dataCursor - tiff, false);
      ascii(dataCursor, value);
      bytes[dataCursor + value.length] = 0;
      dataCursor += full.length + (full.length % 2);
    }
    entry += 12;
  };

  writeAsciiTag(0x010f, 'Fed3SamplePhone');
  writeAsciiTag(0x0110, 'Camera Pro 15');
  writeAsciiTag(0x0132, '2026:12:10 14:30:00');

  // GPS IFD pointer
  const gpsIfdPos = dataCursor;
  view.setUint16(entry, 0x8825, false);
  view.setUint16(entry + 2, 4, false);
  view.setUint32(entry + 4, 1, false);
  view.setUint32(entry + 8, gpsIfdPos - tiff, false);
  entry += 12;
  view.setUint32(entry, 0, false); // next IFD = 0

  // GPS IFD (4 entries: LatRef, Lat, LonRef, Lon)
  view.setUint16(gpsIfdPos, 4, false);
  let gpsEntry = gpsIfdPos + 2;
  let gpsData = gpsIfdPos + 2 + 4 * 12 + 4;

  const writeGpsRef = (tag: number, ref: string) => {
    view.setUint16(gpsEntry, tag, false);
    view.setUint16(gpsEntry + 2, 2, false);
    view.setUint32(gpsEntry + 4, 2, false);
    ascii(gpsEntry + 8, ref);
    bytes[gpsEntry + 9] = 0;
    gpsEntry += 12;
  };

  const writeGpsDms = (tag: number, deg: number, min: number, secNum: number, secDen: number) => {
    view.setUint16(gpsEntry, tag, false);
    view.setUint16(gpsEntry + 2, 5, false); // RATIONAL
    view.setUint32(gpsEntry + 4, 3, false);
    view.setUint32(gpsEntry + 8, gpsData - tiff, false);
    view.setUint32(gpsData, deg, false);
    view.setUint32(gpsData + 4, 1, false);
    view.setUint32(gpsData + 8, min, false);
    view.setUint32(gpsData + 12, 1, false);
    view.setUint32(gpsData + 16, secNum, false);
    view.setUint32(gpsData + 20, secDen, false);
    gpsData += 24;
    gpsEntry += 12;
  };

  writeGpsRef(0x0001, 'N');
  writeGpsDms(0x0002, 31, 57, 1404, 100);
  writeGpsRef(0x0003, 'E');
  writeGpsDms(0x0004, 35, 54, 3816, 100);
  view.setUint32(gpsEntry, 0, false);

  const app1End = gpsData;
  view.setUint16(app1LenPos, app1End - app1LenPos, false);

  // Minimal SOF0 + SOS + EOI so JPEG segment structure is valid
  let tail = app1End;
  // SOS marker
  bytes[tail++] = 0xff;
  bytes[tail++] = 0xda;
  bytes[tail++] = 0x00;
  bytes[tail++] = 0x08;
  bytes[tail++] = 0x01;
  bytes[tail++] = 0x01;
  bytes[tail++] = 0x00;
  bytes[tail++] = 0x00;
  bytes[tail++] = 0x3f;
  bytes[tail++] = 0x00;
  // EOI
  bytes[tail++] = 0xff;
  bytes[tail++] = 0xd9;

  return new File([bytes.subarray(0, tail)], 'amman-sample-with-gps.jpg', { type: 'image/jpeg' });
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const copy = {
  ar: {
    details: {
      software: 'البرنامج / إصدار النظام',
      lens: 'العدسة',
      exposure: 'سرعة الغالق',
      aperture: 'فتحة العدسة',
      iso: 'حساسية الضوء ISO',
      focalLength: 'البعد البؤري',
      altitude: 'الارتفاع عن سطح البحر',
      gpsTime: 'وقت القمر الصناعي',
      timeZone: 'فرق التوقيت',
      serial: 'الرقم التسلسلي',
      owner: 'اسم المالك / المصوّر',
      copyright: 'حقوق النشر',
      description: 'الوصف',
      comment: 'تعليق مخفي',
    } satisfies Record<MetadataDetailKey, string>,
    moreTitle: 'كل ما وجدناه داخل الصورة',
    openMap: 'اعرض المكان على الخريطة',
    mapNote: 'يفتح موقع OpenStreetMap ويرسل له الإحداثيات فقط، وليس الصورة.',
    whyTitle: 'ليش ما طلع موقع أو تاريخ؟',
    whyWhatsapp:
      'هذه نسخة وصلت عبر واتساب. واتساب يعيد ضغط الصورة ويحذف منها الموقع والتاريخ ونوع الجهاز قبل ما توصل، فهي فعلًا فاضية. جرّب الصورة الأصلية من الكاميرا، أو اطلب إرسالها كـ«مستند» بدل صورة.',
    whyRedacted:
      'الصورة فيها خانة موقع، لكن الإحداثيات مُسحت قبل ما توصل للمتصفح. هذا ما يعمله أندرويد عند اختيار صورة من «الصور». اخترها من تطبيق «الملفات» أو انقلها للكمبيوتر وافحصها هناك.',
    whyGeneric:
      'تطبيقات المراسلة والتواصل ولقطات الشاشة تكون عادةً بدون هذه البيانات. وعلى أندرويد قد يخفي النظام الموقع عند الاختيار من «الصور»، فجرّب تطبيق «الملفات» أو الكمبيوتر مع الصورة الأصلية من الكاميرا.',
    nameClue: (date: string) =>
      `اسم الملف نفسه يكشف تاريخًا: \u2066${date}\u2069. غالبًا هو وقت الحفظ أو الإرسال، والنسخة النظيفة تنزل باسم جديد بدونه.`,
    title: 'فاحص ومنظّف بيانات الصور (EXIF / GPS)',
    subtitle:
      'كثير من الصور تحمل داخلها نوع جهازك ووقت التصوير وإحداثيات مكانك بدقة. افحص الصورة محليًا واحذف كل البيانات المخفية بضغطة واحدة قبل مشاركتها.',
    dropTitle: 'ارمي صورة هنا أو اخترها من جهازك',
    dropHint: 'يدعم JPEG و HEIC (آيفون) و PNG و WebP و AVIF، والحذف يتم بدون إعادة ضغط. استخدم الصورة الأصلية من الكاميرا، لأن صور واتساب تصل ممسوحة البيانات.',
    pickImage: 'اختر صورة للفحص',
    trySample: 'جرّب بصورة تجريبية فيها GPS',
    noneFound: 'لم نعثر على بيانات EXIF أو GPS ظاهرة، لكن يمكنك تنزيل نسخة منظّفة للتأكد.',
    gpsAlert: (lat: number, lon: number) =>
      `تنبيه خصوصية: هذه الصورة تحتوي إحداثيات GPS (${lat}, ${lon}) تكشف موقع التقاطها بدقة.`,
    fieldDevice: 'نوع الجهاز / الكاميرا',
    fieldDate: 'تاريخ ووقت التصوير',
    fieldGps: 'إحداثيات الموقع (GPS)',
    fieldSegments: 'مقاطع البيانات المخفية',
    fieldSize: 'حجم الملف الأصلي',
    fieldFormat: 'الصيغة',
    notPresent: 'غير موجود',
    cleanBtn: 'احذف البيانات المخفية وحمّل الصورة النظيفة',
    cleaning: 'جاري التنظيف محليًا...',
    cleanedProof: (method: CleanMethod, remainingSegments: number) =>
      `تم التنظيف والتحميل (${method === 'lossless' ? 'حذف ثنائي مباشر بدون فقدان جودة' : 'إعادة ترميز آمنة عبر Canvas'}). مقاطع EXIF/GPS المتبقية في النسخة النظيفة: ${remainingSegments}.`,
    compareLink: 'تعرّف على تطبيقات بديلة تحترم خصوصية صورك',
    errorMsg: 'تعذّرت قراءة هذه الصورة داخل المتصفح.',
  },
  en: {
    details: {
      software: 'Software / OS build',
      lens: 'Lens',
      exposure: 'Shutter speed',
      aperture: 'Aperture',
      iso: 'ISO',
      focalLength: 'Focal length',
      altitude: 'Altitude',
      gpsTime: 'Satellite time',
      timeZone: 'UTC offset',
      serial: 'Serial number',
      owner: 'Owner / artist',
      copyright: 'Copyright',
      description: 'Description',
      comment: 'Hidden comment',
    } satisfies Record<MetadataDetailKey, string>,
    moreTitle: 'Everything else found inside the photo',
    openMap: 'Show the place on a map',
    mapNote: 'Opens OpenStreetMap and sends it the coordinates only, never the photo.',
    whyTitle: 'Why is there no location or date?',
    whyWhatsapp:
      'This copy came through WhatsApp, which recompresses photos and removes the location, date and device before delivery, so it really is empty. Try the original from the camera, or ask for it to be sent as a document.',
    whyRedacted:
      'This photo has a location field, but the coordinates were blanked before the browser received it. Android does this when you pick from Photos. Pick it from the Files app instead, or check it on a computer.',
    whyGeneric:
      'Photos from messaging and social apps, and screenshots, usually carry none of this. Android may also hide the location when you pick from Photos, so try the Files app or a computer with the original camera photo.',
    nameClue: (date: string) =>
      `The file name itself reveals a date: ${date}. It is usually when the file was saved or sent, and the clean copy downloads under a new name without it.`,
    title: 'Photo EXIF & GPS Metadata Cleaner',
    subtitle:
      'Photos often embed your phone model, timestamp, and exact GPS coordinates. Inspect what is hidden inside and strip it cleanly inside your browser before sharing.',
    dropTitle: 'Drop an image here or select from your device',
    dropHint: 'Supports JPEG, HEIC (iPhone), PNG, WebP and AVIF, cleaned without recompressing. Use the original camera photo, because WhatsApp copies arrive already wiped.',
    pickImage: 'Choose an image',
    trySample: 'Try sample photo with GPS',
    noneFound: 'No EXIF or GPS metadata detected in this file, yet you can still export a clean copy.',
    gpsAlert: (lat: number, lon: number) =>
      `Privacy alert: this photo embeds exact GPS coordinates (${lat}, ${lon}).`,
    fieldDevice: 'Device / Camera',
    fieldDate: 'Capture Timestamp',
    fieldGps: 'GPS Coordinates',
    fieldSegments: 'Detected Metadata Segments',
    fieldSize: 'Original Size',
    fieldFormat: 'Format',
    notPresent: 'Not present',
    cleanBtn: 'Strip Metadata & Download Clean Image',
    cleaning: 'Stripping metadata locally...',
    cleanedProof: (method: CleanMethod, remainingSegments: number) =>
      `Cleaned and downloaded (${method === 'lossless' ? 'lossless metadata removal' : 'Canvas re-encode'}). Remaining EXIF/XMP/IPTC segments: ${remainingSegments}.`,
    compareLink: 'Explore privacy-respecting media alternatives',
    errorMsg: 'Could not read or process this image file in the browser.',
  },
} as const;

export function ExifCleanerTool({ locale }: { locale: Locale }) {
  const t = copy[locale];
  const [file, setFile] = useState<File | null>(null);
  const [inspection, setInspection] = useState<ExifInspection | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewBroken, setPreviewBroken] = useState(false);
  const [cleanProof, setCleanProof] = useState<string>('');
  const [dragActive, setDragActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const inspectFile = async (target: File) => {
    setError('');
    setCleanProof('');
    setPreviewBroken(false);

    try {
      const buf = await target.arrayBuffer();
      const result = inspectImageMetadata(buf);
      setFile(target);
      setInspection(result);
      setPreviewUrl(URL.createObjectURL(target));
    } catch {
      setError(t.errorMsg);
    }
  };

  const handleCleanAndDownload = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    setCleanProof('');
    try {
      const { blob, filename, method } = await cleanImageFile(file);
      const verifyBuf = await blob.arrayBuffer();
      const verifyInspection = inspectImageMetadata(verifyBuf);
      triggerDownload(blob, filename);
      setCleanProof(t.cleanedProof(method, verifyInspection.metadataSegments.length));
    } catch {
      setError(t.errorMsg);
    } finally {
      setBusy(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) void inspectFile(dropped);
  };

  const clue = file ? readFilenameClue(file.name) : null;
  const hasPlace = inspection?.hasGps && inspection.latitude !== null && inspection.longitude !== null;
  // EXIF writes 2025:11:01 18:08:36; XMP writes 2025-11-01T18:08:36+03:00
  const takenAt = inspection?.dateTimeOriginal?.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3').replace('T', ' ');
  const why = !inspection || hasPlace
    ? null
    : inspection.gpsRedacted
      ? t.whyRedacted
      : clue?.app === 'whatsapp'
        ? t.whyWhatsapp
        : t.whyGeneric;

  const deviceLabel =
    inspection && (inspection.make || inspection.model)
      ? [inspection.make, inspection.model].filter(Boolean).join(' · ')
      : t.notPresent;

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
        </div>
        <div className={styles.dropzoneActions}>
          <label className={styles.fileInputLabel}>
            {t.pickImage}
            {/* No accept filter: an image-only one makes Android open its photo picker, which blanks the location */}
            <input
              type="file"
              className={styles.hiddenInput}
              onChange={e => {
                const picked = e.target.files?.[0];
                e.target.value = '';
                if (picked) void inspectFile(picked);
              }}
            />
          </label>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => void inspectFile(buildSampleJpegWithExif())}
          >
            {t.trySample}
          </button>
        </div>
      </div>

      {error && <div className={styles.errorBox} role="alert">{error}</div>}

      {inspection && (
        <>
          {hasPlace ? (
            <div className={styles.exifWarning} role="status">
              {t.gpsAlert(inspection.latitude!, inspection.longitude!)}
            </div>
          ) : !inspection.hasExif && inspection.metadataSegments.length === 0 ? (
            <div className={styles.statusBox}>{t.noneFound}</div>
          ) : null}

          {why && (
            <div className={styles.noticeBox} role="note">
              <strong>{t.whyTitle}</strong>
              <p>{why}</p>
              {clue?.date && <p>{t.nameClue(clue.date)}</p>}
            </div>
          )}

          {previewUrl && !previewBroken && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={styles.exifPreview} src={previewUrl} alt={file?.name ?? ''} onError={() => setPreviewBroken(true)} />
          )}

          <div className={styles.exifGrid}>
            <div className={styles.statTile}>
              <small>{t.fieldDevice}</small>
              <strong>{deviceLabel}</strong>
            </div>
            <div className={styles.statTile}>
              <small>{t.fieldDate}</small>
              <strong dir="ltr">{takenAt ?? t.notPresent}</strong>
            </div>
            <div className={styles.statTile}>
              <small>{t.fieldGps}</small>
              <strong dir="ltr">
                {hasPlace
                  ? `${inspection.latitude}, ${inspection.longitude}`
                  : t.notPresent}
              </strong>
              {hasPlace && (
                <a
                  className={styles.mapLink}
                  href={`https://www.openstreetmap.org/?mlat=${inspection.latitude}&mlon=${inspection.longitude}#map=17/${inspection.latitude}/${inspection.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={t.mapNote}
                >
                  {t.openMap}
                </a>
              )}
            </div>
            <div className={styles.statTile}>
              <small>{t.fieldSegments}</small>
              <strong dir="ltr">
                {inspection.metadataSegments.length > 0 ? inspection.metadataSegments.join(', ') : '0'}
              </strong>
            </div>
            <div className={styles.statTile}>
              <small>{t.fieldFormat}</small>
              <strong dir="ltr">{inspection.format.toUpperCase()}</strong>
            </div>
            <div className={styles.statTile}>
              <small>{t.fieldSize}</small>
              <strong dir="ltr">{(inspection.originalBytes / 1024).toFixed(1)} KB</strong>
            </div>
          </div>

          {hasPlace && <p className={styles.mediaNote}>{t.mapNote}</p>}

          {inspection.details.length > 0 && (
            <section aria-label={t.moreTitle}>
              <h3 className={styles.detailTitle}>{t.moreTitle}</h3>
              <dl className={styles.detailList}>
                {inspection.details.map(item => (
                  <div key={item.key}>
                    <dt>{t.details[item.key]}</dt>
                    <dd dir="auto">{item.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <div className={styles.dropzoneActions}>
            <button
              type="button"
              className={styles.primaryBtn}
              disabled={busy}
              onClick={() => void handleCleanAndDownload()}
            >
              {busy ? t.cleaning : t.cleanBtn}
            </button>
            <Link
              href={fed3.routes[locale].alternatives}
              prefetch={false}
              className={styles.secondaryBtn}
              style={{ textDecoration: 'none' }}
            >
              {t.compareLink}
            </Link>
          </div>

          {cleanProof && <div className={styles.cleanProof} role="status">{cleanProof}</div>}
        </>
      )}
    </div>
  );
}
