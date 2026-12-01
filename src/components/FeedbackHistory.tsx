'use client';

import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  FileDown,
  FileText,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Search,
  Trash2,
  Eye,
  Inbox,
} from 'lucide-react';
import { Feedback, PRIORITY_LABELS } from '@/types/feedback';
import { exportFeedbackToPdf, exportFeedbackToWord } from '@/lib/export';

interface FeedbackHistoryProps {
  feedbacks: Feedback[];
  loading: boolean;
  onSelect: (feedback: Feedback) => void;
  onEdit: (feedback: Feedback) => void;
  onToggleStatus: (feedback: Feedback) => Promise<void>;
  onDelete: (feedback: Feedback) => Promise<void>;
  onNotify: (message: string, type?: 'success' | 'error') => void;
  onCreateNew: () => void;
}

type FilterStatus = 'all' | 'open' | 'done';

function formatShortDate(iso: string): string {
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

export function FeedbackHistory({
  feedbacks,
  loading,
  onSelect,
  onEdit,
  onToggleStatus,
  onDelete,
  onNotify,
  onCreateNew,
}: FeedbackHistoryProps) {
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [exportingKey, setExportingKey] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = feedbacks.length;
    const done = feedbacks.filter((f) => f.status === 'done').length;
    const open = total - done;
    return { total, open, done };
  }, [feedbacks]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return feedbacks.filter((item) => {
      if (filter !== 'all' && item.status !== filter) return false;
      if (!q) return true;
      const inTitle = item.title.toLowerCase().includes(q);
      const inModule = item.module.toLowerCase().includes(q);
      const inIssues = item.issues.some((i) =>
        i.description.toLowerCase().includes(q)
      );
      return inTitle || inModule || inIssues;
    });
  }, [feedbacks, filter, search]);

  const handleToggle = async (fb: Feedback) => {
    setBusyId(fb.id);
    try {
      await onToggleStatus(fb);
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickExport = async (fb: Feedback, format: 'word' | 'pdf') => {
    const key = `${fb.id}-${format}`;
    setExportingKey(key);
    try {
      if (format === 'word') {
        await exportFeedbackToWord(fb);
        onNotify('Đã xuất file Word (.docx)');
      } else {
        await exportFeedbackToPdf(fb);
        onNotify('Đã xuất file PDF (.pdf)');
      }
    } catch (err) {
      console.error(err);
      onNotify(`Xuất file ${format.toUpperCase()} thất bại`, 'error');
    } finally {
      setExportingKey(null);
    }
  };

  const handleQuickDelete = async (fb: Feedback) => {
    if (!window.confirm(`Xóa feedback "${fb.title}"?`)) return;
    setBusyId(fb.id);
    try {
      await onDelete(fb);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Minimalist Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3.5">
          <p className="text-xs text-zinc-500">Tổng feedback</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
            {stats.total}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3.5">
          <p className="text-xs text-zinc-500">Chưa xong</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
            {stats.open}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3.5">
          <p className="text-xs text-zinc-500">Đã Done</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-emerald-600">
            {stats.done}
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-1">
          {(
            [
              { id: 'all', label: `Tất cả (${stats.total})` },
              { id: 'open', label: `Chưa xong (${stats.open})` },
              { id: 'done', label: `Done (${stats.done})` },
            ] as { id: FilterStatus; label: string }[]
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-zinc-900 text-white'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tiêu đề hoặc mô tả lỗi..."
            className="w-full rounded-xl border border-zinc-200 bg-white py-2 pl-9 pr-3 text-xs text-zinc-800 placeholder:text-zinc-400 transition focus:border-zinc-900 focus:outline-none"
          />
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-200 bg-white py-16 text-zinc-400">
          <Loader2 className="h-5 w-5 animate-spin" />
          <p className="mt-2 text-xs">Đang tải lịch sử feedback...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-200 bg-white py-16 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-100 text-zinc-400">
            <Inbox className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-medium text-zinc-800">
            {feedbacks.length === 0
              ? 'Chưa có feedback nào được lưu'
              : 'Không tìm thấy feedback phù hợp'}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {feedbacks.length === 0
              ? 'Tạo feedback đầu tiên để ghi nhận lỗi và xuất file gửi AI Dev.'
              : 'Thử đổi bộ lọc trạng thái hoặc từ khóa tìm kiếm.'}
          </p>
          {feedbacks.length === 0 && (
            <button
              type="button"
              onClick={onCreateNew}
              className="mt-4 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800"
            >
              Tạo Feedback mới
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((fb) => {
            const isDone = fb.status === 'done';
            const totalImgs = fb.issues.reduce(
              (acc, i) => acc + i.images.length,
              0
            );
            const isBusy = busyId === fb.id;

            return (
              <div
                key={fb.id}
                className={`group rounded-2xl border bg-white p-4 transition hover:border-zinc-300 ${
                  isDone ? 'border-zinc-200/70 bg-zinc-50/40' : 'border-zinc-200'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  {/* Left: status toggle + info */}
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <button
                      type="button"
                      onClick={() => handleToggle(fb)}
                      disabled={isBusy}
                      title={isDone ? 'Chuyển lại Chưa xong' : 'Đánh dấu Done'}
                      className={`mt-0.5 flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                        isDone
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 hover:text-zinc-900'
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : isDone ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Circle className="h-3.5 w-3.5 text-zinc-400" />
                      )}
                      {isDone ? 'Done' : 'Open'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelect(fb)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <h3
                        className={`truncate text-sm font-semibold transition group-hover:text-zinc-950 ${
                          isDone ? 'text-zinc-500 line-through' : 'text-zinc-900'
                        }`}
                      >
                        {fb.title}
                      </h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-500">
                        <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                          {fb.module}
                        </span>
                        <span>Ưu tiên: {PRIORITY_LABELS[fb.priority]}</span>
                        <span>• {fb.issues.length} lỗi</span>
                        {totalImgs > 0 && (
                          <span className="inline-flex items-center gap-1">
                            • <ImageIcon className="h-3 w-3" /> {totalImgs}
                          </span>
                        )}
                        <span className="text-zinc-400">
                          • {formatShortDate(fb.createdAt)}
                        </span>
                      </div>
                    </button>
                  </div>

                  {/* Right: quick actions */}
                  <div className="flex shrink-0 items-center gap-1.5 pl-9 sm:pl-0">
                    <button
                      type="button"
                      onClick={() => onSelect(fb)}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-400 hover:bg-zinc-50"
                      title="Xem chi tiết"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Xem
                    </button>

                    <button
                      type="button"
                      onClick={() => onEdit(fb)}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-400 hover:bg-zinc-50"
                      title="Chỉnh sửa feedback"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Sửa
                    </button>

                    <button
                      type="button"
                      onClick={() => handleQuickExport(fb, 'word')}
                      disabled={exportingKey !== null}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-400 hover:bg-zinc-50 disabled:opacity-50"
                      title="Xuất Word (.docx)"
                    >
                      {exportingKey === `${fb.id}-word` ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <FileText className="h-3.5 w-3.5" />
                      )}
                      Word
                    </button>

                    <button
                      type="button"
                      onClick={() => handleQuickExport(fb, 'pdf')}
                      disabled={exportingKey !== null}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-400 hover:bg-zinc-50 disabled:opacity-50"
                      title="Xuất PDF (.pdf)"
                    >
                      {exportingKey === `${fb.id}-pdf` ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <FileDown className="h-3.5 w-3.5" />
                      )}
                      PDF
                    </button>

                    <button
                      type="button"
                      onClick={() => handleQuickDelete(fb)}
                      disabled={isBusy}
                      className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                      title="Xóa feedback"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
