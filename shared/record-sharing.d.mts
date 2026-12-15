export const SHARE_LIMITS: {
  readonly maxMessageLength: number;
  readonly maxActivities: number;
  readonly maxDefects: number;
  readonly maxRecommendations: number;
  readonly maxChecklistItems: number;
  readonly maxLineLength: number;
};

export type ShareOptions = {
  projectName?: string;
  appUrl?: string;
};

export type ShareSignOff = {
  reviewerName: string;
  reviewerRole: string;
  decision: "approved" | "approved-with-comments" | "returned";
  comment: string;
  reviewedOn: string;
};

export type SharePhotoReport = {
  date: string;
  location: string;
  weather: string;
  preparedBy?: string;
  activities: string[];
  defects: Array<{
    description: string;
    severity: "low" | "medium" | "high" | "unassessed";
    photoRefs: string[];
  }>;
  referencedPhotos?: string[];
  recommendations: string[];
  review?: {
    state: "draft" | "in-review" | "reviewed";
    signOff: ShareSignOff | null;
  };
};

export type ShareChecklistItem = {
  title: string;
  notes?: string;
  status: "not-checked" | "suggested-complete" | "verified-complete" | "needs-action";
  photos?: string[];
};

export type ShareChecklistInput = {
  checklistName: string;
  date?: string;
  site?: string;
  items: ShareChecklistItem[];
};

export function buildPhotoReportShareText(report: SharePhotoReport, options?: ShareOptions): string;
export function buildChecklistShareText(input: ShareChecklistInput, options?: ShareOptions): string;
export function buildWhatsAppShareUrl(text: string): string;
