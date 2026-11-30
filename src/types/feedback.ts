export type FeedbackStatus = 'open' | 'done';

export type FeedbackPriority = 'low' | 'medium' | 'high';

export interface IssueImage {
  id: string;
  url: string;
  name: string;
  storagePath?: string;
}

export interface FeedbackIssue {
  id: string;
  orderIndex: number;
  description: string;
  images: IssueImage[];
}

export interface Feedback {
  id: string;
  title: string;
  module: string;
  priority: FeedbackPriority;
  status: FeedbackStatus;
  createdAt: string;
  updatedAt: string;
  issues: FeedbackIssue[];
}

export interface DraftIssueImage {
  id: string;
  file?: File;
  previewUrl: string;
  name: string;
  existingUrl?: string;
  storagePath?: string;
}

export interface DraftIssue {
  id: string;
  description: string;
  images: DraftIssueImage[];
}

export const MODULE_OPTIONS = [
  'Web Học Sinh',
  'Web Giáo Viên',
  'Trang chủ Wiszy',
  'Hệ thống / Backend',
  'UI / UX',
  'Khác',
] as const;

export const PRIORITY_LABELS: Record<FeedbackPriority, string> = {
  low: 'Thấp',
  medium: 'Trung bình',
  high: 'Cao',
};
