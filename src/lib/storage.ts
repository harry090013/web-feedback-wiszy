import {
  DraftIssue,
  Feedback,
  FeedbackIssue,
  FeedbackPriority,
  FeedbackStatus,
  IssueImage,
} from '@/types/feedback';
import {
  getSupabaseClient,
  isSupabaseConfigured,
  STORAGE_BUCKET,
} from './supabase';

export interface SaveFeedbackInput {
  title: string;
  module: string;
  priority: FeedbackPriority;
  issues: DraftIssue[];
}

const IDB_NAME = 'wiszy-feedback-local-db';
const IDB_STORE = 'feedbacks';
const IDB_VERSION = 1;

function openLocalDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, IDB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export function getStorageMode(): 'supabase' | 'local' {
  return isSupabaseConfigured ? 'supabase' : 'local';
}

// ============================================================
// SUPABASE CLOUD IMPLEMENTATION
// ============================================================

interface SupabaseIssueRow {
  id: string;
  feedback_id: string;
  order_index: number;
  description: string;
  images: IssueImage[] | null;
}

interface SupabaseFeedbackRow {
  id: string;
  title: string;
  module: string;
  priority: FeedbackPriority;
  status: FeedbackStatus;
  created_at: string;
  updated_at: string;
  feedback_issues?: SupabaseIssueRow[];
}

function mapSupabaseFeedback(row: SupabaseFeedbackRow): Feedback {
  const issues: FeedbackIssue[] = (row.feedback_issues || [])
    .slice()
    .sort((a, b) => a.order_index - b.order_index)
    .map((issue) => ({
      id: issue.id,
      orderIndex: issue.order_index,
      description: issue.description,
      images: Array.isArray(issue.images) ? issue.images : [],
    }));

  return {
    id: row.id,
    title: row.title,
    module: row.module || 'Khác',
    priority: row.priority || 'medium',
    status: row.status || 'open',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    issues,
  };
}

async function uploadImagesToSupabase(
  feedbackId: string,
  issues: DraftIssue[]
): Promise<{ orderIndex: number; description: string; images: IssueImage[] }[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase client chưa được cấu hình');

  const prepared: {
    orderIndex: number;
    description: string;
    images: IssueImage[];
  }[] = [];

  for (let i = 0; i < issues.length; i++) {
    const draft = issues[i];
    const uploadedImages: IssueImage[] = [];

    for (const img of draft.images) {
      if (img.file) {
        const ext = img.name.includes('.') ? img.name.split('.').pop() : 'png';
        const safeName = sanitizeFileName(img.name || `screenshot.${ext}`);
        const storagePath = `${feedbackId}/${Date.now()}-${generateId().slice(0, 8)}-${safeName}`;

        const { error: uploadError } = await supabase.storage
          .from(STORAGE_BUCKET)
          .upload(storagePath, img.file, {
            cacheControl: '3600',
            upsert: false,
            contentType: img.file.type || 'image/png',
          });

        if (uploadError) {
          throw new Error(`Không thể tải ảnh "${img.name}": ${uploadError.message}`);
        }

        const { data: publicUrlData } = supabase.storage
          .from(STORAGE_BUCKET)
          .getPublicUrl(storagePath);

        uploadedImages.push({
          id: img.id,
          url: publicUrlData.publicUrl,
          name: img.name,
          storagePath,
        });
      } else if (img.existingUrl || img.previewUrl) {
        uploadedImages.push({
          id: img.id,
          url: img.existingUrl || img.previewUrl,
          name: img.name,
          storagePath: img.storagePath,
        });
      }
    }

    prepared.push({
      orderIndex: i,
      description: draft.description.trim(),
      images: uploadedImages,
    });
  }

  return prepared;
}

// ============================================================
// PUBLIC REPOSITORY API
// ============================================================

export async function listFeedbacks(): Promise<Feedback[]> {
  const supabase = getSupabaseClient();

  if (supabase) {
    const { data, error } = await supabase
      .from('feedbacks')
      .select(
        `
        id,
        title,
        module,
        priority,
        status,
        created_at,
        updated_at,
        feedback_issues (
          id,
          feedback_id,
          order_index,
          description,
          images
        )
      `
      )
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(`Không thể tải danh sách feedback: ${error.message}`);
    }

    return ((data as unknown as SupabaseFeedbackRow[]) || []).map(
      mapSupabaseFeedback
    );
  }

  // Local IndexedDB fallback
  const db = await openLocalDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly');
    const req = tx.objectStore(IDB_STORE).getAll();
    req.onsuccess = () => {
      const rows = (req.result as Feedback[]) || [];
      rows.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      resolve(rows);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function createFeedback(input: SaveFeedbackInput): Promise<Feedback> {
  const supabase = getSupabaseClient();
  const now = new Date().toISOString();

  if (supabase) {
    const { data: fbRow, error: fbError } = await supabase
      .from('feedbacks')
      .insert({
        title: input.title.trim(),
        module: input.module,
        priority: input.priority,
        status: 'open',
      })
      .select()
      .single();

    if (fbError || !fbRow) {
      throw new Error(`Không thể lưu feedback: ${fbError?.message || 'Unknown error'}`);
    }

    const preparedIssues = await uploadImagesToSupabase(fbRow.id, input.issues);

    if (preparedIssues.length > 0) {
      const { error: issuesError } = await supabase
        .from('feedback_issues')
        .insert(
          preparedIssues.map((item) => ({
            feedback_id: fbRow.id,
            order_index: item.orderIndex,
            description: item.description,
            images: item.images,
          }))
        );

      if (issuesError) {
        throw new Error(`Không thể lưu danh sách lỗi: ${issuesError.message}`);
      }
    }

    const { data: fullRow, error: fetchError } = await supabase
      .from('feedbacks')
      .select(
        `
        id, title, module, priority, status, created_at, updated_at,
        feedback_issues (id, feedback_id, order_index, description, images)
      `
      )
      .eq('id', fbRow.id)
      .single();

    if (fetchError || !fullRow) {
      throw new Error(`Không thể đọc lại feedback vừa tạo: ${fetchError?.message}`);
    }

    return mapSupabaseFeedback(fullRow as unknown as SupabaseFeedbackRow);
  }

  // Local IndexedDB fallback
  const feedbackId = generateId();
  const issues: FeedbackIssue[] = [];

  for (let i = 0; i < input.issues.length; i++) {
    const draft = input.issues[i];
    const images: IssueImage[] = [];
    for (const img of draft.images) {
      const url = img.file
        ? await fileToDataUrl(img.file)
        : img.existingUrl || img.previewUrl;
      images.push({
        id: img.id,
        url,
        name: img.name,
      });
    }
    issues.push({
      id: draft.id || generateId(),
      orderIndex: i,
      description: draft.description.trim(),
      images,
    });
  }

  const newFeedback: Feedback = {
    id: feedbackId,
    title: input.title.trim(),
    module: input.module,
    priority: input.priority,
    status: 'open',
    createdAt: now,
    updatedAt: now,
    issues,
  };

  const db = await openLocalDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(newFeedback);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return newFeedback;
}

export async function updateFeedback(
  existing: Feedback,
  input: SaveFeedbackInput
): Promise<Feedback> {
  const supabase = getSupabaseClient();
  const now = new Date().toISOString();

  if (supabase) {
    const { error: fbError } = await supabase
      .from('feedbacks')
      .update({
        title: input.title.trim(),
        module: input.module,
        priority: input.priority,
      })
      .eq('id', existing.id);

    if (fbError) {
      throw new Error(`Không thể cập nhật feedback: ${fbError.message}`);
    }

    const preparedIssues = await uploadImagesToSupabase(
      existing.id,
      input.issues
    );

    // Best-effort cleanup of removed images from Supabase Storage
    const keptPaths = new Set(
      preparedIssues
        .flatMap((issue) => issue.images)
        .map((img) => img.storagePath)
        .filter((p): p is string => Boolean(p))
    );
    const removedPaths = existing.issues
      .flatMap((issue) => issue.images)
      .map((img) => img.storagePath)
      .filter((p): p is string => typeof p === 'string' && p.length > 0 && !keptPaths.has(p));

    if (removedPaths.length > 0) {
      await supabase.storage.from(STORAGE_BUCKET).remove(removedPaths);
    }

    // Replace issues list for this feedback
    const { error: deleteIssuesError } = await supabase
      .from('feedback_issues')
      .delete()
      .eq('feedback_id', existing.id);

    if (deleteIssuesError) {
      throw new Error(
        `Không thể cập nhật danh sách lỗi: ${deleteIssuesError.message}`
      );
    }

    if (preparedIssues.length > 0) {
      const { error: insertIssuesError } = await supabase
        .from('feedback_issues')
        .insert(
          preparedIssues.map((item) => ({
            feedback_id: existing.id,
            order_index: item.orderIndex,
            description: item.description,
            images: item.images,
          }))
        );

      if (insertIssuesError) {
        throw new Error(
          `Không thể lưu danh sách lỗi mới: ${insertIssuesError.message}`
        );
      }
    }

    const { data: fullRow, error: fetchError } = await supabase
      .from('feedbacks')
      .select(
        `
        id, title, module, priority, status, created_at, updated_at,
        feedback_issues (id, feedback_id, order_index, description, images)
      `
      )
      .eq('id', existing.id)
      .single();

    if (fetchError || !fullRow) {
      throw new Error(
        `Không thể đọc lại feedback vừa cập nhật: ${fetchError?.message}`
      );
    }

    return mapSupabaseFeedback(fullRow as unknown as SupabaseFeedbackRow);
  }

  // Local IndexedDB fallback
  const issues: FeedbackIssue[] = [];
  for (let i = 0; i < input.issues.length; i++) {
    const draft = input.issues[i];
    const images: IssueImage[] = [];
    for (const img of draft.images) {
      const url = img.file
        ? await fileToDataUrl(img.file)
        : img.existingUrl || img.previewUrl;
      images.push({
        id: img.id,
        url,
        name: img.name,
      });
    }
    issues.push({
      id: draft.id || generateId(),
      orderIndex: i,
      description: draft.description.trim(),
      images,
    });
  }

  const updatedFeedback: Feedback = {
    ...existing,
    title: input.title.trim(),
    module: input.module,
    priority: input.priority,
    updatedAt: now,
    issues,
  };

  const db = await openLocalDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(updatedFeedback);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return updatedFeedback;
}

export async function updateFeedbackStatus(
  id: string,
  status: FeedbackStatus
): Promise<void> {
  const supabase = getSupabaseClient();

  if (supabase) {
    const { error } = await supabase
      .from('feedbacks')
      .update({ status })
      .eq('id', id);

    if (error) {
      throw new Error(`Không thể cập nhật trạng thái: ${error.message}`);
    }
    return;
  }

  const db = await openLocalDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.get(id);
    req.onsuccess = () => {
      const existing = req.result as Feedback | undefined;
      if (existing) {
        existing.status = status;
        existing.updatedAt = new Date().toISOString();
        store.put(existing);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteFeedback(feedback: Feedback): Promise<void> {
  const supabase = getSupabaseClient();

  if (supabase) {
    // Delete attached storage objects first (best-effort)
    const storagePaths = feedback.issues
      .flatMap((issue) => issue.images)
      .map((img) => img.storagePath)
      .filter((p): p is string => Boolean(p));

    if (storagePaths.length > 0) {
      await supabase.storage.from(STORAGE_BUCKET).remove(storagePaths);
    }

    const { error } = await supabase
      .from('feedbacks')
      .delete()
      .eq('id', feedback.id);

    if (error) {
      throw new Error(`Không thể xóa feedback: ${error.message}`);
    }
    return;
  }

  const db = await openLocalDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(feedback.id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
