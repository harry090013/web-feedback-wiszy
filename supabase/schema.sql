-- ============================================================
-- Wiszy Feedback — Supabase PostgreSQL + Storage Schema
-- Chạy toàn bộ file này trong Supabase Dashboard -> SQL Editor
-- ============================================================

-- 1. Bảng lưu Feedback tổng (tiêu đề chung, trạng thái, phân loại)
create table if not exists public.feedbacks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  module text not null default 'Khác',
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  status text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Bảng lưu danh sách từng lỗi con trong một Feedback
create table if not exists public.feedback_issues (
  id uuid primary key default gen_random_uuid(),
  feedback_id uuid not null references public.feedbacks(id) on delete cascade,
  order_index integer not null default 0,
  description text not null default '',
  images jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_feedback_issues_feedback_id
  on public.feedback_issues(feedback_id, order_index);

create index if not exists idx_feedbacks_created_at
  on public.feedbacks(created_at desc);

-- 3. Tự động cập nhật updated_at khi chỉnh sửa Feedback
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists set_feedbacks_updated_at on public.feedbacks;
create trigger set_feedbacks_updated_at
  before update on public.feedbacks
  for each row execute function public.handle_updated_at();

-- 4. Bật Row Level Security & cho phép thao tác qua anon key (internal team tool)
alter table public.feedbacks enable row level security;
alter table public.feedback_issues enable row level security;

drop policy if exists "Allow all access to feedbacks" on public.feedbacks;
create policy "Allow all access to feedbacks"
  on public.feedbacks
  for all
  using (true)
  with check (true);

drop policy if exists "Allow all access to feedback_issues" on public.feedback_issues;
create policy "Allow all access to feedback_issues"
  on public.feedback_issues
  for all
  using (true)
  with check (true);

-- 5. Tạo Storage Bucket lưu hình ảnh đính kèm
insert into storage.buckets (id, name, public)
values ('feedback-images', 'feedback-images', true)
on conflict (id) do nothing;

-- Cho phép đọc, upload và xóa ảnh trong bucket feedback-images
drop policy if exists "Public read feedback-images" on storage.objects;
create policy "Public read feedback-images"
  on storage.objects
  for select
  using (bucket_id = 'feedback-images');

drop policy if exists "Public upload feedback-images" on storage.objects;
create policy "Public upload feedback-images"
  on storage.objects
  for insert
  with check (bucket_id = 'feedback-images');

drop policy if exists "Public delete feedback-images" on storage.objects;
create policy "Public delete feedback-images"
  on storage.objects
  for delete
  using (bucket_id = 'feedback-images');
