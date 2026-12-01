'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  HardDrive,
  History,
  Pencil,
  PlusCircle,
  AlertCircle,
} from 'lucide-react';
import { Feedback } from '@/types/feedback';
import {
  deleteFeedback,
  getStorageMode,
  listFeedbacks,
  updateFeedbackStatus,
} from '@/lib/storage';
import { FeedbackComposer } from '@/components/FeedbackComposer';
import { FeedbackHistory } from '@/components/FeedbackHistory';
import { FeedbackDetailModal } from '@/components/FeedbackDetailModal';
import { ImageLightbox } from '@/components/ImageLightbox';
import { SetupModal } from '@/components/SetupModal';

type ActiveTab = 'create' | 'history';

interface ToastState {
  id: number;
  message: string;
  type: 'success' | 'error';
}

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('create');
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFeedbackId, setSelectedFeedbackId] = useState<string | null>(
    null
  );
  const [editingFeedback, setEditingFeedback] = useState<Feedback | null>(null);
  const [previewImage, setPreviewImage] = useState<{
    url: string;
    name: string;
  } | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const storageMode = getStorageMode();
  const openCount = feedbacks.filter((f) => f.status === 'open').length;

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' = 'success') => {
      const id = Date.now();
      setToast({ id, message, type });
      setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3200);
    },
    []
  );

  const loadFeedbacks = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listFeedbacks();
      setFeedbacks(data);
    } catch (err) {
      console.error(err);
      showToast(
        err instanceof Error ? err.message : 'Không thể tải danh sách feedback',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadFeedbacks();
  }, [loadFeedbacks]);

  const handleCreated = (newFeedback: Feedback) => {
    setFeedbacks((prev) => [newFeedback, ...prev]);
    setActiveTab('history');
    setSelectedFeedbackId(newFeedback.id);
  };

  const handleStartEdit = (fb: Feedback) => {
    setSelectedFeedbackId(null);
    setEditingFeedback(fb);
    setActiveTab('create');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleUpdated = (updatedFeedback: Feedback) => {
    setFeedbacks((prev) =>
      prev.map((item) =>
        item.id === updatedFeedback.id ? updatedFeedback : item
      )
    );
    setEditingFeedback(null);
    setActiveTab('history');
    setSelectedFeedbackId(updatedFeedback.id);
  };

  const handleCancelEdit = () => {
    setEditingFeedback(null);
    setActiveTab('history');
  };

  const handleToggleStatus = async (fb: Feedback) => {
    const nextStatus = fb.status === 'done' ? 'open' : 'done';
    try {
      await updateFeedbackStatus(fb.id, nextStatus);
      setFeedbacks((prev) =>
        prev.map((item) =>
          item.id === fb.id ? { ...item, status: nextStatus } : item
        )
      );
      showToast(
        nextStatus === 'done'
          ? 'Đã đánh dấu Done'
          : 'Đã chuyển lại trạng thái Open'
      );
    } catch (err) {
      console.error(err);
      showToast('Không thể cập nhật trạng thái', 'error');
    }
  };

  const handleDelete = async (fb: Feedback) => {
    try {
      await deleteFeedback(fb);
      setFeedbacks((prev) => prev.filter((item) => item.id !== fb.id));
      if (selectedFeedbackId === fb.id) setSelectedFeedbackId(null);
      showToast('Đã xóa feedback');
    } catch (err) {
      console.error(err);
      showToast('Không thể xóa feedback', 'error');
    }
  };

  const selectedFeedback =
    feedbacks.find((f) => f.id === selectedFeedbackId) || null;

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900">
      {/* Top Minimalist Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-xs font-bold tracking-tight text-white">
              W
            </div>
            <div>
              <h1 className="text-sm font-semibold leading-none text-zinc-900">
                Wiszy Feedback
              </h1>
              <p className="mt-0.5 text-[11px] text-zinc-500">
                Ghi nhận lỗi & xuất báo cáo cho AI Dev
              </p>
            </div>
          </div>

          {/* Storage Mode Pill */}
          {storageMode === 'supabase' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
              <Cloud className="h-3 w-3" />
              Cloud DB
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setSetupOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-600 transition hover:border-zinc-400 hover:text-zinc-900"
              title="Nhấn để xem hướng dẫn kết nối Supabase Cloud DB"
            >
              <HardDrive className="h-3 w-3" />
              Local Mode • Kết nối Cloud
            </button>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-4xl gap-1 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => {
              if (activeTab === 'history' && editingFeedback) {
                setEditingFeedback(null);
              }
              setActiveTab('create');
            }}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-medium transition ${
              activeTab === 'create'
                ? 'border-zinc-900 text-zinc-900'
                : 'border-transparent text-zinc-500 hover:text-zinc-800'
            }`}
          >
            {editingFeedback && activeTab === 'create' ? (
              <>
                <Pencil className="h-3.5 w-3.5" />
                Đang chỉnh sửa
              </>
            ) : (
              <>
                <PlusCircle className="h-3.5 w-3.5" />
                Tạo Feedback mới
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingFeedback(null);
              setActiveTab('history');
            }}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-medium transition ${
              activeTab === 'history'
                ? 'border-zinc-900 text-zinc-900'
                : 'border-transparent text-zinc-500 hover:text-zinc-800'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Lịch sử & Trạng thái
            {openCount > 0 && (
              <span className="rounded-full bg-zinc-900 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                {openCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        {activeTab === 'create' ? (
          <FeedbackComposer
            key={editingFeedback?.id ?? 'new'}
            editingFeedback={editingFeedback}
            onCreated={handleCreated}
            onUpdated={handleUpdated}
            onCancelEdit={handleCancelEdit}
            onPreviewImage={(url, name) => setPreviewImage({ url, name })}
            onNotify={showToast}
          />
        ) : (
          <FeedbackHistory
            feedbacks={feedbacks}
            loading={loading}
            onSelect={(fb) => setSelectedFeedbackId(fb.id)}
            onEdit={handleStartEdit}
            onToggleStatus={handleToggleStatus}
            onDelete={handleDelete}
            onNotify={showToast}
            onCreateNew={() => {
              setEditingFeedback(null);
              setActiveTab('create');
            }}
          />
        )}
      </main>

      {/* Modals */}
      <FeedbackDetailModal
        feedback={selectedFeedback}
        onClose={() => setSelectedFeedbackId(null)}
        onEdit={handleStartEdit}
        onToggleStatus={handleToggleStatus}
        onDelete={handleDelete}
        onPreviewImage={(url, name) => setPreviewImage({ url, name })}
        onNotify={showToast}
      />

      <ImageLightbox
        src={previewImage?.url || null}
        alt={previewImage?.name}
        onClose={() => setPreviewImage(null)}
      />

      <SetupModal open={setupOpen} onClose={() => setSetupOpen(false)} />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-900 px-4 py-2.5 text-xs font-medium text-white shadow-xl">
          {toast.type === 'error' ? (
            <AlertCircle className="h-4 w-4 text-red-400" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          )}
          {toast.message}
        </div>
      )}
    </div>
  );
}
