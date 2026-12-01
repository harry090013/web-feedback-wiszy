'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Copy,
  FileDown,
  FileText,
  Pencil,
  Trash2,
  X,
  Check,
  Loader2,
} from 'lucide-react';
import { Feedback, PRIORITY_LABELS } from '@/types/feedback';
import {
  buildAiMarkdown,
  exportFeedbackToPdf,
  exportFeedbackToWord,
} from '@/lib/export';

interface FeedbackDetailModalProps {
  feedback: Feedback | null;
  onClose: () => void;
  onEdit: (feedback: Feedback) => void;
  onToggleStatus: (feedback: Feedback) => Promise<void>;
  onDelete: (feedback: Feedback) => Promise<void>;
  onPreviewImage: (url: string, name: string) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function FeedbackDetailModal({
  feedback,
  onClose,
  onEdit,
  onToggleStatus,
  onDelete,
  onPreviewImage,
  onNotify,
}: FeedbackDetailModalProps) {
  const [exporting, setExporting] = useState<'word' | 'pdf' | null>(null);
  const [copied, setCopied] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!feedback) return null;

  const isDone = feedback.status === 'done';

  const handleExportWord = async () => {
    setExporting('word');
    try {
      await exportFeedbackToWord(feedback);
      onNotify('Đã xuất file Word (.docx)');
    } catch (err) {
      console.error(err);
      onNotify('Xuất file Word thất bại', 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleExportPdf = async () => {
    setExporting('pdf');
    try {
      await exportFeedbackToPdf(feedback);
      onNotify('Đã xuất file PDF (.pdf)');
    } catch (err) {
      console.error(err);
      onNotify('Xuất file PDF thất bại', 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(buildAiMarkdown(feedback));
      setCopied(true);
      onNotify('Đã copy Markdown cho AI Dev');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Không thể copy vào clipboard', 'error');
    }
  };

  const handleStatusClick = async () => {
    setToggling(true);
    try {
      await onToggleStatus(feedback);
    } finally {
      setToggling(false);
    }
  };

  const handleDeleteClick = async () => {
    if (!window.confirm('Bạn có chắc muốn xóa feedback này không?')) return;
    setDeleting(true);
    try {
      await onDelete(feedback);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/50 p-3 sm:p-6 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-100 px-6 py-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleStatusClick}
                disabled={toggling}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                  isDone
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    : 'border-zinc-200 bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                }`}
              >
                {toggling ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : isDone ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Circle className="h-3.5 w-3.5 text-zinc-400" />
                )}
                {isDone ? 'Done (Đã fix)' : 'Chưa xong — bấm để Done'}
              </button>

              <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs text-zinc-600">
                {feedback.module}
              </span>

              <span className="rounded-full border border-zinc-200 px-2.5 py-1 text-xs text-zinc-600">
                Ưu tiên: {PRIORITY_LABELS[feedback.priority]}
              </span>
            </div>

            <h2 className="mt-2.5 text-lg font-semibold leading-snug text-zinc-900">
              {feedback.title}
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Tạo lúc {formatDateTime(feedback.createdAt)} • {feedback.issues.length} lỗi
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {feedback.issues.map((issue, idx) => (
            <div
              key={issue.id}
              className="rounded-xl border border-zinc-200 bg-zinc-50/40 p-4"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center rounded-md bg-zinc-900 px-2 py-0.5 text-xs font-medium text-white">
                  Lỗi #{idx + 1}
                </span>
                {issue.images.length > 0 && (
                  <span className="text-xs text-zinc-400">
                    {issue.images.length} ảnh đính kèm
                  </span>
                )}
              </div>

              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-zinc-800">
                {issue.description || '(Chưa có mô tả)'}
              </p>

              {issue.images.length > 0 && (
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {issue.images.map((img) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => onPreviewImage(img.url, img.name)}
                      className="group relative overflow-hidden rounded-lg border border-zinc-200 bg-white text-left transition hover:border-zinc-400"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.url}
                        alt={img.name}
                        className="h-32 w-full object-cover transition duration-200 group-hover:scale-[1.02]"
                      />
                      <div className="truncate border-t border-zinc-100 px-2 py-1 text-[11px] text-zinc-500">
                        {img.name}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 bg-zinc-50/60 px-6 py-3.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onEdit(feedback)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition hover:border-zinc-400 hover:bg-zinc-50"
            >
              <Pencil className="h-3.5 w-3.5" />
              Sửa
            </button>

            <button
              type="button"
              onClick={handleDeleteClick}
              disabled={deleting}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
            >
              {deleting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              Xóa
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? 'Đã copy' : 'Copy cho AI'}
            </button>

            <button
              type="button"
              onClick={handleExportWord}
              disabled={exporting !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition hover:border-zinc-300 hover:bg-zinc-50 disabled:opacity-50"
            >
              {exporting === 'word' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )}
              Xuất Word (.docx)
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exporting !== null}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50"
            >
              {exporting === 'pdf' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileDown className="h-3.5 w-3.5" />
              )}
              Xuất PDF (.pdf)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
