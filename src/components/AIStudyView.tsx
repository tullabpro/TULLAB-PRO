import { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Camera,
  Printer,
  Share2,
  Copy,
  Check,
  Bookmark,
  Trash2,
  Download,
  RotateCcw,
  Loader2,
  CheckCircle2,
  XCircle,
  BookOpen,
  ClipboardCheck,
  X,
  Lock,
  LogIn,
  UserPlus,
} from 'lucide-react';
import type { Language, StudyQuiz, StudySummary } from '../types.ts';
import { t } from '../data/i18n.ts';
import { RobotMascot } from './RobotMascot.tsx';

const AI_DESK_IMAGE = '/src/assets/images/ai_study_desk_1797999107024.jpg';
const SAVED_STORAGE_KEY = 'tullab_pro_saved_summaries_v1';

interface AIStudyViewProps {
  lang: Language;
  isOnline: boolean;
  isAuthenticated: boolean;
  userId: string | null;
  accessToken: string | null;
  onRequireAuth: () => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onNotify: (msg: string) => void;
}

type StudyMode = 'summarize' | 'quiz' | 'saved';

function formatSummaryAsText(s: StudySummary, lang: Language): string {
  const strings = t(lang).ai;
  const parts: string[] = [
    `${s.title}`,
    [s.university, s.faculty, s.subject].filter(Boolean).join(' · '),
    '',
    `${strings.overview}:`,
    s.overview,
    '',
    `${strings.keyPoints}:`,
    ...s.keyPoints.map((kp) => `• ${kp}`),
  ];

  if (s.sections?.length) {
    parts.push('', `${strings.sections}:`);
    s.sections.forEach((sec) => {
      parts.push(`\n${sec.heading}\n${sec.content}`);
      sec.bullets?.forEach((b) => parts.push(`  - ${b}`));
    });
  }

  if (s.glossary?.length) {
    parts.push('', `${strings.glossary}:`);
    s.glossary.forEach((g) => parts.push(`• ${g.term}: ${g.definition}`));
  }

  if (s.studyTips?.length) {
    parts.push('', `${strings.studyTips}:`);
    s.studyTips.forEach((tip) => parts.push(`• ${tip}`));
  }

  parts.push('', '— TULLAB PRO | طلاب برو');
  return parts.filter((line) => line !== undefined).join('\n');
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

async function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('FILE_READ_FAILED'));
    reader.readAsDataURL(file);
  });
}

/**
 * Downscales large camera/lecture photos client-side while preserving crisp text
 * and math formulas for fast OCR and reliable uploads.
 */
async function optimizeImageFile(file: File): Promise<{ base64: string; mimeType: string; sizeBytes: number }> {
  const rawDataUrl = await readFileAsDataUrl(file);
  if (file.size <= 350 * 1024) {
    const base64 = rawDataUrl.includes(',') ? rawDataUrl.split(',')[1] : rawDataUrl;
    const mimeType = file.type === 'image/jpg' ? 'image/jpeg' : file.type || 'image/jpeg';
    return { base64, mimeType, sizeBytes: file.size };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        const fallback = rawDataUrl.includes(',') ? rawDataUrl.split(',')[1] : rawDataUrl;
        resolve({ base64: fallback, mimeType: file.type || 'image/jpeg', sizeBytes: file.size });
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      const optimizedUrl = canvas.toDataURL('image/jpeg', 0.82);
      const base64 = optimizedUrl.includes(',') ? optimizedUrl.split(',')[1] : optimizedUrl;
      resolve({
        base64,
        mimeType: 'image/jpeg',
        sizeBytes: Math.round((base64.length * 3) / 4),
      });
    };
    img.onerror = () => {
      const fallback = rawDataUrl.includes(',') ? rawDataUrl.split(',')[1] : rawDataUrl;
      resolve({ base64: fallback, mimeType: file.type || 'image/jpeg', sizeBytes: file.size });
    };
    img.src = rawDataUrl;
  });
}

export function AIStudyView({
  lang,
  isOnline,
  isAuthenticated,
  userId,
  accessToken,
  onRequireAuth,
  onOpenLogin,
  onOpenRegister,
  onNotify,
}: AIStudyViewProps) {
  const strings = t(lang);
  const [mode, setMode] = useState<StudyMode>('summarize');
  const [outputLang, setOutputLang] = useState<Language>(lang);
  const [university, setUniversity] = useState('');
  const [faculty, setFaculty] = useState('');
  const [subject, setSubject] = useState('');
  const [textContent, setTextContent] = useState('');
  const [attachedFile, setAttachedFile] = useState<{
    name: string;
    mimeType: string;
    base64: string;
    sizeBytes: number;
    sourceType: 'pdf' | 'image' | 'camera';
  } | null>(null);

  const [generating, setGenerating] = useState(false);
  const [optimizingFile, setOptimizingFile] = useState(false);
  const [progressStage, setProgressStage] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [currentSummary, setCurrentSummary] = useState<StudySummary | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const inFlightRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  // Per-user saved summaries (never leaked to guests after sign-out)
  const scopedStorageKey = userId ? `tullab_pro_saved_summaries_${userId}` : null;
  const [savedSummaries, setSavedSummaries] = useState<StudySummary[]>([]);

  // Quiz state
  const [quizSourceText, setQuizSourceText] = useState('');
  const [questionCount, setQuestionCount] = useState(5);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [quiz, setQuiz] = useState<StudyQuiz | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [graded, setGraded] = useState(false);

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isAuthenticated || !scopedStorageKey) {
      setSavedSummaries([]);
      setCurrentSummary(null);
      setQuiz(null);
      setGraded(false);
      setSelectedAnswers({});
      return;
    }
    try {
      const rawScoped = localStorage.getItem(scopedStorageKey);
      if (rawScoped) {
        setSavedSummaries(JSON.parse(rawScoped) as StudySummary[]);
        return;
      }
      const rawLegacy = localStorage.getItem(SAVED_STORAGE_KEY);
      if (rawLegacy) {
        const legacyItems = JSON.parse(rawLegacy) as StudySummary[];
        if (Array.isArray(legacyItems) && legacyItems.length > 0) {
          setSavedSummaries(legacyItems);
          localStorage.setItem(scopedStorageKey, rawLegacy);
          return;
        }
      }
      setSavedSummaries([]);
    } catch {
      setSavedSummaries([]);
    }
  }, [isAuthenticated, scopedStorageKey]);

  useEffect(() => {
    if (!isAuthenticated || !scopedStorageKey) return;
    try {
      localStorage.setItem(scopedStorageKey, JSON.stringify(savedSummaries));
    } catch {
      // Storage quota safeguard
    }
  }, [isAuthenticated, scopedStorageKey, savedSummaries]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleFilePick = async (file: File | undefined, sourceType: 'pdf' | 'image' | 'camera') => {
    if (!file) return;
    setErrorMsg(null);

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isImage =
      ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase()) ||
      /\.(jpe?g|png|webp)$/i.test(file.name);

    if (sourceType === 'pdf' && !isPdf) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى اختيار ملف PDF صالح.'
          : 'Please select a valid PDF file.'
      );
      return;
    }

    if (sourceType !== 'pdf' && !isImage) {
      setErrorMsg(
        lang === 'ar'
          ? 'صيغة الصورة غير مدعومة. الصيغ المدعومة: JPG, JPEG, PNG, WEBP.'
          : 'Unsupported image format. Supported formats: JPG, JPEG, PNG, WEBP.'
      );
      return;
    }

    if (file.size === 0) {
      setErrorMsg(
        lang === 'ar' ? 'الملف المحدد فارغ.' : 'The selected file is empty.'
      );
      return;
    }

    if (isPdf && file.size > 11 * 1024 * 1024) {
      setErrorMsg(
        lang === 'ar'
          ? 'الحد الأقصى لحجم ملف PDF هو 11 ميغابايت.'
          : 'Maximum PDF file size is 11 MB.'
      );
      return;
    }

    if (isImage && file.size > 20 * 1024 * 1024) {
      setErrorMsg(
        lang === 'ar'
          ? 'حجم الصورة كبير جداً (الحد الأقصى 20 ميغابايت).'
          : 'Image is too large (max 20 MB).'
      );
      return;
    }

    setOptimizingFile(true);
    try {
      if (isPdf) {
        const dataUrl = await readFileAsDataUrl(file);
        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        setAttachedFile({
          name: file.name || 'lecture.pdf',
          mimeType: 'application/pdf',
          base64,
          sizeBytes: file.size,
          sourceType: 'pdf',
        });
      } else {
        const optimized = await optimizeImageFile(file);
        setAttachedFile({
          name: file.name || (sourceType === 'camera' ? 'camera-note.jpg' : 'notes.jpg'),
          mimeType: optimized.mimeType,
          base64: optimized.base64,
          sizeBytes: optimized.sizeBytes,
          sourceType,
        });
      }
    } catch {
      setErrorMsg(
        lang === 'ar'
          ? 'تعذرت قراءة الملف المرفق. يرجى اختيار ملف آخر.'
          : 'Could not read the selected file. Please try another file.'
      );
    } finally {
      setOptimizingFile(false);
    }
  };

  const handleSummarize = async () => {
    if (!isAuthenticated || !accessToken) {
      onRequireAuth();
      return;
    }
    if (inFlightRef.current || optimizingFile) return;

    if (!isOnline) {
      setErrorMsg(strings.ai.offlineError);
      return;
    }

    if (!textContent.trim() && !attachedFile) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى رفع صورة ملاحظات أو ملف PDF أو لصق نص المحاضرة أولاً.'
          : 'Please upload a lecture image, PDF file, or paste lecture notes first.'
      );
      return;
    }

    inFlightRef.current = true;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 50000);

    setErrorMsg(null);
    setGenerating(true);
    setProgressStage(
      attachedFile
        ? lang === 'ar'
          ? 'جاري رفع الملف وقراءة المحتوى...'
          : 'Uploading file and reading content...'
        : lang === 'ar'
        ? 'جاري إرسال النص للتحليل...'
        : 'Sending text for analysis...'
    );

    const stageTimer = window.setTimeout(() => {
      setProgressStage(
        lang === 'ar'
          ? 'جاري استخراج الأفكار وتنظيم الملخص...'
          : 'Extracting key points and structuring summary...'
      );
    }, 1800);

    try {
      const res = await fetch('/api/ai/summarize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          textContent,
          fileBase64: attachedFile?.base64,
          fileMimeType: attachedFile?.mimeType,
          language: outputLang,
          university,
          faculty,
          subject,
        }),
      });

      const rawText = await res.text();
      let data: { summary?: Partial<StudySummary>; error?: string; code?: string } = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }

      if (res.status === 401) {
        onRequireAuth();
        return;
      }

      if (!res.ok || !data?.summary) {
        setErrorMsg(
          data?.error ||
            (lang === 'ar'
              ? 'تعذر إنشاء الملخص. يرجى المحاولة مرة أخرى.'
              : 'Unable to generate summary. Please retry.')
        );
        return;
      }

      const built: StudySummary = {
        id: crypto.randomUUID(),
        title: data.summary.title || (lang === 'ar' ? 'ملخص المحاضرة' : 'Lecture Summary'),
        overview: data.summary.overview || '',
        keyPoints: Array.isArray(data.summary.keyPoints) ? data.summary.keyPoints : [],
        sections: Array.isArray(data.summary.sections) ? data.summary.sections : [],
        glossary: Array.isArray(data.summary.glossary) ? data.summary.glossary : [],
        studyTips: Array.isArray(data.summary.studyTips) ? data.summary.studyTips : [],
        language: outputLang,
        university: university.trim() || undefined,
        faculty: faculty.trim() || undefined,
        subject: subject.trim() || undefined,
        sourceType: attachedFile?.sourceType ?? 'text',
        createdAt: new Date().toISOString(),
      };
      setCurrentSummary(built);
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      setErrorMsg(
        isAbort
          ? lang === 'ar'
            ? 'انتهت مهلة الطلب دون رد. يرجى الضغط على "إعادة المحاولة" أو استخدام صورة أصغر.'
            : 'Request timed out. Please tap Retry or use a smaller image.'
          : lang === 'ar'
          ? 'حدث خطأ في الاتصال بالخادم. يرجى التحقق من الإنترنت والمحاولة مجدداً.'
          : 'Network error reaching the AI service. Please check your connection and retry.'
      );
    } finally {
      window.clearTimeout(timeoutId);
      window.clearTimeout(stageTimer);
      inFlightRef.current = false;
      setProgressStage('');
      setGenerating(false);
    }
  };

  const handleSaveSummary = (s: StudySummary) => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setSavedSummaries((prev) => {
      if (prev.some((item) => item.id === s.id)) return prev;
      return [s, ...prev];
    });
    onNotify(strings.ai.savedSuccess);
  };

  const handleDeleteSummary = (id: string) => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setSavedSummaries((prev) => prev.filter((item) => item.id !== id));
    if (currentSummary?.id === id) setCurrentSummary(null);
  };

  const handleCopySummary = async (s: StudySummary) => {
    const plain = formatSummaryAsText(s, s.language);
    try {
      await navigator.clipboard.writeText(plain);
      setCopiedId(true);
      onNotify(strings.ai.copiedSuccess);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      onNotify(lang === 'ar' ? 'تعذر النسخ التلقائي.' : 'Could not copy automatically.');
    }
  };

  const handleShareSummary = async (s: StudySummary) => {
    const plain = formatSummaryAsText(s, s.language);
    if (navigator.share) {
      try {
        await navigator.share({ title: s.title, text: plain });
        return;
      } catch {
        // User canceled or unsupported -> fallback to copy
      }
    }
    await handleCopySummary(s);
  };

  const handlePrint = (summary: StudySummary) => {
    setErrorMsg(null);
    if (typeof window === 'undefined' || typeof window.print !== 'function') {
      setErrorMsg(strings.ai.printError);
      return;
    }

    const previousTitle = document.title;
    const printTitle = (summary.subject || summary.title || 'tullab-pro-summary')
      .replace(/[\\/:*?"<>|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80);
    const restoreTitle = () => {
      document.title = previousTitle;
      window.removeEventListener('afterprint', restoreTitle);
    };

    try {
      document.title = printTitle;
      window.addEventListener('afterprint', restoreTitle);
      // Allow browser to paint updated document.title before opening print preview
      window.requestAnimationFrame(() => {
        try {
          window.print();
        } catch {
          restoreTitle();
          setErrorMsg(strings.ai.printError);
        }
      });
      // Safety fallback in case a mobile browser skips the afterprint event
      window.setTimeout(restoreTitle, 4000);
    } catch {
      restoreTitle();
      setErrorMsg(strings.ai.printError);
    }
  };

  const handleDownloadPdf = async (summary: StudySummary) => {
    if (downloadingPdf) return;
    setErrorMsg(null);
    setDownloadingPdf(true);
    try {
      const { downloadSummaryPdf } = await import('../lib/summaryPdf.ts');
      await downloadSummaryPdf(summary);
      onNotify(strings.ai.pdfSuccess);
    } catch {
      setErrorMsg(strings.ai.pdfError);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleGenerateQuiz = async (overrideSource?: string) => {
    if (!isAuthenticated || !accessToken) {
      onRequireAuth();
      return;
    }
    if (inFlightRef.current) return;
    const src = (overrideSource ?? quizSourceText).trim();
    if (!isOnline) {
      setErrorMsg(strings.ai.offlineError);
      return;
    }

    inFlightRef.current = true;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 40000);

    setErrorMsg(null);
    setGeneratingQuiz(true);
    setGraded(false);
    setSelectedAnswers({});
    try {
      const res = await fetch('/api/ai/generate-quiz', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          sourceText: src,
          questionCount,
          difficulty,
          language: outputLang,
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        onRequireAuth();
        return;
      }
      if (!res.ok || !data?.quiz) {
        setErrorMsg(
          data?.error ||
            (lang === 'ar' ? 'تعذر توليد الاختبار.' : 'Unable to generate quiz.')
        );
        return;
      }
      setQuiz({
        title: data.quiz.title,
        questions: Array.isArray(data.quiz.questions) ? data.quiz.questions : [],
        language: outputLang,
        difficulty,
      });
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      setErrorMsg(
        isAbort
          ? lang === 'ar'
            ? 'انتهت مهلة توليد الاختبار. يرجى المحاولة مرة أخرى.'
            : 'Quiz generation timed out. Please retry.'
          : lang === 'ar'
          ? 'حدث خطأ أثناء توليد الاختبار.'
          : 'Error generating practice quiz.'
      );
    } finally {
      window.clearTimeout(timeoutId);
      inFlightRef.current = false;
      setGeneratingQuiz(false);
    }
  };

  const scoreInfo = (() => {
    if (!quiz || !graded) return null;
    const total = quiz.questions.length;
    const correct = quiz.questions.filter(
      (q, i) => selectedAnswers[i] === q.correctIndex
    ).length;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    return { correct, total, pct };
  })();

  const isSaved = currentSummary
    ? savedSummaries.some((s) => s.id === currentSummary.id)
    : false;

  return (
    <div className="space-y-6">
      {/* Editorial Hero (hidden in print) */}
      <section className="no-print relative overflow-hidden rounded-3xl bg-[#17152B] shadow-[0_12px_36px_rgba(23,21,43,0.14)]">
        <img
          src={AI_DESK_IMAGE}
          alt={strings.ai.title}
          referrerPolicy="no-referrer"
          className="h-44 sm:h-52 w-full object-cover opacity-70"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#17152B]/94 via-[#17152B]/58 to-transparent"
        />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 sm:p-8">
          <div>
            <p className="text-xs font-semibold text-[#BDA7FF] mb-1">
              {strings.brandName} · {strings.slogan}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight text-balance">
              {strings.ai.title}
            </h1>
            <p className="mt-1.5 max-w-2xl text-xs sm:text-sm text-white/85 leading-relaxed">
              {strings.ai.subtitle}
            </p>
          </div>
          <div className="hidden sm:flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#7655D9]/90 ring-2 ring-[#BDA7FF]/40 shadow-lg">
            <RobotMascot className="h-12 w-12" />
          </div>
        </div>
      </section>

      {/* Guest preview banner */}
      {!isAuthenticated && (
        <div className="no-print rounded-2xl bg-[#EFEBF9] dark:bg-[#241F3F] border border-[#DDD4F7] dark:border-[#342E54] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs font-semibold text-[#17152B] dark:text-[#EAE7F5] leading-relaxed flex items-start gap-2">
            <Lock className="h-4 w-4 text-[#7655D9] dark:text-[#BDA7FF] shrink-0 mt-0.5" />
            <span>{strings.guest.aiBanner}</span>
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenLogin}
              className="h-9 px-3 rounded-xl bg-[#7655D9] text-white text-xs font-bold hover:bg-[#6342CA] whitespace-nowrap"
            >
              {strings.profile.login}
            </button>
            <button
              type="button"
              onClick={onOpenRegister}
              className="h-9 px-3 rounded-xl bg-white dark:bg-[#1A1730] text-[#7655D9] dark:text-[#BDA7FF] border border-[#DDD4F7] dark:border-[#3A325F] text-xs font-bold hover:bg-[#F7F6FA] whitespace-nowrap"
            >
              {strings.profile.register}
            </button>
          </div>
        </div>
      )}

      {/* Segmented Mode Tabs */}
      <div className="no-print flex items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] max-w-lg">
        {(
          [
            { id: 'summarize', label: strings.ai.modeSummarize, icon: BookOpen },
            { id: 'quiz', label: strings.ai.modeQuiz, icon: ClipboardCheck },
            {
              id: 'saved',
              label: isAuthenticated
                ? `${strings.ai.modeSaved} (${savedSummaries.length})`
                : strings.ai.modeSaved,
              icon: Bookmark,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id);
                setErrorMsg(null);
              }}
              className={`flex-1 h-10 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                active
                  ? 'bg-[#7655D9] text-white shadow-sm'
                  : 'text-[#5D5B6E] dark:text-[#B9B4D0] hover:bg-[#F7F6FA] dark:hover:bg-[#241F3F]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-200">
          <span>{errorMsg}</span>
          {mode === 'summarize' && (attachedFile || textContent.trim()) && (
            <button
              type="button"
              disabled={generating}
              onClick={handleSummarize}
              className="shrink-0 h-9 px-3.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50"
            >
              {lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}
            </button>
          )}
        </div>
      )}

      {/* SUMMARIZE MODE */}
      {mode === 'summarize' && (
        <div className="space-y-6">
          <div className="no-print rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-5 sm:p-6 space-y-5">
            {/* Academic organization */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1.5">
                  {strings.ai.university}
                </label>
                <input
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  placeholder={strings.ai.universityPlaceholder}
                  className="w-full h-10 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] px-3 text-sm text-[#20202A] dark:text-white border border-[#E6E2F2] dark:border-[#342E54] focus:outline-none focus:ring-2 focus:ring-[#7655D9]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1.5">
                  {strings.ai.faculty}
                </label>
                <input
                  value={faculty}
                  onChange={(e) => setFaculty(e.target.value)}
                  placeholder={strings.ai.facultyPlaceholder}
                  className="w-full h-10 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] px-3 text-sm text-[#20202A] dark:text-white border border-[#E6E2F2] dark:border-[#342E54] focus:outline-none focus:ring-2 focus:ring-[#7655D9]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1.5">
                  {strings.ai.subject}
                </label>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={strings.ai.subjectPlaceholder}
                  className="w-full h-10 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] px-3 text-sm text-[#20202A] dark:text-white border border-[#E6E2F2] dark:border-[#342E54] focus:outline-none focus:ring-2 focus:ring-[#7655D9]"
                />
              </div>
            </div>

            {/* File upload actions */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleFilePick(file, 'pdf');
                }}
              />
              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleFilePick(file, 'image');
                }}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleFilePick(file, 'camera');
                }}
              />

              <button
                type="button"
                onClick={() => {
                  if (!isAuthenticated) {
                    onRequireAuth();
                    return;
                  }
                  pdfInputRef.current?.click();
                }}
                className="flex h-12 items-center justify-center gap-2 rounded-xl border border-dashed border-[#BDA7FF] bg-[#F7F6FA] dark:bg-[#241F3F] text-xs font-semibold text-[#17152B] dark:text-white hover:bg-[#EFEBF9] dark:hover:bg-[#2D274E] transition-colors"
              >
                <FileText className="h-4 w-4 text-[#7655D9] dark:text-[#BDA7FF]" />
                {strings.ai.uploadPdf}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isAuthenticated) {
                    onRequireAuth();
                    return;
                  }
                  imageInputRef.current?.click();
                }}
                className="flex h-12 items-center justify-center gap-2 rounded-xl border border-dashed border-[#BDA7FF] bg-[#F7F6FA] dark:bg-[#241F3F] text-xs font-semibold text-[#17152B] dark:text-white hover:bg-[#EFEBF9] dark:hover:bg-[#2D274E] transition-colors"
              >
                <ImageIcon className="h-4 w-4 text-[#7655D9] dark:text-[#BDA7FF]" />
                {strings.ai.uploadImage}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isAuthenticated) {
                    onRequireAuth();
                    return;
                  }
                  cameraInputRef.current?.click();
                }}
                className="flex h-12 items-center justify-center gap-2 rounded-xl border border-dashed border-[#BDA7FF] bg-[#F7F6FA] dark:bg-[#241F3F] text-xs font-semibold text-[#17152B] dark:text-white hover:bg-[#EFEBF9] dark:hover:bg-[#2D274E] transition-colors"
              >
                <Camera className="h-4 w-4 text-[#7655D9] dark:text-[#BDA7FF]" />
                {strings.ai.cameraCapture}
              </button>
            </div>

            {attachedFile && (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#EFEBF9] dark:bg-[#272245] px-4 py-2.5 text-xs font-semibold text-[#17152B] dark:text-white">
                <span className="truncate">
                  {attachedFile.name}{' '}
                  <span className="text-[#6B6880] dark:text-[#A6A2BE] font-mono-num">
                    ({Math.max(1, Math.round(attachedFile.sizeBytes / 1024))} KB)
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setAttachedFile(null)}
                  className="flex items-center gap-1 text-rose-600 dark:text-rose-300 shrink-0"
                >
                  <X className="h-4 w-4" />
                  {strings.ai.removeFile}
                </button>
              </div>
            )}

            {/* Text paste */}
            <div>
              <label className="block text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC] mb-1.5">
                {strings.ai.pasteLabel}
              </label>
              <textarea
                rows={5}
                value={textContent}
                onChange={(e) => setTextContent(e.target.value)}
                placeholder={strings.ai.pastePlaceholder}
                className="w-full rounded-2xl bg-[#F7F6FA] dark:bg-[#241F3F] p-3.5 text-sm leading-relaxed text-[#20202A] dark:text-white border border-[#E6E2F2] dark:border-[#342E54] focus:outline-none focus:ring-2 focus:ring-[#7655D9]"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC]">
                  {strings.ai.outputLang}:
                </span>
                <button
                  type="button"
                  onClick={() => setOutputLang('ar')}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold ${
                    outputLang === 'ar'
                      ? 'bg-[#17152B] text-white dark:bg-[#BDA7FF] dark:text-[#17152B]'
                      : 'bg-[#F7F6FA] dark:bg-[#241F3F] text-[#4E4C60] dark:text-[#C5C0DC]'
                  }`}
                >
                  {strings.ai.arabic}
                </button>
                <button
                  type="button"
                  onClick={() => setOutputLang('en')}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold ${
                    outputLang === 'en'
                      ? 'bg-[#17152B] text-white dark:bg-[#BDA7FF] dark:text-[#17152B]'
                      : 'bg-[#F7F6FA] dark:bg-[#241F3F] text-[#4E4C60] dark:text-[#C5C0DC]'
                  }`}
                >
                  {strings.ai.english}
                </button>
              </div>

              <div className="flex items-center gap-2">
                {generating && (
                  <button
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    className="h-12 px-4 rounded-xl border border-[#E6E2F2] dark:border-[#342E54] text-xs font-semibold text-[#5D5B6E] dark:text-[#C5C0DC] hover:bg-[#F7F6FA] dark:hover:bg-[#241F3F]"
                  >
                    {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={generating || optimizingFile}
                  onClick={handleSummarize}
                  className="h-12 px-6 rounded-xl bg-[#7655D9] text-sm font-bold text-white shadow-sm hover:bg-[#6342CA] disabled:opacity-60 flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  {(generating || optimizingFile) && <Loader2 className="h-4 w-4 animate-spin" />}
                  {optimizingFile
                    ? lang === 'ar'
                      ? 'جاري تجهيز الملف...'
                      : 'Preparing file...'
                    : generating
                    ? progressStage || strings.ai.generatingSummary
                    : strings.ai.generateSummary}
                </button>
              </div>
            </div>
          </div>

          {/* Printable Summary Card */}
          {currentSummary && (
            <article
              dir={currentSummary.language === 'ar' ? 'rtl' : 'ltr'}
              className="print-area rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-6 sm:p-8 space-y-6"
            >
              {/* Print-only brand header */}
              <div className="print-only border-b border-[#7655D9]/30 pb-3 mb-4">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-extrabold text-[#17152B]">
                    TULLAB PRO | طلاب برو
                  </span>
                  <span className="text-xs text-[#666478]">
                    {currentSummary.language === 'ar'
                      ? 'ادرس بذكاء، ووفر أكثر.'
                      : 'Study Smart. Save More.'}
                  </span>
                </div>
              </div>

              <div>
                {(currentSummary.university || currentSummary.faculty || currentSummary.subject) && (
                  <p className="print-accent text-xs font-semibold text-[#7655D9] dark:text-[#BDA7FF] mb-1">
                    {[currentSummary.university, currentSummary.faculty, currentSummary.subject]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
                <h2 className="text-2xl font-extrabold text-[#17152B] dark:text-white leading-snug">
                  {currentSummary.title}
                </h2>
                <p className="mt-2 text-xs text-[#6B6880] dark:text-[#A6A2BE] font-mono-num">
                  {new Date(currentSummary.createdAt).toLocaleDateString(
                    currentSummary.language === 'ar' ? 'ar-SY' : 'en-US'
                  )}
                </p>
              </div>

              {/* Action Bar (hidden when printing) */}
              <div className="no-print flex flex-wrap items-center gap-2 pb-4 border-b border-[#ECE9F6] dark:border-[#2C2748]">
                <button
                  type="button"
                  onClick={() => handlePrint(currentSummary)}
                  className="h-10 px-3.5 rounded-xl bg-[#7655D9] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-[#6342CA]"
                >
                  <Printer className="h-4 w-4" />
                  {strings.ai.printSummary}
                </button>
                <button
                  type="button"
                  disabled={downloadingPdf}
                  onClick={() => void handleDownloadPdf(currentSummary)}
                  className="h-10 px-3.5 rounded-xl bg-[#17152B] dark:bg-[#BDA7FF] text-white dark:text-[#17152B] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
                >
                  {downloadingPdf ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  {downloadingPdf ? strings.ai.downloadingPdf : strings.ai.downloadPdf}
                </button>
                <button
                  type="button"
                  onClick={() => handleShareSummary(currentSummary)}
                  className="h-10 px-3.5 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] text-[#20202A] dark:text-white border border-[#E6E2F2] dark:border-[#342E54] text-xs font-semibold flex items-center gap-1.5"
                >
                  <Share2 className="h-4 w-4" />
                  {strings.ai.shareSummary}
                </button>
                <button
                  type="button"
                  onClick={() => handleCopySummary(currentSummary)}
                  className="h-10 px-3.5 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] text-[#20202A] dark:text-white border border-[#E6E2F2] dark:border-[#342E54] text-xs font-semibold flex items-center gap-1.5"
                >
                  {copiedId ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {strings.ai.copySummary}
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveSummary(currentSummary)}
                  className="h-10 px-3.5 rounded-xl bg-[#F7F6FA] dark:bg-[#241F3F] text-[#7655D9] dark:text-[#BDA7FF] border border-[#BDA7FF]/60 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                  {strings.ai.saveSummary}
                </button>
              </div>

              <section className="print-break-inside-avoid">
                <h3 className="text-base font-bold text-[#17152B] dark:text-white mb-2">
                  {t(currentSummary.language).ai.overview}
                </h3>
                <p className="text-sm leading-7 text-[#343244] dark:text-[#DDD9EE]">
                  {currentSummary.overview}
                </p>
              </section>

              {currentSummary.keyPoints.length > 0 && (
                <section className="print-card print-break-inside-avoid rounded-2xl bg-[#F7F6FA] dark:bg-[#241F3F] p-5">
                  <h3 className="text-base font-bold text-[#17152B] dark:text-white mb-3">
                    {t(currentSummary.language).ai.keyPoints}
                  </h3>
                  <ul className="space-y-2 text-sm leading-relaxed text-[#2D2B3D] dark:text-[#EAE7F5] list-disc list-inside">
                    {currentSummary.keyPoints.map((kp, i) => (
                      <li key={i}>{kp}</li>
                    ))}
                  </ul>
                </section>
              )}

              {currentSummary.sections.length > 0 && (
                <section className="space-y-4">
                  <h3 className="text-base font-bold text-[#17152B] dark:text-white">
                    {t(currentSummary.language).ai.sections}
                  </h3>
                  {currentSummary.sections.map((sec, idx) => (
                    <div
                      key={idx}
                      className="print-break-inside-avoid border-b border-[#ECE9F6] dark:border-[#2C2748] pb-4 last:border-b-0"
                    >
                      <h4 className="text-sm font-bold text-[#7655D9] dark:text-[#BDA7FF]">
                        {idx + 1}. {sec.heading}
                      </h4>
                      <p className="mt-1.5 text-sm leading-7 text-[#343244] dark:text-[#DDD9EE]">
                        {sec.content}
                      </p>
                      {sec.bullets?.length > 0 && (
                        <ul className="mt-2 space-y-1 text-sm text-[#49465C] dark:text-[#C7C2DC] list-disc list-inside">
                          {sec.bullets.map((b, j) => (
                            <li key={j}>{b}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </section>
              )}

              {currentSummary.glossary.length > 0 && (
                <section className="print-break-inside-avoid">
                  <h3 className="text-base font-bold text-[#17152B] dark:text-white mb-3">
                    {t(currentSummary.language).ai.glossary}
                  </h3>
                  <dl className="divide-y divide-[#ECE9F6] dark:divide-[#2C2748]">
                    {currentSummary.glossary.map((g, i) => (
                      <div key={i} className="py-2.5 flex flex-col sm:flex-row sm:gap-4">
                        <dt className="text-sm font-bold text-[#17152B] dark:text-white sm:w-48 shrink-0">
                          {g.term}
                        </dt>
                        <dd className="text-sm text-[#4E4C60] dark:text-[#C5C0DC]">
                          {g.definition}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}

              {currentSummary.studyTips.length > 0 && (
                <section className="print-card-tint print-break-inside-avoid rounded-2xl bg-[#EFEBF9] dark:bg-[#272245] p-5">
                  <h3 className="text-base font-bold text-[#17152B] dark:text-white mb-2">
                    {t(currentSummary.language).ai.studyTips}
                  </h3>
                  <ul className="space-y-1.5 text-sm text-[#2E2C3B] dark:text-[#EAE7F5] list-disc list-inside">
                    {currentSummary.studyTips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </section>
              )}

              <div className="no-print pt-2 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] text-[#7B7890] dark:text-[#9D98B6]">
                  {strings.ai.printTip}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const src = formatSummaryAsText(currentSummary, currentSummary.language);
                    setQuizSourceText(src);
                    setMode('quiz');
                    handleGenerateQuiz(src);
                  }}
                  className="h-11 px-5 rounded-xl bg-[#7655D9] text-xs font-bold text-white hover:bg-[#6342CA] flex items-center gap-2"
                >
                  <ClipboardCheck className="h-4 w-4" />
                  {strings.ai.createQuizFromSummary}
                </button>
              </div>
            </article>
          )}
        </div>
      )}

      {/* QUIZ MODE */}
      {mode === 'quiz' && (
        <div className="space-y-6">
          <div className="rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-5 sm:p-6 space-y-4">
            <textarea
              rows={4}
              value={quizSourceText}
              onChange={(e) => setQuizSourceText(e.target.value)}
              placeholder={strings.ai.pastePlaceholder}
              className="w-full rounded-2xl bg-[#F7F6FA] dark:bg-[#241F3F] p-3.5 text-sm leading-relaxed text-[#20202A] dark:text-white border border-[#E6E2F2] dark:border-[#342E54] focus:outline-none focus:ring-2 focus:ring-[#7655D9]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC]">
                  {strings.ai.questionCount}
                  <select
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="h-9 rounded-lg bg-[#F7F6FA] dark:bg-[#241F3F] px-2.5 text-xs font-mono-num border border-[#E6E2F2] dark:border-[#342E54]"
                  >
                    {[3, 5, 8, 10].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center gap-2 text-xs font-semibold text-[#4E4C60] dark:text-[#C5C0DC]">
                  {strings.ai.difficulty}
                  <select
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')
                    }
                    className="h-9 rounded-lg bg-[#F7F6FA] dark:bg-[#241F3F] px-2.5 text-xs border border-[#E6E2F2] dark:border-[#342E54]"
                  >
                    <option value="easy">{strings.ai.easy}</option>
                    <option value="medium">{strings.ai.medium}</option>
                    <option value="hard">{strings.ai.hard}</option>
                  </select>
                </label>
              </div>

              <button
                type="button"
                disabled={generatingQuiz}
                onClick={() => handleGenerateQuiz()}
                className="h-11 px-5 rounded-xl bg-[#7655D9] text-xs font-bold text-white hover:bg-[#6342CA] disabled:opacity-60 flex items-center gap-2"
              >
                {generatingQuiz && <Loader2 className="h-4 w-4 animate-spin" />}
                {generatingQuiz ? strings.ai.generatingQuiz : strings.ai.generateQuiz}
              </button>
            </div>
          </div>

          {quiz && (
            <div className="rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-extrabold text-[#17152B] dark:text-white">
                  {quiz.title}
                </h2>
                {scoreInfo && (
                  <div className="text-end">
                    <p className="text-xs text-[#6B6880] dark:text-[#A6A2BE]">
                      {strings.ai.yourScore}
                    </p>
                    <p className="text-2xl font-extrabold text-[#7655D9] dark:text-[#BDA7FF] font-mono-num">
                      {scoreInfo.correct}/{scoreInfo.total} ({scoreInfo.pct}%)
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-5">
                {quiz.questions.map((q, idx) => {
                  const chosen = selectedAnswers[idx];
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl bg-[#F7F6FA] dark:bg-[#241F3F] p-4 sm:p-5 space-y-3"
                    >
                      <p className="text-sm font-bold text-[#17152B] dark:text-white">
                        {idx + 1}. {q.question}
                      </p>
                      <div className="grid grid-cols-1 gap-2">
                        {q.options.map((opt, oIdx) => {
                          const isSelected = chosen === oIdx;
                          const isCorrect = oIdx === q.correctIndex;
                          let style =
                            'bg-white dark:bg-[#1A1730] border-[#E6E2F2] dark:border-[#342E54] text-[#20202A] dark:text-[#EAE7F5]';
                          if (graded) {
                            if (isCorrect) {
                              style =
                                'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-900 dark:text-emerald-200';
                            } else if (isSelected && !isCorrect) {
                              style =
                                'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-900 dark:text-rose-200';
                            }
                          } else if (isSelected) {
                            style =
                              'bg-[#7655D9] border-[#7655D9] text-white';
                          }

                          return (
                            <button
                              key={oIdx}
                              type="button"
                              disabled={graded}
                              onClick={() =>
                                setSelectedAnswers((prev) => ({ ...prev, [idx]: oIdx }))
                              }
                              className={`min-h-[44px] w-full text-start px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2 transition-colors ${style}`}
                            >
                              <span>{opt}</span>
                              {graded && isCorrect && (
                                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                              )}
                              {graded && isSelected && !isCorrect && (
                                <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {graded && (
                        <div className="pt-2 text-xs leading-relaxed text-[#4E4C60] dark:text-[#C5C0DC]">
                          <strong className="text-[#17152B] dark:text-white">
                            {strings.ai.explanation}:{' '}
                          </strong>
                          {q.explanation}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-3">
                {!graded ? (
                  <button
                    type="button"
                    disabled={Object.keys(selectedAnswers).length < quiz.questions.length}
                    onClick={() => setGraded(true)}
                    className="h-12 px-6 rounded-xl bg-[#7655D9] text-sm font-bold text-white disabled:opacity-50"
                  >
                    {strings.ai.submitQuiz}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setGraded(false);
                      setSelectedAnswers({});
                    }}
                    className="h-11 px-5 rounded-xl bg-[#17152B] dark:bg-[#BDA7FF] text-white dark:text-[#17152B] text-xs font-bold flex items-center gap-2"
                  >
                    <RotateCcw className="h-4 w-4" />
                    {strings.ai.retryQuiz}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SAVED OFFLINE SUMMARIES MODE */}
      {mode === 'saved' && (
        <div>
          {!isAuthenticated ? (
            <div className="rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-8 sm:p-10 text-center space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3EFFC] dark:bg-[#272245] text-[#7655D9] dark:text-[#BDA7FF]">
                <Lock className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-bold text-[#17152B] dark:text-white">
                {strings.guest.savedTitle}
              </h2>
              <p className="mx-auto max-w-md text-sm leading-relaxed text-[#626074] dark:text-[#B5B0CC]">
                {strings.guest.gateMessage}
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="w-full sm:w-auto inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#7655D9] px-5 text-xs font-bold text-white hover:bg-[#6342CA]"
                >
                  <LogIn className="h-4 w-4" />
                  {strings.profile.login}
                </button>
                <button
                  type="button"
                  onClick={onOpenRegister}
                  className="w-full sm:w-auto inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#F3EFFC] dark:bg-[#272245] px-5 text-xs font-bold text-[#7655D9] dark:text-[#BDA7FF] border border-[#DDD4F7] dark:border-[#3A325F] hover:bg-[#EAE3FA] dark:hover:bg-[#312A56]"
                >
                  <UserPlus className="h-4 w-4" />
                  {strings.profile.register}
                </button>
              </div>
            </div>
          ) : savedSummaries.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-10 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3EFFC] dark:bg-[#272245] text-[#7655D9] dark:text-[#BDA7FF]">
                <Bookmark className="h-7 w-7" />
              </div>
              <h2 className="text-lg font-bold text-[#17152B] dark:text-white">
                {strings.ai.savedEmptyTitle}
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-[#626074] dark:text-[#B5B0CC]">
                {strings.ai.savedEmptyBody}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {savedSummaries.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl bg-white dark:bg-[#1A1730] border border-[#ECE9F6] dark:border-[#2C2748] p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <p className="text-xs text-[#7655D9] dark:text-[#BDA7FF] font-semibold">
                      {[item.university, item.subject].filter(Boolean).join(' · ') ||
                        item.sourceType.toUpperCase()}
                    </p>
                    <h3 className="mt-1 text-base font-bold text-[#17152B] dark:text-white">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-[#626074] dark:text-[#B5B0CC] line-clamp-2">
                      {item.overview}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#ECE9F6] dark:border-[#2C2748]">
                    <span className="text-[11px] text-[#7B7890] font-mono-num">
                      {new Date(item.createdAt).toLocaleDateString(
                        lang === 'ar' ? 'ar-SY' : 'en-US'
                      )}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentSummary(item);
                          setMode('summarize');
                        }}
                        className="h-9 px-3 rounded-lg bg-[#7655D9] text-white text-xs font-semibold"
                      >
                        {strings.ai.open}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSummary(item.id)}
                        aria-label={strings.ai.delete}
                        className="h-9 w-9 flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
