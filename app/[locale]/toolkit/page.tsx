import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ToolkitPage } from '@/components/toolkit/ToolkitPage';
import { isLocale } from '@/lib/fed3/config';

export function generateStaticParams() {
  return [{ locale: 'ar' }, { locale: 'en' }];
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return locale === 'ar'
    ? {
        title: 'أدوات الانتقال — أدوات Fed3 المحلية لنقل بياناتك وحمايتها',
        description:
          'احفظ محادثات واتساب بخزنة مشفّرة تعمل بدون إنترنت أو حوّلها لصيغة Signal، واحذف بيانات الموقع (EXIF/GPS) من صورك داخل متصفحك — صفر رفع لأي خادم.',
      }
    : {
        title: 'Transition Tools — Fed3 Local-First Migration & Privacy Tools',
        description:
          'Seal WhatsApp exports into an offline encrypted HTML vault or Signal JSON and strip EXIF/GPS metadata from photos directly in your browser with zero server uploads.',
      };
}

export default async function LocalizedToolkitRoute({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <ToolkitPage locale={locale} />;
}
