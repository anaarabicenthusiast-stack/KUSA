import {
  ArrowUpLeft,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  GraduationCap,
  Info,
  Lock,
  Send,
} from 'lucide-react';
import type {PageContent, PageId} from '../types/portal.ts';

interface PortalPageViewProps {
  page: PageContent;
  isStudentVerified: boolean;
  protectedNavTitles: Record<'lessons' | 'exercises' | 'grades' | 'certificates', string>;
  onNavigatePage: (pageId: PageId) => void;
}

const SECTION_ICONS: Record<PageId, typeof BookOpen> = {
  about: Info,
  lessons: BookOpen,
  exercises: ClipboardCheck,
  grades: FileSpreadsheet,
  certificates: Award,
};

export function PortalPageView({
  page,
  isStudentVerified,
  protectedNavTitles,
  onNavigatePage,
}: PortalPageViewProps) {
  const Icon = SECTION_ICONS[page.id];
  const paragraphs = page.body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const primaryLink = page.links[0] || null;
  const firqahLinks = page.id === 'lessons' ? page.firqahLinks || [] : [];

  return (
    <div className="space-y-8">
      {/* Main Institutional Content Card */}
      <section className="overflow-hidden rounded-2xl border border-[#D6E4EE] bg-white shadow-xs">
        <div className="border-b border-[#E2ECF3] bg-gradient-to-l from-[#E8F2F8] via-[#F4F8FB] to-white px-6 py-8 sm:px-10 sm:py-10">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0B6E8C]">
                <Icon className="h-4 w-4" />
                <span>{page.navTitle} · الدفعة ١٤٤٨ هجرية</span>
              </div>

              <h1 className="font-serif text-3xl font-bold leading-snug text-[#0F293A] sm:text-4xl">
                {page.heading}
              </h1>

              {page.subtitle && (
                <p className="text-base font-medium leading-relaxed text-[#47657A] sm:text-lg">
                  {page.subtitle}
                </p>
              )}
            </div>

            {page.id === 'about' && (
              <div className="flex shrink-0 items-center gap-3">
                <div className="h-16 w-16 overflow-hidden rounded-full border border-[#BFE0EE] bg-white p-1 shadow-xs sm:h-20 sm:w-20">
                  <img
                    src="/assets/aistudio/image_14356619.png"
                    alt="شعار جامعة صفوة للتعليم العالي"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="h-16 w-16 overflow-hidden rounded-xl border border-[#BFE0EE] bg-white p-1 shadow-xs sm:h-20 sm:w-20">
                  <img
                    src="/assets/aistudio/photo_5866406954308144240_c_c0a983bd.jpg"
                    alt="شعار كلية العلوم الشرعية والعربية"
                    className="h-full w-full object-contain"
                  />
                </div>
              </div>
            )}
          </div>

          {primaryLink && (
            <div className="mt-6">
              <a
                href={primaryLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 rounded-xl bg-[#0B6E8C] px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#085A75]"
              >
                {page.id === 'about' ? (
                  <Send className="h-4 w-4" />
                ) : (
                  <FolderOpen className="h-4 w-4" />
                )}
                <span>
                  {page.id === 'about'
                    ? `الانضمام إلى ${primaryLink.title} (تيليجرام)`
                    : `الانتقال إلى ${primaryLink.title} (Google Drive)`}
                </span>
                <ExternalLink className="h-4 w-4 opacity-90" />
              </a>
            </div>
          )}
        </div>

        {/* Editable Body Text */}
        <div className="px-6 py-7 sm:px-10 sm:py-9">
          {paragraphs.length > 0 ? (
            <div className="max-w-3xl space-y-4 text-base leading-loose text-[#1E3A4C] sm:text-[17px]">
              {paragraphs.map((paragraph, index) => (
                <p key={index} className="whitespace-pre-line">
                  {paragraph}
                </p>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#648296]">لم يتم إضافة نص تعريفي لهذا القسم بعد.</p>
          )}
        </div>
      </section>

      {/* 4 Firqah Choices on Lessons Page (فرقة ١ to فرقة ٤) */}
      {page.id === 'lessons' && (
        <section className="rounded-2xl border border-[#D6E4EE] bg-white p-6 shadow-xs sm:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2ECF3] pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B6E8C]/10 text-[#0B6E8C]">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-serif text-xl font-bold text-[#0F293A]">
                  الفرق الدراسية — اختر الفرقة للانتقال إلى الدروس
                </h2>
                <p className="text-xs text-[#47657A]">
                  اضغط على الفرقة المطلوبة للانتقال مباشرة إلى مجلد الدروس الخاص بها على Google Drive
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {firqahLinks.map((firqah, index) => {
              const hasUrl = Boolean(firqah.url && firqah.url.trim().length > 0);
              if (hasUrl) {
                return (
                  <a
                    key={firqah.id}
                    href={firqah.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col justify-between rounded-xl border border-[#C7DCEB] bg-[#F4F8FB] p-5 transition-all hover:border-[#0B6E8C] hover:bg-[#EAF3F9] hover:shadow-sm"
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0B6E8C] font-mono text-sm font-bold text-white">
                          {index + 1}
                        </span>
                        <ArrowUpLeft className="h-5 w-5 text-[#0B6E8C] transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
                      </div>
                      <h3 className="font-serif text-xl font-bold text-[#0F293A] group-hover:text-[#0B6E8C]">
                        {firqah.label}
                      </h3>
                      {firqah.description && (
                        <p className="mt-1.5 text-xs leading-relaxed text-[#47657A]">
                          {firqah.description}
                        </p>
                      )}
                    </div>
                    <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B6E8C]">
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>فتح دروس {firqah.label}</span>
                    </div>
                  </a>
                );
              }

              return (
                <div
                  key={firqah.id}
                  className="flex flex-col justify-between rounded-xl border border-dashed border-[#C7DCEB] bg-[#F8FBFE] p-5 opacity-80"
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#D6E4EE] font-mono text-sm font-bold text-[#334E60]">
                        {index + 1}
                      </span>
                      <Lock className="h-4 w-4 text-[#648296]" />
                    </div>
                    <h3 className="font-serif text-xl font-bold text-[#334E60]">{firqah.label}</h3>
                    {firqah.description && (
                      <p className="mt-1.5 text-xs leading-relaxed text-[#648296]">
                        {firqah.description}
                      </p>
                    )}
                  </div>
                  <p className="mt-4 text-xs font-medium text-[#648296]">
                    لم يُضف رابط Google Drive لهذه الفرقة بعد
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Links Directory (Telegram channels on نبذة عن الجامعة, Google Drive on other pages) */}
      {(page.id !== 'lessons' || page.links.length > 0) && (
        <section className="rounded-2xl border border-[#D6E4EE] bg-white p-6 shadow-xs sm:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2ECF3] pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B6E8C]/10 text-[#0B6E8C]">
                {page.id === 'about' ? (
                  <Send className="h-5 w-5" />
                ) : (
                  <FolderOpen className="h-5 w-5" />
                )}
              </div>
              <div>
                <h2 className="font-serif text-xl font-bold text-[#0F293A]">
                  {page.id === 'about'
                    ? 'قناة التليجرام الرسمية'
                    : page.id === 'lessons'
                      ? 'روابط إضافية لقسم الدروس'
                      : `روابط Google Drive لقسم ${page.navTitle}`}
                </h2>
                <p className="text-xs text-[#47657A]">
                  {page.id === 'about'
                    ? 'اضغط على الرابط للانتقال مباشرة إلى قناة التليجرام الخاصة بالجامعة والدفعة'
                    : 'اضغط على أي رابط للانتقال المباشر إلى الملفات والمجلدات المعتمدة'}
                </p>
              </div>
            </div>
            <span className="text-xs font-medium text-[#47657A]">
              عدد الروابط المتاحة: {page.links.length}
            </span>
          </div>

          {page.links.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {page.links.map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col justify-between rounded-xl border border-[#D6E4EE] bg-[#F4F8FB] p-5 transition-all hover:border-[#0B6E8C] hover:bg-white hover:shadow-sm"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-semibold text-[#0F293A] transition-colors group-hover:text-[#0B6E8C]">
                        {link.title}
                      </h3>
                      <ArrowUpLeft className="h-5 w-5 shrink-0 text-[#0B6E8C] transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>
                    {link.description && (
                      <p className="text-sm leading-relaxed text-[#47657A]">{link.description}</p>
                    )}
                  </div>
                  <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-[#0B6E8C]">
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>
                      {page.id === 'about' ? 'فتح قناة التليجرام' : 'فتح الرابط في Google Drive'}
                    </span>
                  </div>
                </a>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#C7DCEB] bg-[#F4F8FB] px-5 py-8 text-center">
              <p className="text-sm font-medium text-[#47657A]">
                {page.id === 'about'
                  ? 'لم تقم الإدارة بإضافة رابط قناة التليجرام حتى الآن.'
                  : 'لم تقم الإدارة بإضافة روابط Google Drive لهذا القسم حتى الآن.'}
              </p>
            </div>
          )}
        </section>
      )}

      {/* Quick Gate Cards on About Page pointing to the Protected Pages */}
      {page.id === 'about' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-xl font-bold text-[#0F293A]">
              الأقسام الدراسية للدفعة ١٤٤٨ هـ
            </h2>
            <span className="text-xs font-medium text-[#47657A]">
              {isStudentVerified
                ? 'تم التحقق من الرقم الجامعي — جميع الأقسام مفتوحة'
                : 'تتطلب هذه الأقسام إدخال الرقم الجامعي'}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                {
                  id: 'lessons',
                  icon: BookOpen,
                  desc: 'اختيار الفرقة الدراسية (فرقة ١ إلى ٤) والمحاضرات عبر Google Drive.',
                },
                {
                  id: 'exercises',
                  icon: ClipboardCheck,
                  desc: 'التدريبات الأسبوعية والتمارين التطبيقية والاختبارات المنهجية.',
                },
                {
                  id: 'grades',
                  icon: FileSpreadsheet,
                  desc: 'كشوفات الدرجات ونتائج المقررات المعتمدة عبر Google Drive.',
                },
                {
                  id: 'certificates',
                  icon: Award,
                  desc: 'الشهادات المعتمدة والوثائق لطلبة الدفعة.',
                },
              ] as const
            ).map((card) => {
              const CardIcon = card.icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onNavigatePage(card.id)}
                  className="group flex flex-col justify-between rounded-2xl border border-[#D6E4EE] bg-white p-6 text-right shadow-xs transition-all hover:border-[#0B6E8C] hover:bg-[#F8FBFE] hover:shadow-sm"
                >
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B6E8C]/10 text-[#0B6E8C]">
                        <CardIcon className="h-5 w-5" />
                      </div>
                      {isStudentVerified ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B6E8C]">
                          <CheckCircle2 className="h-4 w-4" />
                          <span>متاح</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#648296]">
                          <Lock className="h-3.5 w-3.5" />
                          <span>يتطلب الرقم الجامعي</span>
                        </span>
                      )}
                    </div>
                    <h3 className="font-serif text-xl font-bold text-[#0F293A] group-hover:text-[#0B6E8C]">
                      {protectedNavTitles[card.id]}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#47657A]">{card.desc}</p>
                  </div>

                  <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B6E8C]">
                    <span>{isStudentVerified ? 'فتح القسم' : 'التحقق والدخول'}</span>
                    <ArrowUpLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
