import {
  AlertCircle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  GraduationCap,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {type FormEvent, useEffect, useState} from 'react';
import {GOOGLE_APPS_SCRIPT_CODE} from '../lib/appsScriptTemplate.ts';
import type {DriveLink, FirqahId, FirqahLink, PageId, PortalContent} from '../types/portal.ts';

interface AdminDashboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  adminToken: string | null;
  onAdminAuthenticated: (token: string) => void;
  onAdminLogout: () => void;
  onPortalUpdated: (updated: PortalContent) => void;
}

const ORDERED_PAGES: PageId[] = ['about', 'lessons', 'exercises', 'grades', 'certificates'];

interface PendingConfirmation {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidAppsScriptUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'script.google.com' &&
      (parsed.pathname.startsWith('/macros/s/') || parsed.pathname.includes('/macros/'))
    );
  } catch {
    return false;
  }
}

export function AdminDashboardModal({
  isOpen,
  onClose,
  adminToken,
  onAdminAuthenticated,
  onAdminLogout,
  onPortalUpdated,
}: AdminDashboardModalProps) {
  const [passcode, setPasscode] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [draft, setDraft] = useState<PortalContent | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [selectedPageId, setSelectedPageId] = useState<PageId>('about');

  const [scriptUrlInput, setScriptUrlInput] = useState('');
  const [scriptSecretInput, setScriptSecretInput] = useState('');
  const [clearSecretFlag, setClearSecretFlag] = useState(false);
  const [showScriptGuide, setShowScriptGuide] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const [newLinkTitle, setNewLinkTitle] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkDesc, setNewLinkDesc] = useState('');

  const [busyAction, setBusyAction] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(null);
  const [confirmation, setConfirmation] = useState<PendingConfirmation | null>(null);

  useEffect(() => {
    if (!isOpen || !adminToken) return;
    let active = true;
    setLoadingData(true);
    setFeedback(null);

    fetch('/api/admin/portal', {
      headers: {Authorization: `Bearer ${adminToken}`},
    })
      .then(async (res) => {
        if (res.status === 401) {
          onAdminLogout();
          throw new Error('انتهت صلاحية جلسة الإدارة. يُرجى تسجيل الدخول مجدداً.');
        }
        if (!res.ok) {
          throw new Error('تعذر تحميل بيانات البوابة من الخادم.');
        }
        return (await res.json()) as PortalContent;
      })
      .then((data) => {
        if (!active) return;
        setDraft(data);
        setScriptUrlInput(data.appsScriptUrl || '');
        setScriptSecretInput('');
        setClearSecretFlag(false);
      })
      .catch((err) => {
        if (!active) return;
        setFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'تعذر تحميل بيانات البوابة.',
        });
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, adminToken, onAdminLogout]);

  if (!isOpen) return null;

  const handleAdminLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) {
      setLoginError('يُرجى إدخال كلمة مرور الإدارة.');
      return;
    }

    setLoginLoading(true);
    setLoginError(null);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({passcode: passcode.trim()}),
      });
      const data = (await res.json()) as {token?: string; error?: string};
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'كلمة المرور غير صحيحة.');
      }
      setPasscode('');
      onAdminAuthenticated(data.token);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول إلى لوحة الإدارة.');
    } finally {
      setLoginLoading(false);
    }
  };

  const persistPortalToServer = async (contentToSave: PortalContent): Promise<PortalContent> => {
    if (!adminToken) throw new Error('انتهت جلسة الإدارة.');
    const trimmedScriptUrl = scriptUrlInput.trim();
    const res = await fetch('/api/admin/portal', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        ...contentToSave,
        appsScriptUrl: trimmedScriptUrl,
        ...(scriptSecretInput.trim() ? {appsScriptSecret: scriptSecretInput.trim()} : {}),
        ...(clearSecretFlag ? {clearSecret: true} : {}),
      }),
    });
    const payload = (await res.json()) as PortalContent & {error?: string};
    if (res.status === 401) {
      onAdminLogout();
      throw new Error('انتهت صلاحية جلسة الإدارة. يُرجى تسجيل الدخول مجدداً.');
    }
    if (!res.ok) {
      throw new Error(payload.error || 'تعذر حفظ البيانات في الخادم.');
    }
    setDraft(payload);
    setScriptUrlInput(payload.appsScriptUrl || '');
    setScriptSecretInput('');
    setClearSecretFlag(false);
    onPortalUpdated(payload);
    return payload;
  };

  const handleCopyScriptCode = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      setFeedback({
        type: 'error',
        text: 'تعذر النسخ التلقائي. يمكنك تحديد الكود من الصندوق ونسخه يدوياً.',
      });
    }
  };

  const handlePullFromAppsScriptConfirmed = async () => {
    if (!adminToken) return;
    const trimmedUrl = scriptUrlInput.trim();
    if (!trimmedUrl || !isValidAppsScriptUrl(trimmedUrl)) {
      setFeedback({
        type: 'error',
        text: 'يُرجى إدخال رابط Google Apps Script صحيح يبدأ بـ https://script.google.com/macros/',
      });
      return;
    }

    setBusyAction(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/apps-script/pull', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          appsScriptUrl: trimmedUrl,
          ...(scriptSecretInput.trim() ? {appsScriptSecret: scriptSecretInput.trim()} : {}),
          ...(clearSecretFlag ? {clearSecret: true} : {}),
        }),
      });
      const payload = (await res.json()) as PortalContent & {error?: string};
      if (res.status === 401) {
        onAdminLogout();
        throw new Error('انتهت صلاحية جلسة الإدارة. يُرجى تسجيل الدخول مجدداً.');
      }
      if (!res.ok) {
        throw new Error(payload.error || 'تعذر جلب البيانات من Google Apps Script.');
      }
      setDraft(payload);
      setScriptUrlInput(payload.appsScriptUrl || '');
      setScriptSecretInput('');
      setClearSecretFlag(false);
      onPortalUpdated(payload);
      setFeedback({
        type: 'success',
        text: payload.spreadsheetTitle
          ? `تم الاتصال وجلب البيانات من جدول «${payload.spreadsheetTitle}» بنجاح.`
          : 'تم الاتصال بـ Google Apps Script وجلب البيانات بنجاح.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر جلب البيانات من Google Apps Script.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveAndSyncConfirmed = async (contentOverride?: PortalContent) => {
    const targetDraft = contentOverride || draft;
    if (!targetDraft) return;
    const trimmedUrl = scriptUrlInput.trim();

    setBusyAction(true);
    setFeedback(null);
    try {
      const saved = await persistPortalToServer({
        ...targetDraft,
        appsScriptUrl: trimmedUrl,
      });
      setFeedback({
        type: 'success',
        text: saved.appsScriptUrl
          ? 'تم حفظ جميع النصوص والروابط في جدول بيانات Google Sheet عبر Apps Script وتحديث البوابة بنجاح.'
          : 'تم حفظ التعديلات ونشرها في البوابة بنجاح.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'حدث خطأ أثناء حفظ البيانات.',
      });
    } finally {
      setBusyAction(false);
    }
  };

  const updateSelectedPageField = (
    field: 'heading' | 'subtitle' | 'body',
    value: string,
  ) => {
    if (!draft) return;
    setDraft({
      ...draft,
      pages: {
        ...draft.pages,
        [selectedPageId]: {
          ...draft.pages[selectedPageId],
          [field]: value,
        },
      },
    });
  };

  const updateFirqahField = (
    firqahId: FirqahId,
    field: keyof Omit<FirqahLink, 'id'>,
    value: string,
  ) => {
    if (!draft) return;
    const currentFirqahs = draft.pages.lessons.firqahLinks || [];
    setDraft({
      ...draft,
      pages: {
        ...draft.pages,
        lessons: {
          ...draft.pages.lessons,
          firqahLinks: currentFirqahs.map((f) =>
            f.id === firqahId ? {...f, [field]: value} : f,
          ),
        },
      },
    });
  };

  const requestClearFirqahUrl = (firqah: FirqahLink) => {
    if (!draft || !firqah.url) return;
    const hasScript = Boolean(scriptUrlInput.trim());

    setConfirmation({
      title: `تأكيد إزالة رابط ${firqah.label}`,
      description: hasScript
        ? `هل أنت متأكد من إزالة رابط Google Drive الخاص بـ «${firqah.label}»؟ سيتم تحديث جدول بيانات Google Sheet مباشرة.`
        : `هل أنت متأكد من إزالة رابط Google Drive الخاص بـ «${firqah.label}»؟`,
      confirmLabel: hasScript ? 'تأكيد الإزالة وتحديث Google Sheet' : 'تأكيد الإزالة',
      destructive: true,
      onConfirm: async () => {
        const currentFirqahs = draft.pages.lessons.firqahLinks || [];
        const nextDraft: PortalContent = {
          ...draft,
          pages: {
            ...draft.pages,
            lessons: {
              ...draft.pages.lessons,
              firqahLinks: currentFirqahs.map((f) =>
                f.id === firqah.id ? {...f, url: ''} : f,
              ),
            },
          },
        };
        setDraft(nextDraft);
        await handleSaveAndSyncConfirmed(nextDraft);
      },
    });
  };

  const updateLinkField = (
    linkId: string,
    field: keyof Omit<DriveLink, 'id'>,
    value: string,
  ) => {
    if (!draft) return;
    const currentLinks = draft.pages[selectedPageId].links;
    setDraft({
      ...draft,
      pages: {
        ...draft.pages,
        [selectedPageId]: {
          ...draft.pages[selectedPageId],
          links: currentLinks.map((lnk) =>
            lnk.id === linkId ? {...lnk, [field]: value} : lnk,
          ),
        },
      },
    });
  };

  const handleAddLink = () => {
    if (!draft) return;
    const url = newLinkUrl.trim();
    const defaultTitle =
      selectedPageId === 'about' ? 'قناة التليجرام' : 'رابط Google Drive';
    const title = newLinkTitle.trim() || defaultTitle;
    if (!url || !isValidHttpUrl(url)) {
      setFeedback({
        type: 'error',
        text:
          selectedPageId === 'about'
            ? 'يُرجى إدخال رابط قناة تيليجرام صحيح يبدأ بـ https://'
            : 'يُرجى إدخال رابط Google Drive صحيح يبدأ بـ https://',
      });
      return;
    }

    const newLink: DriveLink = {
      id: crypto.randomUUID(),
      title,
      url,
      description: newLinkDesc.trim(),
    };

    const nextDraft: PortalContent = {
      ...draft,
      pages: {
        ...draft.pages,
        [selectedPageId]: {
          ...draft.pages[selectedPageId],
          links: [...draft.pages[selectedPageId].links, newLink],
        },
      },
    };

    setDraft(nextDraft);
    setNewLinkTitle('');
    setNewLinkUrl('');
    setNewLinkDesc('');
    setFeedback({
      type: 'success',
      text: 'تمت إضافة الرابط إلى القائمة. اضغط على زر الحفظ لتثبيته في جدول البيانات والبوابة.',
    });
  };

  const requestDeleteLink = (link: DriveLink) => {
    if (!draft) return;
    const hasScript = Boolean(scriptUrlInput.trim());

    setConfirmation({
      title: 'تأكيد حذف الرابط',
      description: hasScript
        ? `هل أنت متأكد من حذف الرابط «${link.title}»؟ سيتم إزالته من البوابة وتحديث جدول بيانات Google Sheet مباشرة.`
        : `هل أنت متأكد من حذف الرابط «${link.title}» من هذا القسم؟`,
      confirmLabel: hasScript ? 'تأكيد الحذف وتحديث Google Sheet' : 'تأكيد الحذف',
      destructive: true,
      onConfirm: async () => {
        const nextDraft: PortalContent = {
          ...draft,
          pages: {
            ...draft.pages,
            [selectedPageId]: {
              ...draft.pages[selectedPageId],
              links: draft.pages[selectedPageId].links.filter((l) => l.id !== link.id),
            },
          },
        };
        setDraft(nextDraft);
        await handleSaveAndSyncConfirmed(nextDraft);
      },
    });
  };

  const requestSaveChanges = () => {
    if (!draft) return;
    const trimmedUrl = scriptUrlInput.trim();
    if (trimmedUrl && !isValidAppsScriptUrl(trimmedUrl)) {
      setFeedback({
        type: 'error',
        text: 'رابط Google Apps Script غير صالح. يجب أن يبدأ بـ https://script.google.com/macros/',
      });
      return;
    }

    for (const pageId of ORDERED_PAGES) {
      for (const link of draft.pages[pageId].links) {
        if (!isValidHttpUrl(link.url)) {
          setFeedback({
            type: 'error',
            text: `يوجد رابط غير صالح في قسم «${draft.pages[pageId].navTitle}». يجب أن يبدأ الرابط بـ https://`,
          });
          return;
        }
      }
      if (pageId === 'lessons' && draft.pages.lessons.firqahLinks) {
        for (const firqah of draft.pages.lessons.firqahLinks) {
          if (firqah.url.trim() !== '' && !isValidHttpUrl(firqah.url)) {
            setFeedback({
              type: 'error',
              text: `رابط «${firqah.label}» في قسم الدروس غير صالح. يجب أن يبدأ الرابط بـ https://`,
            });
            return;
          }
        }
      }
    }

    if (trimmedUrl) {
      const totalGeneralLinks = ORDERED_PAGES.reduce(
        (sum, pid) => sum + draft.pages[pid].links.length,
        0,
      );
      const totalFirqahLinks = (draft.pages.lessons.firqahLinks || []).filter(
        (f) => f.url.trim().length > 0,
      ).length;
      setConfirmation({
        title: 'تأكيد الحفظ في جدول بيانات Google Sheet',
        description: `سيتم إرسال نصوص الصفحات الخمس و${totalGeneralLinks + totalFirqahLinks} رابطاً إلى Google Apps Script لتحديث جدول البيانات وحفظها في البوابة. هل ترغب في المتابعة؟`,
        confirmLabel: 'تأكيد الحفظ والمزامنة',
        onConfirm: () => handleSaveAndSyncConfirmed(),
      });
    } else {
      void handleSaveAndSyncConfirmed();
    }
  };

  const currentPage = draft ? draft.pages[selectedPageId] : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F293A]/55 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="لوحة تحكم الإدارة"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#C7DCEB] bg-[#F4F8FB] shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#D6E4EE] bg-white px-5 py-4 sm:px-7">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B6E8C]/10 text-[#0B6E8C]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-serif text-xl font-bold text-[#0F293A]">لوحة تحكم الإدارة</h2>
              <p className="text-xs text-[#47657A]">
                تحرير نصوص الصفحات وإدارة روابط Google Drive والفرق الدراسية وحفظها في Google Sheet
                عبر Apps Script
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {adminToken && (
              <button
                type="button"
                onClick={onAdminLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7DCEB] bg-white px-3 py-1.5 text-xs font-semibold text-[#47657A] hover:bg-[#F4F8FB] hover:text-red-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>خروج الإدارة</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق لوحة الإدارة"
              className="rounded-lg border border-[#D6E4EE] bg-white p-2 text-[#47657A] hover:bg-[#EAF3F9] hover:text-[#0F293A]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7">
          {!adminToken ? (
            <div className="mx-auto max-w-md py-8">
              <div className="rounded-2xl border border-[#D6E4EE] bg-white p-6 shadow-xs sm:p-8">
                <div className="mb-6 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#0B6E8C]/10 text-[#0B6E8C]">
                    <KeyRound className="h-6 w-6" />
                  </div>
                  <h3 className="font-serif text-2xl font-bold text-[#0F293A]">
                    دخول مسؤول البوابة
                  </h3>
                  <p className="mt-1.5 text-sm text-[#47657A]">
                    أدخل كلمة مرور الإدارة لفتح أدوات تعديل الصفحات والروابط
                  </p>
                </div>

                <form onSubmit={handleAdminLogin} className="space-y-4">
                  <div>
                    <label
                      htmlFor="admin-passcode-input"
                      className="mb-1.5 block text-sm font-semibold text-[#1B3A4E]"
                    >
                      كلمة مرور الإدارة
                    </label>
                    <input
                      id="admin-passcode-input"
                      type="password"
                      dir="ltr"
                      value={passcode}
                      onChange={(e) => {
                        setPasscode(e.target.value);
                        if (loginError) setLoginError(null);
                      }}
                      placeholder="••••••••••••••••"
                      className="w-full rounded-xl border border-[#C7DCEB] bg-[#F4F8FB] px-4 py-3 text-center font-mono text-base text-[#0F293A] focus:border-[#0B6E8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B6E8C]/20"
                    />
                  </div>

                  {loginError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                      <span>{loginError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loginLoading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B6E8C] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#085A75] disabled:opacity-60"
                  >
                    {loginLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>جارٍ التحقق...</span>
                      </>
                    ) : (
                      <span>فتح لوحة الإدارة</span>
                    )}
                  </button>
                </form>
              </div>
            </div>
          ) : loadingData || !draft ? (
            <div className="flex flex-col items-center justify-center py-16 text-[#47657A]">
              <Loader2 className="mb-3 h-7 w-7 animate-spin text-[#0B6E8C]" />
              <p className="text-sm font-medium">جارٍ تحميل بيانات البوابة...</p>
            </div>
          ) : (
            <div className="space-y-6">
              {feedback && (
                <div
                  role="status"
                  className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
                    feedback.type === 'success'
                      ? 'border-sky-200 bg-sky-50 text-sky-950'
                      : 'border-red-200 bg-red-50 text-red-800'
                  }`}
                >
                  {feedback.type === 'success' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0B6E8C]" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  )}
                  <p>{feedback.text}</p>
                </div>
              )}

              {/* Google Sheet via Apps Script Integration Panel */}
              <section className="rounded-2xl border border-[#D6E4EE] bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2ECF3] pb-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF3F9] text-[#0B6E8C]">
                      <FileSpreadsheet className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-serif text-lg font-bold text-[#0F293A]">
                        قاعدة بيانات Google Sheet عبر Apps Script
                      </h3>
                      <p className="text-xs leading-relaxed text-[#47657A]">
                        تُحفظ جميع التعديلات والإضافات وحذف الروابط تلقائياً في جدول بيانات Google
                        Sheet المرتبط عبر Google Apps Script.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowScriptGuide((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#C7DCEB] bg-[#F4F8FB] px-3.5 py-2 text-xs font-semibold text-[#0B6E8C] transition-colors hover:bg-[#EAF3F9]"
                  >
                    <Code2 className="h-4 w-4" />
                    <span>{showScriptGuide ? 'إخفاء كود Apps Script' : 'عرض ونسخ كود Apps Script'}</span>
                  </button>
                </div>

                {/* Collapsible Ready-to-Paste Apps Script Guide */}
                {showScriptGuide && (
                  <div className="mt-4 space-y-3 rounded-xl border border-[#BFE0EE] bg-[#F4F8FB] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#0F293A]">
                        خطوات إعداد جدول البيانات عبر Google Apps Script:
                      </p>
                      <button
                        type="button"
                        onClick={handleCopyScriptCode}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B6E8C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#085A75]"
                      >
                        {copiedCode ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>تم نسخ الكود</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>نسخ كود Apps Script</span>
                          </>
                        )}
                      </button>
                    </div>

                    <ol className="list-inside list-decimal space-y-1 text-xs leading-relaxed text-[#334E60]">
                      <li>افتح جدول بيانات Google جديداً ثم اختر: الإضافات ← Apps Script.</li>
                      <li>احذف الكود الافتراضي والصق الكود التالي ثم اضغط حفظ.</li>
                      <li>
                        اختر «نشر» ← «نشر جديد» ← النوع «تطبيق ويب (Web App)» ← التنفيذ بصفتي
                        (Me) ← من لديه حق الوصول: «أي شخص (Anyone)».
                      </li>
                      <li>انسخ رابط تطبيق الويب (Web App URL) والصقه في الحقل أدناه.</li>
                    </ol>

                    <pre
                      dir="ltr"
                      className="max-h-56 overflow-auto rounded-lg border border-[#C7DCEB] bg-[#0F293A] p-3 text-left font-mono text-[11px] leading-relaxed text-sky-100"
                    >
                      {GOOGLE_APPS_SCRIPT_CODE}
                    </pre>
                  </div>
                )}

                <div className="mt-4 space-y-3">
                  <div className="grid gap-3 md:grid-cols-[1.5fr_1fr_auto]">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#334E60]">
                        رابط تطبيق الويب (Google Apps Script URL)
                      </label>
                      <input
                        type="url"
                        dir="ltr"
                        value={scriptUrlInput}
                        onChange={(e) => setScriptUrlInput(e.target.value)}
                        placeholder="https://script.google.com/macros/s/.../exec"
                        className="w-full rounded-xl border border-[#C7DCEB] bg-[#F4F8FB] px-3.5 py-2.5 text-left font-mono text-xs text-[#0F293A] placeholder:text-[#8BA3B5] focus:border-[#0B6E8C] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 flex items-center justify-between text-xs font-semibold text-[#334E60]">
                        <span>رمز الأمان (اختياري)</span>
                        {draft.hasSecret && !clearSecretFlag && (
                          <button
                            type="button"
                            onClick={() => {
                              setClearSecretFlag(true);
                              setScriptSecretInput('');
                            }}
                            className="text-[11px] font-medium text-red-700 hover:underline"
                          >
                            إزالة الرمز المحفوظ
                          </button>
                        )}
                      </label>
                      <input
                        type="password"
                        dir="ltr"
                        value={scriptSecretInput}
                        onChange={(e) => {
                          setScriptSecretInput(e.target.value);
                          if (clearSecretFlag) setClearSecretFlag(false);
                        }}
                        placeholder={
                          draft.hasSecret && !clearSecretFlag
                            ? '•••••••• (محفوظ مسبقاً)'
                            : 'يطابق SCRIPT_SECRET إن وُجد'
                        }
                        className="w-full rounded-xl border border-[#C7DCEB] bg-[#F4F8FB] px-3.5 py-2.5 text-left font-mono text-xs text-[#0F293A] placeholder:text-right placeholder:font-sans focus:border-[#0B6E8C] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div className="flex items-end">
                      <button
                        type="button"
                        disabled={busyAction || !scriptUrlInput.trim()}
                        onClick={() =>
                          setConfirmation({
                            title: 'تأكيد جلب البيانات من Google Sheet',
                            description:
                              'سيتم الاتصال بـ Google Apps Script واستيراد النصوص والروابط الموجودة في جدول البيانات وتحديث البوابة. هل ترغب في المتابعة؟',
                            confirmLabel: 'جلب البيانات الآن',
                            onConfirm: handlePullFromAppsScriptConfirmed,
                          })
                        }
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#C7DCEB] bg-white px-4 py-2.5 text-xs font-semibold text-[#0F293A] transition-colors hover:border-[#0B6E8C] hover:bg-[#EAF3F9] hover:text-[#0B6E8C] disabled:opacity-50"
                      >
                        <Download className="h-4 w-4" />
                        <span>جلب من Google Sheet</span>
                      </button>
                    </div>
                  </div>

                  {draft.appsScriptUrl && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#EAF3F9]/80 px-4 py-2.5 text-xs text-[#1E3A4C]">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-[#0B6E8C]" />
                        <span>
                          الحالة:{' '}
                          <strong className="text-[#0F293A]">
                            مربوط بجدول «{draft.spreadsheetTitle || 'Google Sheet'}»
                          </strong>
                        </span>
                      </div>
                      {draft.spreadsheetUrl && (
                        <a
                          href={draft.spreadsheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#0B6E8C] hover:underline"
                        >
                          <span>فتح جدول البيانات</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </section>

              {/* Page Selector Tabs (Strictly the 4 pages) */}
              <div className="flex flex-wrap items-center gap-2 border-b border-[#D6E4EE] pb-3">
                {ORDERED_PAGES.map((pid) => {
                  const isActive = selectedPageId === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => setSelectedPageId(pid)}
                      className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                        isActive
                          ? 'bg-[#0B6E8C] text-white shadow-xs'
                          : 'border border-[#C7DCEB] bg-white text-[#334E60] hover:border-[#0B6E8C] hover:text-[#0B6E8C]'
                      }`}
                    >
                      {draft.pages[pid].navTitle}
                    </button>
                  );
                })}
              </div>

              {/* Active Page Text & Links Editor */}
              {currentPage && (
                <div className="space-y-6">
                  {/* Dedicated 4 Firqah Links Editor when Editing الدروس */}
                  {selectedPageId === 'lessons' && currentPage.firqahLinks && (
                    <section className="rounded-2xl border border-[#BFE0EE] bg-white p-5 shadow-xs">
                      <div className="mb-4 flex items-center gap-2.5 border-b border-[#E2ECF3] pb-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B6E8C]/10 text-[#0B6E8C]">
                          <GraduationCap className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="font-serif text-lg font-bold text-[#0F293A]">
                            روابط الفرق الدراسية لقسم «الدروس» (فرقة ١ إلى فرقة ٤)
                          </h3>
                          <p className="text-xs text-[#47657A]">
                            ضع رابط Google Drive لكل فرقة ليتوجه الطالب إليه مباشرة عند الضغط على
                            الفرقة
                          </p>
                        </div>
                      </div>

                      <div className="grid gap-4 md:grid-cols-2">
                        {currentPage.firqahLinks.map((firqah, idx) => (
                          <div
                            key={firqah.id}
                            className="space-y-2.5 rounded-xl border border-[#D6E4EE] bg-[#F4F8FB] p-4"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#0B6E8C] font-mono text-xs font-bold text-white">
                                  {idx + 1}
                                </span>
                                <input
                                  type="text"
                                  value={firqah.label}
                                  onChange={(e) =>
                                    updateFirqahField(firqah.id, 'label', e.target.value)
                                  }
                                  className="w-36 rounded-lg border border-[#C7DCEB] bg-white px-2.5 py-1 text-sm font-bold text-[#0F293A] focus:border-[#0B6E8C] focus:outline-none"
                                />
                              </div>

                              {firqah.url && (
                                <button
                                  type="button"
                                  onClick={() => requestClearFirqahUrl(firqah)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>إزالة الرابط</span>
                                </button>
                              )}
                            </div>

                            <input
                              type="url"
                              dir="ltr"
                              value={firqah.url}
                              onChange={(e) => updateFirqahField(firqah.id, 'url', e.target.value)}
                              placeholder="https://drive.google.com/drive/folders/..."
                              className="w-full rounded-lg border border-[#C7DCEB] bg-white px-3 py-2 text-left font-mono text-xs text-[#0B6E8C] placeholder:text-[#8BA3B5] focus:border-[#0B6E8C] focus:outline-none"
                            />

                            <input
                              type="text"
                              value={firqah.description}
                              onChange={(e) =>
                                updateFirqahField(firqah.id, 'description', e.target.value)
                              }
                              placeholder="وصف مختصر للفرقة (اختياري)"
                              className="w-full rounded-lg border border-[#C7DCEB] bg-white px-3 py-1.5 text-xs text-[#334E60] focus:border-[#0B6E8C] focus:outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  <div className="grid gap-6 lg:grid-cols-2">
                    {/* Text Content Editor */}
                    <section className="space-y-4 rounded-2xl border border-[#D6E4EE] bg-white p-5 shadow-xs">
                      <h3 className="font-serif text-lg font-bold text-[#0F293A]">
                        تعديل نصوص صفحة «{currentPage.navTitle}»
                      </h3>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#334E60]">
                          العنوان الرئيسي
                        </label>
                        <input
                          type="text"
                          value={currentPage.heading}
                          onChange={(e) => updateSelectedPageField('heading', e.target.value)}
                          className="w-full rounded-xl border border-[#C7DCEB] bg-[#F4F8FB] px-3.5 py-2.5 text-sm text-[#0F293A] focus:border-[#0B6E8C] focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#334E60]">
                          العنوان الفرعي
                        </label>
                        <input
                          type="text"
                          value={currentPage.subtitle}
                          onChange={(e) => updateSelectedPageField('subtitle', e.target.value)}
                          className="w-full rounded-xl border border-[#C7DCEB] bg-[#F4F8FB] px-3.5 py-2.5 text-sm text-[#0F293A] focus:border-[#0B6E8C] focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-[#334E60]">
                          النص التعريفي والمحتوى
                        </label>
                        <textarea
                          rows={7}
                          value={currentPage.body}
                          onChange={(e) => updateSelectedPageField('body', e.target.value)}
                          className="w-full rounded-xl border border-[#C7DCEB] bg-[#F4F8FB] px-3.5 py-2.5 text-sm leading-relaxed text-[#0F293A] focus:border-[#0B6E8C] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </section>

                    {/* Google Drive Links Manager */}
                    <section className="space-y-4 rounded-2xl border border-[#D6E4EE] bg-white p-5 shadow-xs">
                      <div className="flex items-center justify-between">
                        <h3 className="font-serif text-lg font-bold text-[#0F293A]">
                          {selectedPageId === 'about'
                            ? 'روابط قناة التليجرام لصفحة «نبذة عن الجامعة»'
                            : selectedPageId === 'lessons'
                              ? 'روابط Google Drive الإضافية لقسم «الدروس»'
                              : `روابط Google Drive لقسم «${currentPage.navTitle}»`}
                        </h3>
                        <span className="text-xs font-medium text-[#47657A]">
                          {currentPage.links.length} رابط
                        </span>
                      </div>

                      {/* Existing Links */}
                      <div className="max-h-72 space-y-3 overflow-y-auto pl-1">
                        {currentPage.links.length === 0 ? (
                          <p className="rounded-xl border border-dashed border-[#C7DCEB] bg-[#F4F8FB] p-4 text-center text-xs text-[#648296]">
                            {selectedPageId === 'about'
                              ? 'لا توجد روابط قنوات تيليجرام مضافة حالياً. يمكنك إضافة رابط قناة التليجرام أدناه.'
                              : 'لا توجد روابط مضافة لهذا القسم حالياً. يمكنك إضافة رابط جديد أدناه.'}
                          </p>
                        ) : (
                          currentPage.links.map((link) => (
                            <div
                              key={link.id}
                              className="space-y-2.5 rounded-xl border border-[#D6E4EE] bg-[#F4F8FB] p-3.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <input
                                  type="text"
                                  value={link.title}
                                  onChange={(e) =>
                                    updateLinkField(link.id, 'title', e.target.value)
                                  }
                                  placeholder="عنوان الرابط"
                                  className="flex-1 rounded-lg border border-[#C7DCEB] bg-white px-3 py-1.5 text-sm font-medium text-[#0F293A] focus:border-[#0B6E8C] focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => requestDeleteLink(link)}
                                  title="حذف الرابط"
                                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>حذف</span>
                                </button>
                              </div>

                              <input
                                type="url"
                                dir="ltr"
                                value={link.url}
                                onChange={(e) => updateLinkField(link.id, 'url', e.target.value)}
                                placeholder={
                                  selectedPageId === 'about'
                                    ? 'https://t.me/...'
                                    : 'https://drive.google.com/...'
                                }
                                className="w-full rounded-lg border border-[#C7DCEB] bg-white px-3 py-1.5 text-left font-mono text-xs text-[#0B6E8C] focus:border-[#0B6E8C] focus:outline-none"
                              />

                              <input
                                type="text"
                                value={link.description}
                                onChange={(e) =>
                                  updateLinkField(link.id, 'description', e.target.value)
                                }
                                placeholder="وصف مختصر (اختياري)"
                                className="w-full rounded-lg border border-[#C7DCEB] bg-white px-3 py-1.5 text-xs text-[#334E60] focus:border-[#0B6E8C] focus:outline-none"
                              />
                            </div>
                          ))
                        )}
                      </div>

                      {/* Add New Link Form */}
                      <div className="space-y-2.5 rounded-xl border border-[#C7DCEB] bg-[#EAF3F9]/60 p-4">
                        <p className="text-xs font-bold text-[#0F293A]">
                          {selectedPageId === 'about'
                            ? 'إضافة رابط قناة تيليجرام جديد'
                            : 'إضافة رابط Google Drive جديد'}
                        </p>
                        <input
                          type="text"
                          value={newLinkTitle}
                          onChange={(e) => setNewLinkTitle(e.target.value)}
                          placeholder={
                            selectedPageId === 'about'
                              ? 'عنوان القناة (مثال: القناة الرسمية للدفعة ١٤٤٨ هـ)'
                              : 'عنوان الرابط (مثال: المجلد العام)'
                          }
                          className="w-full rounded-lg border border-[#C7DCEB] bg-white px-3 py-2 text-xs text-[#0F293A] focus:border-[#0B6E8C] focus:outline-none"
                        />
                        <input
                          type="url"
                          dir="ltr"
                          value={newLinkUrl}
                          onChange={(e) => setNewLinkUrl(e.target.value)}
                          placeholder={
                            selectedPageId === 'about'
                              ? 'https://t.me/your_channel'
                              : 'https://drive.google.com/drive/folders/...'
                          }
                          className="w-full rounded-lg border border-[#C7DCEB] bg-white px-3 py-2 text-left font-mono text-xs text-[#0F293A] placeholder:text-right placeholder:font-sans focus:border-[#0B6E8C] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={newLinkDesc}
                          onChange={(e) => setNewLinkDesc(e.target.value)}
                          placeholder="ملاحظة أو وصف قصير للطلبة (اختياري)"
                          className="w-full rounded-lg border border-[#C7DCEB] bg-white px-3 py-2 text-xs text-[#0F293A] focus:border-[#0B6E8C] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddLink}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B6E8C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#085A75]"
                        >
                          <Plus className="h-4 w-4" />
                          <span>
                            {selectedPageId === 'about'
                              ? 'إضافة رابط القناة إلى الصفحة'
                              : 'إضافة الرابط إلى القسم'}
                          </span>
                        </button>
                      </div>
                    </section>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer Action Bar */}
        {adminToken && draft && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D6E4EE] bg-white px-5 py-3.5 sm:px-7">
            <p className="text-xs text-[#47657A]">
              {scriptUrlInput.trim()
                ? 'الحفظ سيُرسل جميع النصوص والروابط إلى Google Sheet عبر Apps Script ويُنشر في البوابة.'
                : 'أضف رابط Google Apps Script أعلاه لحفظ التعديلات في جدول بيانات Google Sheet.'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#C7DCEB] bg-white px-4 py-2.5 text-xs font-semibold text-[#334E60] hover:bg-[#F4F8FB]"
              >
                إغلاق
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={requestSaveChanges}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0B6E8C] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#085A75] disabled:opacity-60 sm:text-sm"
              >
                {busyAction ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>جارٍ الحفظ...</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    <span>
                      {scriptUrlInput.trim()
                        ? 'حفظ ومزامنة مع Google Sheet والبوابة'
                        : 'حفظ ونشر في البوابة'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Mandatory Confirmation Dialog for Mutating/Destructive Google Sheet Operations */}
        {confirmation && (
          <div
            className="absolute inset-0 z-10 flex items-center justify-center bg-[#0F293A]/50 p-4 backdrop-blur-[2px]"
            role="alertdialog"
            aria-modal="true"
          >
            <div className="w-full max-w-md rounded-2xl border border-[#C7DCEB] bg-white p-6 shadow-xl">
              <h4 className="font-serif text-xl font-bold text-[#0F293A]">{confirmation.title}</h4>
              <p className="mt-2.5 text-sm leading-relaxed text-[#334E60]">
                {confirmation.description}
              </p>
              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmation(null)}
                  className="rounded-xl border border-[#C7DCEB] bg-white px-4 py-2 text-xs font-semibold text-[#334E60] hover:bg-[#F4F8FB]"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const action = confirmation.onConfirm;
                    setConfirmation(null);
                    await action();
                  }}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs ${
                    confirmation.destructive
                      ? 'bg-red-700 hover:bg-red-800'
                      : 'bg-[#0B6E8C] hover:bg-[#085A75]'
                  }`}
                >
                  {confirmation.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
