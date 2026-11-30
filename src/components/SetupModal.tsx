'use client';

import { X, Database, CheckCircle2 } from 'lucide-react';

interface SetupModalProps {
  open: boolean;
  onClose: () => void;
}

export function SetupModal({ open, onClose }: SetupModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-100 text-zinc-800">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-zinc-900">
                Kết nối Database Online (Supabase)
              </h3>
              <p className="text-xs text-zinc-500">
                Hiện tại app đang chạy Local Mode trên trình duyệt để bạn dùng thử ngay.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-3.5 text-sm text-zinc-700">
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5">
            <p className="font-medium text-zinc-900">
              Bước 1: Tạo project miễn phí trên Supabase
            </p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-600">
              Truy cập <span className="font-medium text-zinc-800">supabase.com</span> → New Project → mở{' '}
              <span className="font-medium text-zinc-800">SQL Editor</span> và chạy toàn bộ nội dung file{' '}
              <code className="rounded bg-zinc-200/70 px-1.5 py-0.5 text-[11px]">
                supabase/schema.sql
              </code>{' '}
              để tạo bảng + bucket lưu ảnh.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5">
            <p className="font-medium text-zinc-900">
              Bước 2: Thêm biến môi trường vào Vercel (hoặc .env.local)
            </p>
            <pre className="mt-2 overflow-x-auto rounded-lg bg-zinc-900 p-2.5 text-[11px] leading-relaxed text-zinc-100">
{`NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGc...`}
            </pre>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              Sau khi cấu hình và deploy lên Vercel, trạng thái góc trên sẽ tự động chuyển sang{' '}
              <strong>Cloud DB</strong> — mọi feedback và ảnh đính kèm sẽ lưu trực tuyến vĩnh viễn.
            </span>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
}
