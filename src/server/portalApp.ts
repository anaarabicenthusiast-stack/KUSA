import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import express, {type NextFunction, type Request, type Response} from 'express';
import type {
  DriveLink,
  FirqahId,
  FirqahLink,
  PageContent,
  PageId,
  PortalContent,
  ProtectedPortalPayload,
  PublicPortalPayload,
} from '../types/portal.ts';

const PDF_RELATIVE_PATH = 'public/assets/aistudio/______________d98cd7ca.pdf';
const APPS_SCRIPT_CACHE_TTL_MS = 15_000;
const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbxq2pXJy3hjxYlQgi6tvZfeqjRrFQOcy3O6QP4wmuiPWlX1Lq5Icf9iaRKO1V8tqY8G/exec';

// Salted scrypt digest used only when ADMIN_PASSCODE env var is not configured
const FALLBACK_PASSCODE_SALT = 'f1a65ce7a70d487837d774d483ebafd8';
const FALLBACK_PASSCODE_HASH =
  'ac7c5def69b68c9fffabd977750ddb5d7c1d52a31aa4dcaf51195cf372a4b3022d3c86ef8c7c65c5f0515da6550a671294b698bf3ccdc2c3148e60246cebe92a';

const PAGE_IDS: PageId[] = ['about', 'lessons', 'exercises', 'grades', 'certificates'];
const VALID_FIRQAH_IDS: FirqahId[] = ['firqah1', 'firqah2', 'firqah3', 'firqah4'];
const FIRQAH_DEFAULTS: Array<{id: FirqahId; label: string; description: string}> = [
  {id: 'firqah1', label: 'الفرقة ١', description: 'دروس ومحاضرات ومقررات الفرقة الأولى'},
  {id: 'firqah2', label: 'الفرقة ٢', description: 'دروس ومحاضرات ومقررات الفرقة الثانية'},
  {id: 'firqah3', label: 'الفرقة ٣', description: 'دروس ومحاضرات ومقررات الفرقة الثالثة'},
  {id: 'firqah4', label: 'الفرقة ٤', description: 'دروس ومحاضرات ومقررات الفرقة الرابعة'},
];

interface StoredDataFile extends PortalContent {
  appsScriptSecret?: string;
}

interface SessionTokenPayload {
  role: 'student' | 'admin';
  studentId?: string;
  exp: number;
}

function getDataFilePath(): string {
  if (process.env.VERCEL || process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return '/tmp/safwa-portal-content.json';
  }
  return path.resolve(process.cwd(), 'data', 'portal-content.json');
}

function resolvePdfPath(): string | null {
  const candidates = [
    path.resolve(process.cwd(), PDF_RELATIVE_PATH),
    process.env.LAMBDA_TASK_ROOT
      ? path.resolve(process.env.LAMBDA_TASK_ROOT, PDF_RELATIVE_PATH)
      : '',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function createDefaultFirqahLinks(): FirqahLink[] {
  return FIRQAH_DEFAULTS.map((item) => ({
    id: item.id,
    label: item.label,
    url: '',
    description: item.description,
  }));
}

function createDefaultPortalContent(): PortalContent {
  return {
    pages: {
      about: {
        id: 'about',
        navTitle: 'نبذة عن الجامعة',
        heading: 'كلية العلوم الشرعية والعربية بجامعة صفوة للتعليم العالي',
        subtitle: 'الدفعة ١٤٤٨ هجرية — البوابة الخاصة للطلبة',
        body: [
          'تُعَدُّ كلية العلوم الشرعية والعربية بجامعة صفوة للتعليم العالي صرحاً علمياً رائداً يُعنى بتأصيل العلوم الشرعية واللغوية العربية وفق منهجية علمية رصينة تجمع بين أصالة التراث ووسائل التعليم المعاصرة.',
          'تُخصَّص هذه البوابة الخاصة لطلبة الدفعة ١٤٤٨ هجرية لتيسير الوصول المباشر إلى المقررات الدراسية، والتدريبات التطبيقية، والشهادات المعتمدة عبر الروابط المعتمدة من إدارة الكلية.',
          'لفتح أقسام الدروس والتدريبات وكشف الدرجات والشهادات، يُرجى التحقق باستخدام الرقم الجامعي الخاص بالطالب المسجل في كشوفات الدفعة.',
        ].join('\n\n'),
        links: [],
      },
      lessons: {
        id: 'lessons',
        navTitle: 'الدروس',
        heading: 'قسم الدروس والمحاضرات العلمية',
        subtitle: 'المقررات الشرعية واللغوية للدفعة ١٤٤٨ هـ — اختيار الفرقة الدراسية',
        body: 'مرحباً بكم في قسم الدروس العلمية. يمكنكم اختيار الفرقة الدراسية الخاصة بكم أدناه (من فرقة ١ إلى فرقة ٤) للانتقال مباشرة إلى مجلد Google Drive الخاص بدروسها ومقرراتها.',
        links: [],
        firqahLinks: createDefaultFirqahLinks(),
      },
      exercises: {
        id: 'exercises',
        navTitle: 'التدريبات',
        heading: 'قسم التدريبات والأنشطة التطبيقية',
        subtitle: 'التمارين الدورية والاختبارات التدريبية لطلبة الدفعة ١٤٤٨ هـ',
        body: 'يضم هذا القسم ملفات التدريبات الأسبوعية والاختبارات التقويمية والواجبات المنهجية. اضغط على الرابط المباشر أدناه للوصول إلى ملفات التدريبات على Google Drive.',
        links: [],
      },
      grades: {
        id: 'grades',
        navTitle: 'كشف الدرجات',
        heading: 'قسم كشف الدرجات والنتائج',
        subtitle: 'نتائج الاختبارات والتقارير الفصلية لطلبة الدفعة ١٤٤٨ هـ',
        body: 'يمكن لطلبة الدفعة ١٤٤٨ هجرية الاطلاع من هنا على كشوفات الدرجات ونتائج المقررات المعتمدة عبر روابط Google Drive المخصصة من إدارة الكلية.',
        links: [],
      },
      certificates: {
        id: 'certificates',
        navTitle: 'الشهادات',
        heading: 'قسم الشهادات والوثائق المعتمدة',
        subtitle: 'سجلات الإنجاز والشهادات المعتمدة لخريجي وطلبة الدفعة ١٤٤٨ هـ',
        body: 'يمكن لطلبة الدفعة ١٤٤٨ هجرية الوصول من هنا إلى مجلد الشهادات وإفادات التخرج والوثائق المعتمدة من كلية العلوم الشرعية والعربية عبر Google Drive.',
        links: [],
      },
    },
    appsScriptUrl: (process.env.APPS_SCRIPT_URL || DEFAULT_APPS_SCRIPT_URL).trim(),
    spreadsheetTitle: '',
    spreadsheetUrl: '',
    lastSyncedAt: null,
  };
}

function loadVerifiedStudentIdsFromPdf(): Map<string, string> {
  const pdfPath = resolvePdfPath();
  const idMap = new Map<string, string>();
  if (!pdfPath) {
    console.error('Student ID PDF not found in expected locations.');
    return idMap;
  }

  const buffer = fs.readFileSync(pdfPath);
  const streamTokenStart = Buffer.from('stream');
  const streamTokenEnd = Buffer.from('endstream');
  let offset = 0;

  while (offset < buffer.length) {
    const startIdx = buffer.indexOf(streamTokenStart, offset);
    if (startIdx === -1) break;

    let dataStart = startIdx + streamTokenStart.length;
    if (buffer[dataStart] === 0x0d && buffer[dataStart + 1] === 0x0a) {
      dataStart += 2;
    } else if (buffer[dataStart] === 0x0a || buffer[dataStart] === 0x0d) {
      dataStart += 1;
    }

    const endIdx = buffer.indexOf(streamTokenEnd, dataStart);
    if (endIdx === -1) break;

    const rawChunk = buffer.subarray(dataStart, endIdx);
    try {
      const inflated = zlib.inflateSync(rawChunk).toString('latin1');
      const tjMatches = inflated.matchAll(/\[(.*?)\]\s*TJ/g);
      for (const match of tjMatches) {
        const inner = match[1];
        let assembled = '';
        for (const charMatch of inner.matchAll(/\((.*?)\)/g)) {
          assembled += charMatch[1];
        }
        const cleaned = assembled.trim();
        if (/^Ah\d{6}$/i.test(cleaned)) {
          idMap.set(cleaned.toLowerCase(), cleaned);
        }
      }
    } catch {
      // Non-Flate or non-content PDF stream; skip safely
    }

    offset = endIdx + streamTokenEnd.length;
  }

  console.log(`Loaded ${idMap.size} verified student IDs from PDF.`);
  return idMap;
}

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidAppsScriptUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'script.google.com' &&
      (parsed.pathname.startsWith('/macros/s/') || parsed.pathname.includes('/macros/'))
    );
  } catch {
    return false;
  }
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeLinks(rawLinks: unknown): DriveLink[] {
  if (!Array.isArray(rawLinks)) return [];
  const result: DriveLink[] = [];
  for (const item of rawLinks.slice(0, 50)) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const url = sanitizeText(record.url, 2000);
    if (!url || !isSafeHttpUrl(url)) continue;
    const title = sanitizeText(record.title, 200) || 'رابط جوجل درايف';
    const description = sanitizeText(record.description, 500);
    const id = sanitizeText(record.id, 100) || crypto.randomUUID();
    result.push({id, title, url, description});
  }
  return result;
}

function sanitizeFirqahLinks(rawFirqahs: unknown): FirqahLink[] {
  const defaults = createDefaultFirqahLinks();
  if (!Array.isArray(rawFirqahs)) return defaults;

  const byId = new Map<string, Record<string, unknown>>();
  for (const item of rawFirqahs) {
    if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      if (typeof rec.id === 'string') {
        byId.set(rec.id, rec);
      }
    }
  }

  return defaults.map((def) => {
    const candidate = byId.get(def.id);
    if (!candidate) return def;
    const rawUrl = sanitizeText(candidate.url, 2000);
    const safeUrl = rawUrl && isSafeHttpUrl(rawUrl) ? rawUrl : '';
    return {
      id: def.id,
      label: sanitizeText(candidate.label, 100) || def.label,
      url: safeUrl,
      description: sanitizeText(candidate.description, 300),
    };
  });
}

function normalizePortalContent(raw: unknown): PortalContent {
  const defaults = createDefaultPortalContent();
  if (!raw || typeof raw !== 'object') return defaults;
  const input = raw as Record<string, unknown>;
  const rawPages = (input.pages && typeof input.pages === 'object' ? input.pages : {}) as Record<
    string,
    unknown
  >;

  const pages = {...defaults.pages};
  for (const pageId of PAGE_IDS) {
    const def = defaults.pages[pageId];
    const candidate = rawPages[pageId];
    if (candidate && typeof candidate === 'object') {
      const rec = candidate as Record<string, unknown>;
      let subtitle = sanitizeText(rec.subtitle, 300) || def.subtitle;
      if (pageId === 'about' && subtitle.includes('البوابة الأكاديمية الرسمية للطلبة')) {
        subtitle = subtitle.replace(
          'البوابة الأكاديمية الرسمية للطلبة',
          'البوابة الخاصة للطلبة',
        );
      }
      pages[pageId] = {
        id: pageId,
        navTitle: def.navTitle,
        heading: sanitizeText(rec.heading, 240) || def.heading,
        subtitle,
        body: sanitizeText(rec.body, 8000),
        links: sanitizeLinks(rec.links),
        ...(pageId === 'lessons'
          ? {firqahLinks: sanitizeFirqahLinks(rec.firqahLinks)}
          : {}),
      };
    }
  }

  const rawScriptUrl = sanitizeText(input.appsScriptUrl, 500);
  const safeScriptUrl =
    rawScriptUrl && isValidAppsScriptUrl(rawScriptUrl)
      ? rawScriptUrl
      : defaults.appsScriptUrl;

  const rawSheetUrl = sanitizeText(input.spreadsheetUrl, 500);

  return {
    pages,
    appsScriptUrl: safeScriptUrl,
    spreadsheetTitle: sanitizeText(input.spreadsheetTitle, 300),
    spreadsheetUrl: rawSheetUrl && isSafeHttpUrl(rawSheetUrl) ? rawSheetUrl : '',
    lastSyncedAt: typeof input.lastSyncedAt === 'string' ? input.lastSyncedAt.slice(0, 80) : null,
  };
}

let appsScriptSecret: string = (process.env.APPS_SCRIPT_SECRET || '').trim();

function loadStoredData(): PortalContent {
  const dataFile = getDataFilePath();
  try {
    if (fs.existsSync(dataFile)) {
      const raw = JSON.parse(fs.readFileSync(dataFile, 'utf8')) as StoredDataFile;
      if (typeof raw.appsScriptSecret === 'string' && raw.appsScriptSecret.length > 0) {
        appsScriptSecret = raw.appsScriptSecret;
      }
      return normalizePortalContent(raw);
    }
  } catch (err) {
    console.error('Failed to read portal-content cache, using defaults:', err);
  }
  const defaults = createDefaultPortalContent();
  saveStoredData(defaults);
  return defaults;
}

function saveStoredData(content: PortalContent): void {
  const dataFile = getDataFilePath();
  const dataDir = path.dirname(dataFile);
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, {recursive: true});
    }
    const toWrite: StoredDataFile = {
      ...content,
      appsScriptSecret,
    };
    const tmpFile = `${dataFile}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(toWrite, null, 2), 'utf8');
    fs.renameSync(tmpFile, dataFile);
  } catch (err) {
    console.warn('Skipping local cache file write:', err);
  }
}

interface AppsScriptGetPayload {
  ok?: boolean;
  error?: string;
  spreadsheetTitle?: string;
  spreadsheetUrl?: string;
  pages?: Array<{
    id?: string;
    navTitle?: string;
    heading?: string;
    subtitle?: string;
    body?: string;
  }>;
  links?: Array<{
    id?: string;
    sectionKey?: string;
    sectionName?: string;
    title?: string;
    url?: string;
    description?: string;
  }>;
}

async function pullFromAppsScript(
  scriptUrl: string,
  secret: string,
  fallback: PortalContent,
): Promise<PortalContent> {
  if (!isValidAppsScriptUrl(scriptUrl)) {
    throw new Error(
      'رابط Google Apps Script غير صالح. يجب أن يبدأ بـ https://script.google.com/macros/',
    );
  }

  const parsedUrl = new URL(scriptUrl.trim());
  if (secret) {
    parsedUrl.searchParams.set('secret', secret);
  }

  const response = await fetch(parsedUrl.toString(), {
    method: 'GET',
    redirect: 'follow',
    signal: AbortSignal.timeout(12_000),
  });

  const text = await response.text();
  let data: AppsScriptGetPayload;
  try {
    data = JSON.parse(text) as AppsScriptGetPayload;
  } catch {
    throw new Error(
      'تعذر قراءة استجابة Google Apps Script. تأكد من نشر السكربت كتطبيق ويب (Web App) مع السماح بالوصول للجميع (Anyone).',
    );
  }

  if (!response.ok || !data.ok) {
    throw new Error(data.error || 'فشل جلب البيانات من Google Apps Script.');
  }

  const hasRemotePages = Array.isArray(data.pages) && data.pages.length > 0;
  const hasRemoteLinks = Array.isArray(data.links) && data.links.length > 0;

  if (!hasRemotePages && !hasRemoteLinks) {
    const seededBase: PortalContent = {
      ...fallback,
      appsScriptUrl: scriptUrl.trim(),
      spreadsheetTitle: sanitizeText(data.spreadsheetTitle, 300) || fallback.spreadsheetTitle,
      spreadsheetUrl:
        data.spreadsheetUrl && isSafeHttpUrl(data.spreadsheetUrl)
          ? data.spreadsheetUrl
          : fallback.spreadsheetUrl,
      lastSyncedAt: new Date().toISOString(),
    };
    try {
      const pushed = await pushToAppsScript(scriptUrl.trim(), secret, seededBase);
      return {
        ...seededBase,
        spreadsheetTitle: pushed.spreadsheetTitle || seededBase.spreadsheetTitle,
        spreadsheetUrl: pushed.spreadsheetUrl || seededBase.spreadsheetUrl,
        lastSyncedAt: pushed.updatedAt,
      };
    } catch {
      return seededBase;
    }
  }

  const nextPages: PortalContent['pages'] = {
    about: {...fallback.pages.about, links: []},
    lessons: {
      ...fallback.pages.lessons,
      links: [],
      firqahLinks: createDefaultFirqahLinks(),
    },
    exercises: {...fallback.pages.exercises, links: []},
    grades: {...fallback.pages.grades, links: []},
    certificates: {...fallback.pages.certificates, links: []},
  };

  if (Array.isArray(data.pages)) {
    for (const remotePage of data.pages) {
      const pid = sanitizeText(remotePage.id, 40) as PageId;
      if (!PAGE_IDS.includes(pid)) continue;
      nextPages[pid] = {
        ...nextPages[pid],
        heading: sanitizeText(remotePage.heading, 240) || nextPages[pid].heading,
        subtitle: sanitizeText(remotePage.subtitle, 300) || nextPages[pid].subtitle,
        body: sanitizeText(remotePage.body, 8000),
      };
    }
  }

  if (Array.isArray(data.links)) {
    for (const remoteLink of data.links) {
      const sectionKey = sanitizeText(remoteLink.sectionKey, 60);
      const title = sanitizeText(remoteLink.title, 200);
      const url = sanitizeText(remoteLink.url, 2000);
      const description = sanitizeText(remoteLink.description, 500);

      if (sectionKey.startsWith('lessons:')) {
        const fid = sectionKey.replace('lessons:', '') as FirqahId;
        const firqahs = nextPages.lessons.firqahLinks;
        if (VALID_FIRQAH_IDS.includes(fid) && firqahs) {
          const idx = firqahs.findIndex((f) => f.id === fid);
          if (idx !== -1) {
            firqahs[idx] = {
              id: fid,
              label: title || firqahs[idx].label,
              url: url && isSafeHttpUrl(url) ? url : '',
              description,
            };
          }
        }
        continue;
      }

      const pid = sectionKey as PageId;
      if (!PAGE_IDS.includes(pid) || !url || !isSafeHttpUrl(url)) continue;
      nextPages[pid].links.push({
        id: sanitizeText(remoteLink.id, 100) || crypto.randomUUID(),
        title: title || 'رابط Google Drive',
        url,
        description,
      });
    }
  }

  return normalizePortalContent({
    pages: nextPages,
    appsScriptUrl: scriptUrl.trim(),
    spreadsheetTitle: sanitizeText(data.spreadsheetTitle, 300),
    spreadsheetUrl:
      data.spreadsheetUrl && isSafeHttpUrl(data.spreadsheetUrl) ? data.spreadsheetUrl : '',
    lastSyncedAt: new Date().toISOString(),
  });
}

async function pushToAppsScript(
  scriptUrl: string,
  secret: string,
  content: PortalContent,
): Promise<{spreadsheetTitle: string; spreadsheetUrl: string; updatedAt: string}> {
  if (!isValidAppsScriptUrl(scriptUrl)) {
    throw new Error(
      'رابط Google Apps Script غير صالح. يجب أن يبدأ بـ https://script.google.com/macros/',
    );
  }

  const pagesPayload = PAGE_IDS.map((pid) => ({
    id: content.pages[pid].id,
    navTitle: content.pages[pid].navTitle,
    heading: content.pages[pid].heading,
    subtitle: content.pages[pid].subtitle,
    body: content.pages[pid].body,
  }));

  const linksPayload: Array<{
    id: string;
    sectionKey: string;
    sectionName: string;
    title: string;
    url: string;
    description: string;
  }> = [];

  for (const pid of PAGE_IDS) {
    const page = content.pages[pid];
    if (pid === 'lessons' && Array.isArray(page.firqahLinks)) {
      for (const firqah of page.firqahLinks) {
        linksPayload.push({
          id: firqah.id,
          sectionKey: `lessons:${firqah.id}`,
          sectionName: `${page.navTitle} - ${firqah.label}`,
          title: firqah.label,
          url: firqah.url || '',
          description: firqah.description || '',
        });
      }
    }
    for (const link of page.links) {
      linksPayload.push({
        id: link.id,
        sectionKey: page.id,
        sectionName: page.navTitle,
        title: link.title,
        url: link.url,
        description: link.description,
      });
    }
  }

  const response = await fetch(scriptUrl.trim(), {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      secret,
      pages: pagesPayload,
      links: linksPayload,
    }),
    signal: AbortSignal.timeout(12_000),
  });

  const text = await response.text();
  let result: {
    ok?: boolean;
    error?: string;
    spreadsheetTitle?: string;
    spreadsheetUrl?: string;
    updatedAt?: string;
  };
  try {
    result = JSON.parse(text);
  } catch {
    throw new Error(
      'تعذر حفظ البيانات في Google Apps Script. تأكد من صلاحية رابط الويب ونشر السكربت بصلاحية «الجميع» (Anyone).',
    );
  }

  if (!response.ok || !result.ok) {
    throw new Error(result.error || 'تعذر حفظ التعديلات في جدول بيانات Google Sheet.');
  }

  return {
    spreadsheetTitle: sanitizeText(result.spreadsheetTitle, 300),
    spreadsheetUrl:
      result.spreadsheetUrl && isSafeHttpUrl(result.spreadsheetUrl) ? result.spreadsheetUrl : '',
    updatedAt: result.updatedAt || new Date().toISOString(),
  };
}

function verifyAdminPasscode(candidate: string): boolean {
  const envPasscode = process.env.ADMIN_PASSCODE;
  if (envPasscode && envPasscode.length > 0) {
    const a = crypto.createHash('sha256').update(candidate).digest();
    const b = crypto.createHash('sha256').update(envPasscode).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const derived = crypto.scryptSync(candidate, FALLBACK_PASSCODE_SALT, 64);
  const expected = Buffer.from(FALLBACK_PASSCODE_HASH, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

function getSigningKey(): Buffer {
  const explicitSecret = process.env.SESSION_SECRET;
  if (explicitSecret && explicitSecret.length > 0) {
    return crypto.createHash('sha256').update(explicitSecret).digest();
  }
  const seed = process.env.ADMIN_PASSCODE || FALLBACK_PASSCODE_HASH;
  return crypto.createHmac('sha256', FALLBACK_PASSCODE_SALT).update(seed).digest();
}

function signSessionToken(payload: SessionTokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningKey()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string | null): SessionTokenPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as SessionTokenPayload;
    if (!payload || typeof payload.exp !== 'number' || Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function createPortalApp(): express.Express {
  const app = express();
  app.use(express.json({limit: '1mb'}));

  const verifiedStudentIds = loadVerifiedStudentIdsFromPdf();
  let portalContent: PortalContent = loadStoredData();
  let lastAppsScriptPullAt = 0;
  let inFlightPull: Promise<void> | null = null;
  const loginAttempts = new Map<string, {count: number; resetAt: number}>();

  async function refreshFromAppsScriptIfStale(): Promise<void> {
    if (!portalContent.appsScriptUrl) return;
    const now = Date.now();
    if (now - lastAppsScriptPullAt < APPS_SCRIPT_CACHE_TTL_MS) return;
    if (inFlightPull) {
      await inFlightPull;
      return;
    }
    inFlightPull = (async () => {
      try {
        const pulled = await pullFromAppsScript(
          portalContent.appsScriptUrl,
          appsScriptSecret,
          portalContent,
        );
        portalContent = pulled;
        saveStoredData(portalContent);
        lastAppsScriptPullAt = Date.now();
      } catch (err) {
        lastAppsScriptPullAt = Date.now();
        console.warn('Apps Script refresh skipped (using cached portal data):', err);
      } finally {
        inFlightPull = null;
      }
    })();
    await inFlightPull;
  }

  function getBearerToken(req: Request): string | null {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) return null;
    const token = header.slice(7).trim();
    return token.length > 0 ? token : null;
  }

  function requireStudentOrAdmin(req: Request, res: Response, next: NextFunction): void {
    const payload = verifySessionToken(getBearerToken(req));
    if (payload && (payload.role === 'student' || payload.role === 'admin')) {
      next();
      return;
    }
    res.status(401).json({error: 'يلزم التحقق من الرقم الجامعي أولاً للوصول إلى هذا القسم.'});
  }

  function requireAdmin(req: Request, res: Response, next: NextFunction): void {
    const payload = verifySessionToken(getBearerToken(req));
    if (payload && payload.role === 'admin') {
      next();
      return;
    }
    res.status(401).json({error: 'انتهت صلاحية جلسة الإدارة أو كلمة المرور غير مصرح بها.'});
  }

  function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
    const now = Date.now();
    const entry = loginAttempts.get(key);
    if (!entry || now > entry.resetAt) {
      loginAttempts.set(key, {count: 1, resetAt: now + windowMs});
      return true;
    }
    if (entry.count >= maxRequests) {
      return false;
    }
    entry.count += 1;
    return true;
  }

  function toAdminResponse(content: PortalContent): PortalContent {
    return {
      ...content,
      hasSecret: Boolean(appsScriptSecret),
    };
  }

  const router = express.Router();

  router.get('/portal/public', async (_req: Request, res: Response) => {
    await refreshFromAppsScriptIfStale();
    const payload: PublicPortalPayload = {
      about: portalContent.pages.about,
      protectedNavTitles: {
        lessons: portalContent.pages.lessons.navTitle,
        exercises: portalContent.pages.exercises.navTitle,
        grades: portalContent.pages.grades.navTitle,
        certificates: portalContent.pages.certificates.navTitle,
      },
      totalVerifiedStudents: verifiedStudentIds.size,
    };
    res.json(payload);
  });

  router.post('/student/verify', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`student:${clientIp}`, 30, 60_000)) {
      res.status(429).json({
        error: 'تم تجاوز الحد المسموح من المحاولات. يُرجى الانتظار دقيقة ثم المحاولة مجدداً.',
      });
      return;
    }

    const rawId = typeof req.body?.studentId === 'string' ? req.body.studentId.trim() : '';
    if (!rawId) {
      res.status(400).json({error: 'يُرجى إدخال الرقم الجامعي أولاً.'});
      return;
    }

    const canonicalId = verifiedStudentIds.get(rawId.toLowerCase());
    if (!canonicalId) {
      res.status(403).json({
        error: 'عذراً، الرقم الجامعي غير مسجل في كشوفات الدفعة ١٤٤٨ هجرية، ولا يُسمح بفتح هذا القسم.',
      });
      return;
    }

    const token = signSessionToken({
      role: 'student',
      studentId: canonicalId,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });

    res.json({
      token,
      studentId: canonicalId,
    });
  });

  router.get(
    '/portal/protected',
    requireStudentOrAdmin,
    async (_req: Request, res: Response) => {
      await refreshFromAppsScriptIfStale();
      const payload: ProtectedPortalPayload = {
        pages: {
          lessons: portalContent.pages.lessons,
          exercises: portalContent.pages.exercises,
          grades: portalContent.pages.grades,
          certificates: portalContent.pages.certificates,
        },
      };
      res.json(payload);
    },
  );

  router.post('/admin/login', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`admin:${clientIp}`, 12, 5 * 60_000)) {
      res.status(429).json({
        error: 'تم تجاوز عدد محاولات الدخول المسموحة. يُرجى الانتظار بضع دقائق ثم المحاولة مجدداً.',
      });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode || !verifyAdminPasscode(passcode)) {
      res.status(401).json({error: 'كلمة مرور الإدارة غير صحيحة.'});
      return;
    }

    const token = signSessionToken({
      role: 'admin',
      exp: Date.now() + 4 * 60 * 60 * 1000,
    });

    res.json({token});
  });

  router.get('/admin/portal', requireAdmin, async (_req: Request, res: Response) => {
    await refreshFromAppsScriptIfStale();
    res.json(toAdminResponse(portalContent));
  });

  router.post('/admin/apps-script/pull', requireAdmin, async (req: Request, res: Response) => {
    try {
      const requestedUrl = sanitizeText(req.body?.appsScriptUrl, 500) || portalContent.appsScriptUrl;
      if (!requestedUrl || !isValidAppsScriptUrl(requestedUrl)) {
        res.status(400).json({
          error:
            'رابط Google Apps Script غير صالح. يجب أن يبدأ بـ https://script.google.com/macros/',
        });
        return;
      }

      if (req.body?.clearSecret === true) {
        appsScriptSecret = '';
      } else if (
        typeof req.body?.appsScriptSecret === 'string' &&
        req.body.appsScriptSecret.trim() !== ''
      ) {
        appsScriptSecret = req.body.appsScriptSecret.trim().slice(0, 200);
      }

      const pulled = await pullFromAppsScript(requestedUrl, appsScriptSecret, portalContent);
      portalContent = pulled;
      lastAppsScriptPullAt = Date.now();
      saveStoredData(portalContent);
      res.json(toAdminResponse(portalContent));
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'تعذر الاتصال بـ Google Apps Script.',
      });
    }
  });

  router.put('/admin/portal', requireAdmin, async (req: Request, res: Response) => {
    const incoming = req.body as Record<string, unknown>;
    if (!incoming || typeof incoming !== 'object' || !incoming.pages) {
      res.status(400).json({error: 'بيانات البوابة المرسلة غير صالحة.'});
      return;
    }

    const rawScriptUrl =
      typeof incoming.appsScriptUrl === 'string' ? incoming.appsScriptUrl.trim() : '';
    if (rawScriptUrl && !isValidAppsScriptUrl(rawScriptUrl)) {
      res.status(400).json({
        error:
          'رابط Google Apps Script غير صالح. يجب أن يبدأ بـ https://script.google.com/macros/',
      });
      return;
    }

    if (incoming.clearSecret === true) {
      appsScriptSecret = '';
    } else if (
      typeof incoming.appsScriptSecret === 'string' &&
      incoming.appsScriptSecret.trim() !== ''
    ) {
      appsScriptSecret = incoming.appsScriptSecret.trim().slice(0, 200);
    }

    const rawPages = incoming.pages as Record<string, PageContent>;
    for (const pageId of PAGE_IDS) {
      const pageLinks = rawPages?.[pageId]?.links;
      if (Array.isArray(pageLinks)) {
        for (const link of pageLinks) {
          if (link && typeof link.url === 'string' && link.url.trim() !== '' && !isSafeHttpUrl(link.url)) {
            res.status(400).json({
              error: 'جميع الروابط يجب أن تبدأ بـ https:// أو http:// ولا يُسمح بروابط غير آمنة.',
            });
            return;
          }
        }
      }
      const firqahLinks = rawPages?.[pageId]?.firqahLinks;
      if (Array.isArray(firqahLinks)) {
        for (const f of firqahLinks) {
          if (f && typeof f.url === 'string' && f.url.trim() !== '' && !isSafeHttpUrl(f.url)) {
            res.status(400).json({
              error: 'جميع روابط الفرق الدراسية يجب أن تبدأ بـ https:// أو http://',
            });
            return;
          }
        }
      }
    }

    let nextContent = normalizePortalContent({
      ...incoming,
      appsScriptUrl: rawScriptUrl,
      lastSyncedAt: incoming.lastSyncedAt ?? new Date().toISOString(),
    });

    if (nextContent.appsScriptUrl) {
      try {
        const pushResult = await pushToAppsScript(
          nextContent.appsScriptUrl,
          appsScriptSecret,
          nextContent,
        );
        nextContent = {
          ...nextContent,
          spreadsheetTitle: pushResult.spreadsheetTitle || nextContent.spreadsheetTitle,
          spreadsheetUrl: pushResult.spreadsheetUrl || nextContent.spreadsheetUrl,
          lastSyncedAt: pushResult.updatedAt,
        };
      } catch (err) {
        res.status(502).json({
          error:
            err instanceof Error
              ? err.message
              : 'تعذر حفظ التعديلات في جدول بيانات Google Sheet عبر Apps Script.',
        });
        return;
      }
    }

    portalContent = nextContent;
    lastAppsScriptPullAt = Date.now();
    saveStoredData(portalContent);
    res.json(toAdminResponse(portalContent));
  });

  app.use('/api', router);
  app.use('/.netlify/functions/api', router);

  return app;
}
