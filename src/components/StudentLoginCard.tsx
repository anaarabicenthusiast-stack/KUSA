import {AlertCircle, KeyRound, Lock, Loader2} from 'lucide-react';
import {type FormEvent, useState} from 'react';

interface StudentLoginCardProps {
  sectionTitle: string;
  onVerify: (studentId: string) => Promise<void>;
}

export function StudentLoginCard({sectionTitle, onVerify}: StudentLoginCardProps) {
  const [studentIdInput, setStudentIdInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = studentIdInput.trim();
    if (!cleaned) {
      setErrorMessage('يُرجى كتابة الرقم الجامعي أولاً.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      await onVerify(cleaned);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'تعذر التحقق من الرقم الجامعي. يُرجى المحاولة مجدداً.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl py-8 sm:py-12">
      <div className="rounded-2xl border border-[#D6E4EE] bg-white p-6 shadow-sm sm:p-10">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#BFE0EE] bg-[#EAF3F9] text-[#0B6E8C]">
            <Lock className="h-6 w-6" />
          </div>
          <p className="text-xs font-semibold tracking-wide text-[#0B6E8C]">
            قسم مخصص لطلبة الدفعة ١٤٤٨ هجرية
          </p>
          <h2 className="mt-1.5 font-serif text-2xl font-bold text-[#0F293A] sm:text-3xl">
            تسجيل الدخول إلى قسم {sectionTitle}
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-[#47657A]">
            لفتح هذا القسم والوصول إلى روابط جوجل درايف المعتمدة، يُرجى إدخال{' '}
            <strong className="text-[#0F293A]">الرقم الجامعي</strong> الخاص بك كما هو مسجل في
            كشوفات الكلية.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="student-university-id"
              className="mb-1.5 block text-sm font-semibold text-[#1B3A4E]"
            >
              الرقم الجامعي
            </label>
            <div className="relative">
              <input
                id="student-university-id"
                type="text"
                dir="ltr"
                autoComplete="off"
                value={studentIdInput}
                onChange={(e) => {
                  setStudentIdInput(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="Ah000001"
                className="w-full rounded-xl border border-[#C7DCEB] bg-[#F4F8FB] px-4 py-3 text-center font-mono text-base font-semibold tracking-wider text-[#0F293A] placeholder:text-[#8BA3B5] focus:border-[#0B6E8C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B6E8C]/20"
              />
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <p className="leading-relaxed">{errorMessage}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B6E8C] px-5 py-3.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#085A75] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>جارٍ التحقق من الرقم الجامعي...</span>
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" />
                <span>التحقق والدخول إلى {sectionTitle}</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
