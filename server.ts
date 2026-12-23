import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '20mb' }));

// Disable client caching on API endpoints
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const MAX_BASE64_LENGTH = 16_000_000; // ~12MB binary payload

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function normalizeServerSupabaseUrl(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.hostname === 'supabase.com' || parsed.hostname.endsWith('.supabase.com')) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function getSupabaseAdmin() {
  const url = normalizeServerSupabaseUrl(process.env.SUPABASE_URL);
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) {
    return null;
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function extractMimeType(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.toLowerCase().trim();
  if (!ALLOWED_MIME_TYPES.has(normalized)) return null;
  return normalized === 'image/jpg' ? 'image/jpeg' : normalized;
}

function extractBase64(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_BASE64_LENGTH) {
    return null;
  }
  const stripped = raw.replace(/^data:[^;]+;base64,/, '');
  return stripped.length > 0 ? stripped : null;
}

function buildMultimodalInput(opts: {
  prompt: string;
  textContent?: string;
  fileData?: string | null;
  fileMimeType?: string | null;
}) {
  const parts: Array<
    | { type: 'text'; text: string }
    | { type: 'document'; mime_type: string; data: string }
    | { type: 'image'; mime_type: string; data: string }
  > = [];

  if (opts.fileData && opts.fileMimeType) {
    if (opts.fileMimeType === 'application/pdf') {
      parts.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: opts.fileData,
      });
    } else {
      parts.push({
        type: 'image',
        mime_type: opts.fileMimeType,
        data: opts.fileData,
      });
    }
  }

  const combinedText = [opts.prompt, opts.textContent?.trim()].filter(Boolean).join('\n\n');
  parts.push({ type: 'text', text: combinedText });
  return parts;
}

function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return (fenced ? fenced[1] : trimmed).trim();
}

function mapGeminiError(err: unknown, lang: 'ar' | 'en'): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const name = err instanceof Error ? err.name : '';
  if (name === 'AbortError' || /abort|timeout|TIMEOUT/i.test(raw)) {
    return {
      status: 504,
      message:
        lang === 'ar'
          ? 'استغرق تحليل الملف وقتاً أطول من المتوقع. يرجى المحاولة مرة أخرى أو استخدام صورة أوضح وأصغر حجماً.'
          : 'Processing took too long. Please retry or try a clearer, smaller file.',
    };
  }
  if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(raw)) {
    return {
      status: 403,
      message:
        lang === 'ar'
          ? 'مفتاح خدمة الذكاء الاصطناعي غير صالح أو غير مفعّل. يرجى التحقق من Settings > Secrets.'
          : 'AI service key is missing or invalid. Please check Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    return {
      status: 429,
      message:
        lang === 'ar'
          ? 'تم الوصول إلى الحد المؤقت للطلبات. يرجى الانتظار لحظات والمحاولة مجدداً.'
          : 'AI service rate limit reached. Please wait a moment and try again.',
    };
  }
  if (/INVALID_ARGUMENT|400/i.test(raw)) {
    return {
      status: 400,
      message:
        lang === 'ar'
          ? 'تعذرت قراءة الملف المرفق. يرجى التأكد من أن الملف غير تالف وبصيغة PDF أو JPG/PNG/WEBP.'
          : 'Could not read the attached file. Ensure it is a valid PDF, JPG, PNG, or WEBP.',
    };
  }
  return {
    status: 500,
    message:
      lang === 'ar'
        ? 'تعذر إنشاء الملخص حالياً. يرجى المحاولة مرة أخرى.'
        : 'Failed to process request with AI service. Please try again.',
  };
}

async function requireMemberAuth(
  req: express.Request,
  res: express.Response,
  safeLang: 'ar' | 'en'
): Promise<boolean> {
  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    res.status(503).json({
      error:
        safeLang === 'ar'
          ? 'تعذر التحقق من الجلسة حالياً. يرجى المحاولة لاحقاً.'
          : 'Unable to verify your session right now. Please try again later.',
    });
    return false;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      code: 'AUTH_REQUIRED',
      error:
        safeLang === 'ar'
          ? 'هذه الميزة متاحة للأعضاء فقط. سجّل دخولك أو أنشئ حساباً للاستفادة من جميع خدمات طلاب برو.'
          : 'This feature is available to members only. Sign in or create an account to enjoy all TULLAB PRO services.',
    });
    return false;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({
      code: 'AUTH_REQUIRED',
      error:
        safeLang === 'ar'
          ? 'هذه الميزة متاحة للأعضاء فقط. سجّل دخولك أو أنشئ حساباً للاستفادة من جميع خدمات طلاب برو.'
          : 'This feature is available to members only. Sign in or create an account to enjoy all TULLAB PRO services.',
    });
    return false;
  }

  try {
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data?.user) {
      res.status(401).json({
        code: 'AUTH_REQUIRED',
        error:
          safeLang === 'ar'
            ? 'انتهت صلاحية الجلسة. يرجى تسجيل الدخول للمتابعة.'
            : 'Your session has expired. Please sign in to continue.',
      });
      return false;
    }
    return true;
  } catch {
    res.status(401).json({
      code: 'AUTH_REQUIRED',
      error:
        safeLang === 'ar'
          ? 'تعذر التحقق من الجلسة. يرجى تسجيل الدخول مرة أخرى.'
          : 'Could not verify your session. Please sign in again.',
    });
    return false;
  }
}

// Health / configuration status (booleans only — never expose keys or URLs)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    supabaseServerConfigured: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
  });
});

// AI Lecture Summarizer (PDF, Handwritten Notes, Camera Capture, or Pasted Text)
app.post('/api/ai/summarize', async (req, res) => {
  const {
    textContent,
    fileBase64,
    fileMimeType,
    language = 'ar',
    university = '',
    faculty = '',
    subject = '',
  } = req.body ?? {};

  const safeLang: 'ar' | 'en' = language === 'en' ? 'en' : 'ar';

  if (!(await requireMemberAuth(req, res, safeLang))) {
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        safeLang === 'ar'
          ? 'خدمة الذكاء الاصطناعي غير مهيّأة بعد. يرجى إضافة GEMINI_API_KEY في Settings > Secrets.'
          : 'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.',
    });
    return;
  }

  const safeText = typeof textContent === 'string' ? textContent.slice(0, 60000) : '';
  const hasFileAttempt = typeof fileBase64 === 'string' && fileBase64.length > 0;
  const validMime = extractMimeType(fileMimeType);
  const validBase64 = extractBase64(fileBase64);

  if (hasFileAttempt && !validMime) {
    res.status(400).json({
      error:
        safeLang === 'ar'
          ? 'صيغة الملف غير مدعومة. الصيغ المدعومة هي: PDF, JPG, JPEG, PNG, WEBP.'
          : 'Unsupported file format. Allowed formats: PDF, JPG, JPEG, PNG, WEBP.',
    });
    return;
  }

  if (hasFileAttempt && !validBase64) {
    res.status(400).json({
      error:
        safeLang === 'ar'
          ? 'حجم الملف كبير جداً أو غير صالح. يرجى اختيار ملف أصغر.'
          : 'File is empty or too large. Please upload a smaller file.',
    });
    return;
  }

  if (!safeText.trim() && !(validMime && validBase64)) {
    res.status(400).json({
      error:
        safeLang === 'ar'
          ? 'يرجى إدخال نص المحاضرة أو رفع ملف PDF أو صورة ملاحظات.'
          : 'Please paste lecture notes or upload a PDF/image file.',
    });
    return;
  }

  const contextMeta = [
    university && `University: ${String(university).slice(0, 120)}`,
    faculty && `Faculty: ${String(faculty).slice(0, 120)}`,
    subject && `Subject: ${String(subject).slice(0, 120)}`,
  ]
    .filter(Boolean)
    .join(' | ');

  const langInstruction =
    safeLang === 'ar'
      ? 'Respond completely in clear academic Modern Standard Arabic (العربية الفصحى الواضحة). Preserve scientific terms and mathematical equations verbatim alongside Arabic explanations.'
      : 'Respond completely in clear, structured academic English. Preserve mathematical equations and technical symbols accurately.';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  const startedAt = Date.now();

  try {
    const interaction = await ai.interactions.create(
      {
        model: 'gemini-3.5-flash-lite',
        generation_config: { thinking_level: 'minimal' },
        system_instruction: `You are TULLAB PRO's academic study assistant.
Read the uploaded PDF, lecture image (using OCR/vision), handwritten notes, or text carefully.
Extract Arabic and English text accurately, preserving mathematical equations, formulas, symbols, headings, definitions, and key exam facts.
Do NOT invent facts or fake content. If the uploaded image/file is completely blank, corrupted, or contains no readable educational text, set unreadable=true and provide a brief reason in unreadableReason.
${langInstruction}`,
        input: buildMultimodalInput({
          prompt: `Extract the content and create an organized academic study summary.${contextMeta ? ` Context: ${contextMeta}.` : ''} Return valid JSON matching the schema.`,
          textContent: safeText,
          fileData: validBase64,
          fileMimeType: validMime,
        }),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              unreadable: { type: 'boolean', description: 'True only if the input is completely blank or unreadable.' },
              unreadableReason: { type: 'string', description: 'Brief explanation when unreadable is true.' },
              title: { type: 'string', description: 'Clear lecture title.' },
              overview: { type: 'string', description: 'Concise 2-3 sentence summary overview.' },
              keyPoints: {
                type: 'array',
                items: { type: 'string' },
                description: '5 to 8 high-yield exam points to remember.',
              },
              sections: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    heading: { type: 'string' },
                    content: { type: 'string' },
                    bullets: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['heading', 'content', 'bullets'],
                },
                description: 'Main headings with organized explanations and preserved formulas.',
              },
              glossary: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    term: { type: 'string' },
                    definition: { type: 'string' },
                  },
                  required: ['term', 'definition'],
                },
                description: 'Important definitions and key terms.',
              },
              studyTips: {
                type: 'array',
                items: { type: 'string' },
                description: '3 to 4 practical study tips based on this lecture.',
              },
            },
            required: ['title', 'overview', 'keyPoints', 'sections', 'glossary', 'studyTips'],
          },
        },
        store: false,
      },
      { signal: controller.signal }
    );

    const rawOutput = interaction.output_text?.trim();
    if (!rawOutput) {
      res.status(502).json({
        error:
          safeLang === 'ar'
            ? 'أعاد الذكاء الاصطناعي استجابة فارغة. يرجى المحاولة مرة أخرى.'
            : 'AI returned an empty response. Please try again.',
      });
      return;
    }

    const parsed = JSON.parse(extractJsonString(rawOutput));
    if (parsed?.unreadable === true) {
      res.status(422).json({
        error:
          parsed.unreadableReason ||
          (safeLang === 'ar'
            ? 'لم نتمكن من قراءة نص واضح من الصورة أو الملف. يرجى رفع صورة أوضح وبإضاءة جيدة.'
            : 'Could not detect readable text in the uploaded file. Please upload a clearer image.'),
      });
      return;
    }

    if (!parsed?.title || !parsed?.overview) {
      res.status(502).json({
        error:
          safeLang === 'ar'
            ? 'جاء تنسيق الملخص غير مكتمل. يرجى إعادة المحاولة.'
            : 'AI returned an incomplete summary. Please retry.',
      });
      return;
    }

    console.info(
      `[/api/ai/summarize] ok mime=${validMime ?? 'text'} ms=${Date.now() - startedAt}`
    );
    res.json({ summary: parsed });
  } catch (err) {
    console.error(
      `[/api/ai/summarize] fail mime=${validMime ?? 'text'} ms=${Date.now() - startedAt}`,
      err instanceof Error ? err.message : err
    );
    const mapped = mapGeminiError(err, safeLang);
    res.status(mapped.status).json({ error: mapped.message });
  } finally {
    clearTimeout(timeout);
  }
});

// AI MCQ Practice Exam Generator
app.post('/api/ai/generate-quiz', async (req, res) => {
  const {
    sourceText,
    questionCount = 5,
    difficulty = 'medium',
    language = 'ar',
  } = req.body ?? {};

  const safeLang: 'ar' | 'en' = language === 'en' ? 'en' : 'ar';

  if (!(await requireMemberAuth(req, res, safeLang))) {
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        safeLang === 'ar'
          ? 'خدمة الذكاء الاصطناعي غير مهيّأة بعد. يرجى إضافة GEMINI_API_KEY في Settings > Secrets.'
          : 'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.',
    });
    return;
  }

  const count = Math.min(Math.max(Number(questionCount) || 5, 3), 12);
  const safeDiff = ['easy', 'medium', 'hard'].includes(difficulty) ? difficulty : 'medium';
  const safeSource = typeof sourceText === 'string' ? sourceText.trim().slice(0, 40000) : '';

  if (safeSource.length < 30) {
    res.status(400).json({
      error:
        safeLang === 'ar'
          ? 'يرجى توفير ملخص أو نص محاضرة كافٍ لتوليد أسئلة الاختبار.'
          : 'Please provide enough summary or lecture text to generate quiz questions.',
    });
    return;
  }

  const langInstruction =
    safeLang === 'ar'
      ? 'Write every question, option, and explanation in clear Arabic.'
      : 'Write every question, option, and explanation in clear English.';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 35000);
  const startedAt = Date.now();

  try {
    const interaction = await ai.interactions.create(
      {
        model: 'gemini-3.5-flash-lite',
        generation_config: { thinking_level: 'minimal' },
        system_instruction: `You are a university exam designer. Create rigorous, unambiguous multiple-choice questions strictly grounded in the provided study material. Each question must have exactly 4 plausible options, 1 unambiguously correct answer (correctIndex 0-3), and a clear explanation. ${langInstruction}`,
        input: `Generate exactly ${count} ${safeDiff}-difficulty multiple choice questions from the following study material:\n\n${safeSource}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    question: { type: 'string' },
                    options: {
                      type: 'array',
                      items: { type: 'string' },
                    },
                    correctIndex: { type: 'integer' },
                    explanation: { type: 'string' },
                  },
                  required: ['question', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['title', 'questions'],
          },
        },
        store: false,
      },
      { signal: controller.signal }
    );

    const rawOutput = interaction.output_text?.trim();
    if (!rawOutput) {
      res.status(502).json({
        error:
          safeLang === 'ar'
            ? 'أعاد الذكاء الاصطناعي استجابة اختبار فارغة.'
            : 'AI returned an empty quiz response.',
      });
      return;
    }

    const parsed = JSON.parse(extractJsonString(rawOutput));
    console.info(`[/api/ai/generate-quiz] ok ms=${Date.now() - startedAt}`);
    res.json({ quiz: parsed });
  } catch (err) {
    console.error(
      `[/api/ai/generate-quiz] fail ms=${Date.now() - startedAt}`,
      err instanceof Error ? err.message : err
    );
    const mapped = mapGeminiError(err, safeLang);
    res.status(mapped.status).json({ error: mapped.message });
  } finally {
    clearTimeout(timeout);
  }
});

// Server-validated reward claim endpoint (prevents duplicate/fraudulent points via Supabase service role)
app.post('/api/rewards/claim-quiz', async (req, res) => {
  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    res.status(503).json({
      error: 'Supabase server credentials are not configured yet.',
    });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const { data: userData, error: authError } = await supabaseAdmin.auth.getUser(token);
  if (authError || !userData?.user) {
    res.status(401).json({ error: 'Invalid or expired session token.' });
    return;
  }

  const { attemptId, percentage } = req.body ?? {};
  if (typeof attemptId !== 'string' || !/^[0-9a-f-]{36}$/i.test(attemptId)) {
    res.status(400).json({ error: 'Invalid quiz attempt ID.' });
    return;
  }

  const safePct = Number(percentage);
  if (!Number.isFinite(safePct) || safePct < 60) {
    res.status(400).json({ error: 'Minimum score of 60% is required to earn quiz points.' });
    return;
  }

  try {
    const userId = userData.user.id;
    const referenceKey = `quiz_${attemptId}`;

    // Verify attempt belongs to user and has not been claimed yet
    const { data: attempt, error: attemptErr } = await supabaseAdmin
      .from('quiz_attempts')
      .select('id, user_id, percentage, reward_claimed')
      .eq('id', attemptId)
      .eq('user_id', userId)
      .single();

    if (attemptErr || !attempt) {
      res.status(404).json({ error: 'Quiz attempt not found.' });
      return;
    }

    if (attempt.reward_claimed) {
      res.status(409).json({ error: 'Reward already claimed for this quiz attempt.' });
      return;
    }

    const awardedPoints = attempt.percentage >= 90 ? 25 : attempt.percentage >= 75 ? 15 : 10;

    const { error: txErr } = await supabaseAdmin.from('points_transactions').insert({
      user_id: userId,
      tx_type: 'quiz_reward',
      points: awardedPoints,
      reference_key: referenceKey,
      description_ar: `مكافأة اجتياز اختبار تدريبي (${Math.round(Number(attempt.percentage))}%)`,
      description_en: `Practice quiz completion reward (${Math.round(Number(attempt.percentage))}%)`,
    });

    if (txErr) {
      res.status(409).json({ error: 'Reward already credited.' });
      return;
    }

    await supabaseAdmin
      .from('quiz_attempts')
      .update({ reward_claimed: true })
      .eq('id', attemptId);

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('points_balance')
      .eq('id', userId)
      .single();

    const newBalance = (profile?.points_balance ?? 0) + awardedPoints;
    await supabaseAdmin
      .from('profiles')
      .update({ points_balance: newBalance })
      .eq('id', userId);

    res.json({ ok: true, awardedPoints, newBalance });
  } catch (err) {
    console.error('[/api/rewards/claim-quiz]', err);
    res.status(500).json({ error: 'Failed to process reward claim.' });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    // Vite 8's @vite/client still calls transport.connect() even with hmr: false,
    // which triggers "WebSocket closed without opened." when no WS server is proxied.
    // Keep updateStyle/removeStyle/createHotContext intact so CSS and React work normally.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) return next();
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled */'
          )
          .replace(
            /send\(payload\)\s*\{\s*this\.transport\.send\(payload\)\.catch\(\(err\)\s*=>\s*\{\s*this\.logger\.error\(err\);\s*\}\);\s*\}/,
            'send(_payload) {}'
          );
        res.type('application/javascript').send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TULLAB PRO server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
