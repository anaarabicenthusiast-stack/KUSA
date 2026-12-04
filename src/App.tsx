import {Loader2} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {AdminDashboardModal} from './components/AdminDashboardModal.tsx';
import {Header} from './components/Header.tsx';
import {PortalPageView} from './components/PortalPageView.tsx';
import {StudentLoginCard} from './components/StudentLoginCard.tsx';
import type {
  PageContent,
  PageId,
  PortalContent,
  ProtectedPortalPayload,
  PublicPortalPayload,
} from './types/portal.ts';

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('about');
  const [publicData, setPublicData] = useState<PublicPortalPayload | null>(null);
  const [protectedData, setProtectedData] = useState<ProtectedPortalPayload | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Tokens held strictly in React JS memory (never localStorage or sessionStorage)
  const [studentToken, setStudentToken] = useState<string | null>(null);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);

  const loadPublicPortal = useCallback(async () => {
    try {
      const res = await fetch('/api/portal/public');
      if (!res.ok) throw new Error('تعذر تحميل بيانات البوابة.');
      const payload = (await res.json()) as PublicPortalPayload;
      setPublicData(payload);
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'تعذر الاتصال بالخادم لتحميل بيانات البوابة.',
      );
    } finally {
      setLoadingInitial(false);
    }
  }, []);

  const loadProtectedPortal = useCallback(async (token: string) => {
    const res = await fetch('/api/portal/protected', {
      headers: {Authorization: `Bearer ${token}`},
    });
    if (res.status === 401) {
      setStudentToken(null);
      setStudentId(null);
      setProtectedData(null);
      throw new Error('انتهت صلاحية الجلسة. يُرجى إعادة إدخال الرقم الجامعي.');
    }
    if (!res.ok) {
      throw new Error('تعذر تحميل محتوى الأقسام المحمية.');
    }
    const payload = (await res.json()) as ProtectedPortalPayload;
    setProtectedData(payload);
  }, []);

  useEffect(() => {
    void loadPublicPortal();
  }, [loadPublicPortal]);

  const handleVerifyStudent = async (enteredId: string) => {
    const res = await fetch('/api/student/verify', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({studentId: enteredId}),
    });
    const data = (await res.json()) as {token?: string; studentId?: string; error?: string};
    if (!res.ok || !data.token || !data.studentId) {
      throw new Error(
        data.error ||
          'عذراً، الرقم الجامعي غير مسجل في كشوفات الدفعة ١٤٤٨ هجرية، ولا يُسمح بفتح هذا القسم.',
      );
    }

    setStudentToken(data.token);
    setStudentId(data.studentId);
    await loadProtectedPortal(data.token);
  };

  const handleStudentLogout = () => {
    setStudentToken(null);
    setStudentId(null);
    setProtectedData(null);
  };

  const handlePortalUpdatedByAdmin = (updated: PortalContent) => {
    setPublicData((prev) => ({
      about: updated.pages.about,
      protectedNavTitles: {
        lessons: updated.pages.lessons.navTitle,
        exercises: updated.pages.exercises.navTitle,
        grades: updated.pages.grades.navTitle,
        certificates: updated.pages.certificates.navTitle,
      },
      totalVerifiedStudents: prev?.totalVerifiedStudents ?? 0,
    }));

    if (studentToken || adminToken) {
      setProtectedData({
        pages: {
          lessons: updated.pages.lessons,
          exercises: updated.pages.exercises,
          grades: updated.pages.grades,
          certificates: updated.pages.certificates,
        },
      });
    }
  };

  const navTitles: Record<PageId, string> = {
    about: publicData?.about.navTitle ?? 'نبذة عن الجامعة',
    lessons: publicData?.protectedNavTitles.lessons ?? 'الدروس',
    exercises: publicData?.protectedNavTitles.exercises ?? 'التدريبات',
    grades: publicData?.protectedNavTitles.grades ?? 'كشف الدرجات',
    certificates: publicData?.protectedNavTitles.certificates ?? 'الشهادات',
  };

  let activeContent: PageContent | null = null;
  if (activePage === 'about') {
    activeContent = publicData?.about ?? null;
  } else if (studentToken && protectedData) {
    activeContent = protectedData.pages[activePage];
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F8FB] text-[#0F293A]">
      <Header
        activePage={activePage}
        onSelectPage={setActivePage}
        navTitles={navTitles}
        studentId={studentId}
        onStudentLogout={handleStudentLogout}
        onOpenAdmin={() => setAdminModalOpen(true)}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {loadingInitial ? (
          <div className="flex flex-col items-center justify-center py-24 text-[#47657A]">
            <Loader2 className="mb-3 h-8 w-8 animate-spin text-[#0B6E8C]" />
            <p className="text-sm font-medium">جارٍ تحميل البوابة الخاصة للطلبة...</p>
          </div>
        ) : loadError || !publicData ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-white p-8 text-center shadow-xs">
            <p className="text-base font-semibold text-red-800">
              {loadError || 'حدث خطأ أثناء تحميل البوابة.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setLoadingInitial(true);
                void loadPublicPortal();
              }}
              className="mt-4 rounded-xl bg-[#0B6E8C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#085A75]"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : activePage !== 'about' && !studentToken ? (
          <StudentLoginCard
            sectionTitle={navTitles[activePage]}
            onVerify={handleVerifyStudent}
          />
        ) : activeContent ? (
          <PortalPageView
            page={activeContent}
            isStudentVerified={Boolean(studentToken)}
            protectedNavTitles={publicData.protectedNavTitles}
            onNavigatePage={setActivePage}
          />
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-[#47657A]">
            <Loader2 className="mb-3 h-7 w-7 animate-spin text-[#0B6E8C]" />
            <p className="text-sm font-medium">جارٍ فتح القسم...</p>
          </div>
        )}
      </main>

      <footer className="border-t border-[#D6E4EE] bg-white/90">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-center text-xs text-[#47657A] sm:flex-row sm:px-6 lg:px-8">
          <p>
            بوابة كلية العلوم الشرعية والعربية بجامعة صفوة للتعليم العالي · الدفعة ١٤٤٨ هجرية
          </p>
          <p>البوابة الخاصة لطلبة كلية العلوم الشرعية والعربية</p>
        </div>
      </footer>

      <AdminDashboardModal
        isOpen={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        adminToken={adminToken}
        onAdminAuthenticated={(token) => setAdminToken(token)}
        onAdminLogout={() => setAdminToken(null)}
        onPortalUpdated={handlePortalUpdatedByAdmin}
      />
    </div>
  );
}
