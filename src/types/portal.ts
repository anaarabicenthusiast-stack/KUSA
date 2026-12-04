export type PageId = 'about' | 'lessons' | 'exercises' | 'grades' | 'certificates';

export type FirqahId = 'firqah1' | 'firqah2' | 'firqah3' | 'firqah4';

export interface DriveLink {
  id: string;
  title: string;
  url: string;
  description: string;
}

export interface FirqahLink {
  id: FirqahId;
  label: string;
  url: string;
  description: string;
}

export interface PageContent {
  id: PageId;
  navTitle: string;
  heading: string;
  subtitle: string;
  body: string;
  links: DriveLink[];
  firqahLinks?: FirqahLink[];
}

export interface PortalContent {
  pages: Record<PageId, PageContent>;
  appsScriptUrl: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  lastSyncedAt: string | null;
  hasSecret?: boolean;
}

export interface PublicPortalPayload {
  about: PageContent;
  protectedNavTitles: Record<'lessons' | 'exercises' | 'grades' | 'certificates', string>;
  totalVerifiedStudents: number;
}

export interface ProtectedPortalPayload {
  pages: Record<'lessons' | 'exercises' | 'grades' | 'certificates', PageContent>;
}
