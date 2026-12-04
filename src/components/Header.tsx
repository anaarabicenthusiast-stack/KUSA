import {CheckCircle2, Lock, Menu, ShieldCheck, X, LogOut} from 'lucide-react';
import {useState} from 'react';
import type {PageId} from '../types/portal.ts';

interface HeaderProps {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
  navTitles: Record<PageId, string>;
  studentId: string | null;
  onStudentLogout: () => void;
  onOpenAdmin: () => void;
}

const ORDERED_PAGES: PageId[] = ['about', 'lessons', 'exercises', 'grades', 'certificates'];

export function Header({
  activePage,
  onSelectPage,
  navTitles,
  studentId,
  onStudentLogout,
  onOpenAdmin,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (page: PageId) => {
    onSelectPage(page);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#D6E4EE] bg-white/95 shadow-2xs backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:gap-8 lg:px-8">
        {/* Right Zone (RTL start): Dual Logos + Institutional Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('about')}
          className="flex shrink-0 items-center gap-3 text-right transition-opacity hover:opacity-90"
        >
          <div className="flex items-center gap-2">
            <div className="h-11 w-11 overflow-hidden rounded-full border border-[#BFE0EE] bg-white p-0.5 shadow-xs sm:h-12 sm:w-12">
              <img
                src="/assets/aistudio/image_14356619.png"
                alt="شعار جامعة صفوة للتعليم العالي"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="h-11 w-11 overflow-hidden rounded-lg border border-[#BFE0EE] bg-white p-0.5 shadow-xs sm:h-12 sm:w-12">
              <img
                src="/assets/aistudio/photo_5866406954308144240_c_c0a983bd.jpg"
                alt="شعار كلية العلوم الشرعية والعربية"
                className="h-full w-full object-contain"
              />
            </div>
          </div>
          <div className="hidden min-w-0 sm:block">
            <p className="font-serif text-base font-bold leading-tight text-[#0F293A] lg:text-lg">
              كلية العلوم الشرعية والعربية
            </p>
            <p className="text-xs font-semibold text-[#0B6E8C]">
              جامعة صفوة للتعليم العالي · الدفعة ١٤٤٨ هـ
            </p>
          </div>
        </button>

        {/* Center Zone: Portal Pages */}
        <nav
          aria-label="التنقل الرئيسي للبوابة"
          className="hidden items-center gap-1.5 md:flex lg:gap-2"
        >
          {ORDERED_PAGES.map((pageId) => {
            const isActive = activePage === pageId;
            const isProtected = pageId !== 'about';
            const isUnlocked = !isProtected || Boolean(studentId);

            return (
              <button
                key={pageId}
                type="button"
                onClick={() => handleNavClick(pageId)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-medium transition-all lg:px-3.5 lg:text-sm ${
                  isActive
                    ? 'bg-[#0B6E8C] text-white shadow-xs'
                    : 'text-[#334E60] hover:bg-[#EAF3F9] hover:text-[#0B6E8C]'
                }`}
              >
                <span>{navTitles[pageId]}</span>
                {isProtected &&
                  (isUnlocked ? (
                    <CheckCircle2
                      className={`h-3.5 w-3.5 ${isActive ? 'text-sky-200' : 'text-[#0B6E8C]'}`}
                    />
                  ) : (
                    <Lock
                      className={`h-3.5 w-3.5 ${isActive ? 'text-white/80' : 'text-[#648296]'}`}
                    />
                  ))}
              </button>
            );
          })}
        </nav>

        {/* Left Zone (RTL end): Student Status & Admin Control */}
        <div className="flex shrink-0 items-center gap-2">
          {studentId && (
            <div className="hidden items-center gap-2 rounded-lg border border-[#C7DCEB] bg-[#F4F8FB] px-2.5 py-1.5 text-xs sm:inline-flex">
              <span className="text-[#47657A]">الطالب:</span>
              <span dir="ltr" className="font-mono font-semibold text-[#0B6E8C]">
                {studentId}
              </span>
              <button
                type="button"
                onClick={onStudentLogout}
                title="تسجيل خروج الطالب"
                className="mr-1 rounded p-0.5 text-[#648296] transition-colors hover:bg-[#E1EEF6] hover:text-red-700"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenAdmin}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C7DCEB] bg-white px-3 py-2 text-xs font-semibold text-[#0F293A] transition-colors hover:border-[#0B6E8C] hover:bg-[#F4F8FB] hover:text-[#0B6E8C] sm:text-sm"
          >
            <ShieldCheck className="h-4 w-4 text-[#0B6E8C]" />
            <span>لوحة الإدارة</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            className="inline-flex items-center justify-center rounded-lg border border-[#C7DCEB] bg-white p-2 text-[#0F293A] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-[#D6E4EE] bg-[#F4F8FB] px-4 py-3 md:hidden">
          <div className="mb-3 sm:hidden">
            <p className="font-serif text-base font-bold text-[#0F293A]">
              كلية العلوم الشرعية والعربية
            </p>
            <p className="text-xs font-medium text-[#0B6E8C]">
              جامعة صفوة للتعليم العالي · الدفعة ١٤٤٨ هـ
            </p>
          </div>
          <nav className="grid grid-cols-2 gap-2">
            {ORDERED_PAGES.map((pageId) => {
              const isActive = activePage === pageId;
              const isProtected = pageId !== 'about';
              const isUnlocked = !isProtected || Boolean(studentId);
              return (
                <button
                  key={pageId}
                  type="button"
                  onClick={() => handleNavClick(pageId)}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm font-medium ${
                    isActive
                      ? 'border-[#0B6E8C] bg-[#0B6E8C] text-white'
                      : 'border-[#D6E4EE] bg-white text-[#0F293A]'
                  }`}
                >
                  <span>{navTitles[pageId]}</span>
                  {isProtected &&
                    (isUnlocked ? (
                      <CheckCircle2
                        className={`h-4 w-4 ${isActive ? 'text-sky-200' : 'text-[#0B6E8C]'}`}
                      />
                    ) : (
                      <Lock
                        className={`h-4 w-4 ${isActive ? 'text-white/80' : 'text-[#648296]'}`}
                      />
                    ))}
                </button>
              );
            })}
          </nav>
          {studentId && (
            <div className="mt-3 flex items-center justify-between rounded-lg border border-[#D6E4EE] bg-white px-3 py-2 text-xs">
              <span>
                الرقم الجامعي المسجل:{' '}
                <strong dir="ltr" className="font-mono text-[#0B6E8C]">
                  {studentId}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  onStudentLogout();
                  setMobileMenuOpen(false);
                }}
                className="font-semibold text-red-700"
              >
                تسجيل الخروج
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
