'use client';

import { useState, useRef, ClipboardEvent, DragEvent } from 'react';
import {
  FileDown,
  FileText,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
  RotateCcw,
} from 'lucide-react';
import {
  DraftIssue,
  DraftIssueImage,
  Feedback,
  FeedbackPriority,
  MODULE_OPTIONS,
  PRIORITY_LABELS,
} from '@/types/feedback';
import { createFeedback, updateFeedback } from '@/lib/storage';
import {
  ExportableFeedback,
  exportFeedbackToPdf,
  exportFeedbackToWord,
} from '@/lib/export';

interface FeedbackComposerProps {
  editingFeedback?: Feedback | null;
  onCreated: (feedback: Feedback) => void;
  onUpdated?: (feedback: Feedback) => void;
  onCancelEdit?: () => void;
  onPreviewImage: (url: string, name: string) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createEmptyIssue(initialId?: string): DraftIssue {
  return {
    id: initialId ?? makeId(),
    description: '',
    images: [],
  };
}

function feedbackToDraftIssues(feedback: Feedback): DraftIssue[] {
  if (!feedback.issues || feedback.issues.length === 0) {
    return [createEmptyIssue('initial-issue-1')];
  }
  return feedback.issues.map((issue) => ({
    id: issue.id,
    description: issue.description,
    images: issue.images.map((img) => ({
      id: img.id,
      previewUrl: img.url,
      existingUrl: img.url,
      name: img.name,
      storagePath: img.storagePath,
    })),
  }));
}

export function FeedbackComposer({
  editingFeedback = null,
  onCreated,
  onUpdated,
  onCancelEdit,
  onPreviewImage,
  onNotify,
}: FeedbackComposerProps) {
  const isEditing = Boolean(editingFeedback);

  const [title, setTitle] = useState(editingFeedback?.title ?? '');
  const [moduleName, setModuleName] = useState<string>(
    editingFeedback?.module ?? MODULE_OPTIONS[0]
  );
  const [priority, setPriority] = useState<FeedbackPriority>(
    editingFeedback?.priority ?? 'medium'
  );
  const [issues, setIssues] = useState<DraftIssue[]>(() =>
    editingFeedback
      ? feedbackToDraftIssues(editingFeedback)
      : [createEmptyIssue('initial-issue-1')]
  );
  const [dragOverIssueId, setDragOverIssueId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState<'word' | 'pdf' | null>(null);

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const totalImages = issues.reduce((acc, item) => acc + item.images.length, 0);

  const addFilesToIssue = (issueId: string, files: FileList | File[]) => {
    const fileArray = Array.from(files).filter((f) =>
      f.type.startsWith('image/')
    );
    if (fileArray.length === 0) {
      onNotify('Chỉ hỗ trợ đính kèm tệp hình ảnh (PNG, JPG, WebP...)', 'error');
      return;
    }

    const newImages: DraftIssueImage[] = fileArray.map((file, idx) => ({
      id: makeId(),
      file,
      previewUrl: URL.createObjectURL(file),
      name:
        file.name && file.name !== 'image.png'
          ? file.name
          : `screenshot-${Date.now()}-${idx + 1}.png`,
    }));

    setIssues((prev) =>
      prev.map((issue) =>
        issue.id === issueId
          ? { ...issue, images: [...issue.images, ...newImages] }
          : issue
      )
    );
  };

  const handlePasteOnIssue = (
    issueId: string,
    e: ClipboardEvent<HTMLTextAreaElement | HTMLDivElement>
  ) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imageFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) imageFiles.push(file);
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      addFilesToIssue(issueId, imageFiles);
      onNotify(`Đã dán ${imageFiles.length} ảnh chụp màn hình`);
    }
  };

  const handleDropOnIssue = (issueId: string, e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOverIssueId(null);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFilesToIssue(issueId, e.dataTransfer.files);
    }
  };

  const removeImageFromIssue = (issueId: string, imageId: string) => {
    setIssues((prev) =>
      prev.map((issue) => {
        if (issue.id !== issueId) return issue;
        const target = issue.images.find((img) => img.id === imageId);
        if (target?.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(target.previewUrl);
        }
        return {
          ...issue,
          images: issue.images.filter((img) => img.id !== imageId),
        };
      })
    );
  };

  const updateIssueDescription = (issueId: string, description: string) => {
    setIssues((prev) =>
      prev.map((issue) =>
        issue.id === issueId ? { ...issue, description } : issue
      )
    );
  };

  const addIssue = () => {
    setIssues((prev) => [...prev, createEmptyIssue()]);
  };

  const removeIssue = (issueId: string) => {
    setIssues((prev) => {
      if (prev.length <= 1) return prev;
      const target = prev.find((i) => i.id === issueId);
      target?.images.forEach((img) => {
        if (img.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(img.previewUrl);
        }
      });
      return prev.filter((i) => i.id !== issueId);
    });
  };

  const resetForm = () => {
    issues.forEach((issue) => {
      issue.images.forEach((img) => {
        if (img.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(img.previewUrl);
        }
      });
    });
    setTitle('');
    setModuleName(MODULE_OPTIONS[0]);
    setPriority('medium');
    setIssues([createEmptyIssue()]);
  };

  const validateDraft = (): boolean => {
    if (!title.trim()) {
      onNotify('Vui lòng nhập tiêu đề lỗi chung', 'error');
      return false;
    }
    const hasValidIssue = issues.some(
      (item) => item.description.trim().length > 0 || item.images.length > 0
    );
    if (!hasValidIssue) {
      onNotify('Vui lòng nhập mô tả hoặc đính kèm ít nhất 1 ảnh cho lỗi', 'error');
      return false;
    }
    return true;
  };

  const buildExportableDraft = (): ExportableFeedback => ({
    title: title.trim() || 'Báo cáo lỗi Wiszy',
    module: moduleName,
    priority,
    status: editingFeedback?.status ?? 'open',
    createdAt: editingFeedback?.createdAt ?? new Date().toISOString(),
    issues: issues
      .filter((i) => i.description.trim() || i.images.length > 0)
      .map((i) => ({
        description: i.description.trim(),
        images: i.images.map((img) => ({
          url: img.previewUrl,
          name: img.name,
        })),
      })),
  });

  const handleSave = async () => {
    if (!validateDraft()) return;
    setSaving(true);
    try {
      const cleanedIssues = issues.filter(
        (item) => item.description.trim().length > 0 || item.images.length > 0
      );
      if (editingFeedback) {
        const updated = await updateFeedback(editingFeedback, {
          title: title.trim(),
          module: moduleName,
          priority,
          issues: cleanedIssues,
        });
        onUpdated?.(updated);
        onNotify('Đã cập nhật feedback thành công');
      } else {
        const saved = await createFeedback({
          title: title.trim(),
          module: moduleName,
          priority,
          issues: cleanedIssues,
        });
        onCreated(saved);
        resetForm();
        onNotify('Đã lưu feedback thành công');
      }
    } catch (err) {
      console.error(err);
      onNotify(
        err instanceof Error ? err.message : 'Lưu feedback thất bại',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (format: 'word' | 'pdf') => {
    if (!validateDraft()) return;
    setExporting(format);
    try {
      const payload = buildExportableDraft();
      if (format === 'word') {
        await exportFeedbackToWord(payload);
        onNotify('Đã xuất file Word (.docx)');
      } else {
        await exportFeedbackToPdf(payload);
        onNotify('Đã xuất file PDF (.pdf)');
      }
    } catch (err) {
      console.error(err);
      onNotify(`Xuất file ${format.toUpperCase()} thất bại`, 'error');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Edit Mode Banner */}
      {isEditing && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-300 bg-zinc-100/80 px-5 py-3">
          <div className="flex items-center gap-2.5 text-xs text-zinc-800">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-zinc-900 text-white">
              <Pencil className="h-3 w-3" />
            </span>
            <div>
              <p className="font-semibold text-zinc-900">
                Đang chỉnh sửa feedback đã lưu
              </p>
              <p className="text-[11px] text-zinc-500">
                Bạn có thể sửa tiêu đề, thêm/bớt lỗi hoặc cập nhật hình ảnh đính kèm.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancelEdit}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-400 hover:bg-zinc-50"
          >
            <X className="h-3.5 w-3.5" />
            Hủy chỉnh sửa
          </button>
        </div>
      )}

      {/* General Info Card */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
        <div className="space-y-4">
          <div>
            <label
              htmlFor="feedback-title"
              className="block text-xs font-medium uppercase tracking-wider text-zinc-500"
            >
              Tiêu đề lỗi chung <span className="text-zinc-400">*</span>
            </label>
            <input
              id="feedback-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Lỗi giao diện trang làm bài tập học sinh - 30/11"
              className="mt-2 w-full rounded-xl border border-zinc-200 bg-zinc-50/40 px-4 py-3 text-base font-medium text-zinc-900 placeholder:font-normal placeholder:text-zinc-400 transition focus:border-zinc-900 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="feedback-module"
                className="block text-xs font-medium text-zinc-500"
              >
                Khu vực / Module
              </label>
              <select
                id="feedback-module"
                value={moduleName}
                onChange={(e) => setModuleName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-800 transition focus:border-zinc-900 focus:outline-none"
              >
                {MODULE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-zinc-500">
                Mức độ ưu tiên
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(['low', 'medium', 'high'] as FeedbackPriority[]).map((level) => {
                  const active = priority === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setPriority(level)}
                      className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                        active
                          ? 'border-zinc-900 bg-zinc-900 text-white'
                          : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50'
                      }`}
                    >
                      {PRIORITY_LABELS[level]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Issues List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">
              Danh sách các lỗi chi tiết ({issues.length})
            </h2>
            <p className="text-xs text-zinc-500">
              Mẹo: Bạn có thể nhấn <kbd className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-zinc-700">Ctrl + V</kbd> để dán ảnh chụp màn hình trực tiếp vào từng lỗi.
            </p>
          </div>
        </div>

        {issues.map((issue, idx) => {
          const isDragOver = dragOverIssueId === issue.id;
          return (
            <div
              key={issue.id}
              onPaste={(e) => handlePasteOnIssue(issue.id, e)}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverIssueId(issue.id);
              }}
              onDragLeave={() => setDragOverIssueId(null)}
              onDrop={(e) => handleDropOnIssue(issue.id, e)}
              className={`rounded-2xl border bg-white p-5 transition ${
                isDragOver
                  ? 'border-zinc-900 ring-2 ring-zinc-900/10'
                  : 'border-zinc-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 items-center rounded-md bg-zinc-900 px-2.5 text-xs font-semibold text-white">
                    Lỗi #{idx + 1}
                  </span>
                  {issue.images.length > 0 && (
                    <span className="text-xs text-zinc-400">
                      • {issue.images.length} ảnh
                    </span>
                  )}
                </div>

                {issues.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeIssue(issue.id)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-zinc-400 transition hover:bg-red-50 hover:text-red-600"
                    title="Xóa lỗi này"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa lỗi
                  </button>
                )}
              </div>

              <div className="mt-3.5">
                <textarea
                  rows={3}
                  value={issue.description}
                  onChange={(e) =>
                    updateIssueDescription(issue.id, e.target.value)
                  }
                  placeholder="Mô tả chi tiết lỗi, bước tái hiện hoặc điều cần tối ưu cho AI Dev..."
                  className="w-full resize-y rounded-xl border border-zinc-200 bg-zinc-50/40 px-3.5 py-2.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 transition focus:border-zinc-900 focus:bg-white focus:outline-none"
                />
              </div>

              {/* Attached Images */}
              <div className="mt-3.5">
                <input
                  ref={(el) => {
                    fileInputRefs.current[issue.id] = el;
                  }}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      addFilesToIssue(issue.id, e.target.files);
                      e.target.value = '';
                    }
                  }}
                />

                {issue.images.length > 0 && (
                  <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {issue.images.map((img) => (
                      <div
                        key={img.id}
                        className="group relative overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50"
                      >
                        <button
                          type="button"
                          onClick={() => onPreviewImage(img.previewUrl, img.name)}
                          className="block w-full"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img.previewUrl}
                            alt={img.name}
                            className="h-24 w-full object-cover transition duration-200 group-hover:scale-[1.03]"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeImageFromIssue(issue.id, img.id)}
                          className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-zinc-900/75 text-white opacity-90 transition hover:bg-zinc-900"
                          aria-label="Gỡ ảnh"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                        <p className="truncate border-t border-zinc-100 bg-white px-2 py-1 text-[11px] text-zinc-500">
                          {img.name}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRefs.current[issue.id]?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 bg-zinc-50/50 px-4 py-3 text-xs font-medium text-zinc-600 transition hover:border-zinc-500 hover:bg-zinc-100/60 hover:text-zinc-900"
                >
                  <ImagePlus className="h-4 w-4 text-zinc-400" />
                  Chọn ảnh, kéo thả vào đây, hoặc nhấn Ctrl + V để dán ảnh
                </button>
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={addIssue}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-300 bg-white py-3.5 text-sm font-medium text-zinc-700 transition hover:border-zinc-900 hover:text-zinc-950"
        >
          <Plus className="h-4 w-4" />
          Thêm lỗi mới vào feedback này
        </button>
      </section>

      {/* Action Bar */}
      <section className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white/95 px-5 py-3.5 shadow-lg shadow-zinc-900/5 backdrop-blur-md">
        <div className="flex items-center gap-3 text-xs text-zinc-500">
          <span>
            <strong className="font-semibold text-zinc-900">{issues.length}</strong> lỗi •{' '}
            <strong className="font-semibold text-zinc-900">{totalImages}</strong> ảnh
          </span>
          {!isEditing &&
            (title || totalImages > 0 || issues.some((i) => i.description)) && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-zinc-400 transition hover:text-zinc-700"
              >
                <RotateCcw className="h-3 w-3" />
                Làm mới
              </button>
            )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isEditing && (
            <button
              type="button"
              onClick={onCancelEdit}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-600 transition hover:border-zinc-400 hover:bg-zinc-50 disabled:opacity-50"
            >
              Hủy
            </button>
          )}

          <button
            type="button"
            onClick={() => handleExport('word')}
            disabled={exporting !== null || saving}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition hover:border-zinc-400 hover:bg-zinc-50 disabled:opacity-50"
          >
            {exporting === 'word' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileText className="h-3.5 w-3.5" />
            )}
            Xuất Word
          </button>

          <button
            type="button"
            onClick={() => handleExport('pdf')}
            disabled={exporting !== null || saving}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition hover:border-zinc-400 hover:bg-zinc-50 disabled:opacity-50"
          >
            {exporting === 'pdf' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileDown className="h-3.5 w-3.5" />
            )}
            Xuất PDF
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || exporting !== null}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            {saving
              ? 'Đang lưu...'
              : isEditing
                ? 'Lưu thay đổi'
                : 'Lưu Feedback'}
          </button>
        </div>
      </section>
    </div>
  );
}
