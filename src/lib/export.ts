import {
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  TextRun,
} from 'docx';
import { saveAs } from 'file-saver';
import { jsPDF } from 'jspdf';
import { Feedback, PRIORITY_LABELS } from '@/types/feedback';

export interface ExportableFeedback {
  title: string;
  module: string;
  priority: Feedback['priority'];
  status: Feedback['status'];
  createdAt: string;
  issues: {
    description: string;
    images: { url: string; name: string }[];
  }[];
}

interface LoadedImage {
  dataUrl: string;
  bytes: Uint8Array;
  width: number;
  height: number;
  name: string;
}

function slugifyFileName(title: string): string {
  const normalized = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const datePart = new Date().toISOString().slice(0, 10);
  return `wiszy-feedback-${normalized || 'report'}-${datePart}`;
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

async function loadImageAsPng(url: string, name: string): Promise<LoadedImage | null> {
  try {
    let sourceUrl = url;
    let revokeUrl: string | null = null;

    if (!url.startsWith('data:') && !url.startsWith('blob:')) {
      const resp = await fetch(url, { mode: 'cors' });
      if (!resp.ok) return null;
      const blob = await resp.blob();
      sourceUrl = URL.createObjectURL(blob);
      revokeUrl = sourceUrl;
    }

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = (err) => reject(err);
      el.src = sourceUrl;
    });

    const maxDim = 1600;
    let targetW = img.naturalWidth || img.width || 800;
    let targetH = img.naturalHeight || img.height || 600;
    if (targetW > maxDim || targetH > maxDim) {
      const ratio = Math.min(maxDim / targetW, maxDim / targetH);
      targetW = Math.round(targetW * ratio);
      targetH = Math.round(targetH * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const pngDataUrl = canvas.toDataURL('image/png');
    const base64 = pngDataUrl.split(',')[1] || '';
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    if (revokeUrl) URL.revokeObjectURL(revokeUrl);

    return {
      dataUrl: pngDataUrl,
      bytes,
      width: targetW,
      height: targetH,
      name,
    };
  } catch (err) {
    console.error('Failed to load image for export:', name, err);
    return null;
  }
}

// ============================================================
// WORD (.docx) EXPORT
// ============================================================

export async function exportFeedbackToWord(feedback: ExportableFeedback): Promise<void> {
  const children: Paragraph[] = [];

  // Top label
  children.push(
    new Paragraph({
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: 'WISZY FEEDBACK REPORT',
          bold: true,
          size: 18,
          color: '71717A',
          font: 'Calibri',
        }),
      ],
    })
  );

  // Main title
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 160 },
      children: [
        new TextRun({
          text: feedback.title || 'Báo cáo lỗi Wiszy',
          bold: true,
          size: 36,
          color: '18181B',
          font: 'Calibri',
        }),
      ],
    })
  );

  // Metadata summary
  const statusLabel = feedback.status === 'done' ? 'Done (Đã fix)' : 'Chưa xong (Open)';
  const metaLines = [
    `Phân loại: ${feedback.module}`,
    `Mức độ ưu tiên: ${PRIORITY_LABELS[feedback.priority]}`,
    `Trạng thái: ${statusLabel}`,
    `Thời gian: ${formatDateTime(feedback.createdAt)}`,
    `Tổng số lỗi: ${feedback.issues.length}`,
  ];

  children.push(
    new Paragraph({
      spacing: { before: 80, after: 240 },
      shading: { type: ShadingType.CLEAR, fill: 'F4F4F5' },
      border: {
        top: { style: BorderStyle.SINGLE, size: 4, color: 'E4E4E7' },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E4E4E7' },
        left: { style: BorderStyle.SINGLE, size: 12, color: '18181B' },
        right: { style: BorderStyle.SINGLE, size: 4, color: 'E4E4E7' },
      },
      children: metaLines.flatMap((line, idx) => [
        new TextRun({
          text: `  ${line}`,
          size: 20,
          color: '27272A',
          font: 'Calibri',
          break: idx === 0 ? 0 : 1,
        }),
      ]),
    })
  );

  // Issues list
  for (let i = 0; i < feedback.issues.length; i++) {
    const issue = feedback.issues[i];

    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 280, after: 120 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E4E4E7' },
        },
        children: [
          new TextRun({
            text: `Lỗi #${i + 1}`,
            bold: true,
            size: 26,
            color: '18181B',
            font: 'Calibri',
          }),
        ],
      })
    );

    const descLines = (issue.description || '(Chưa có mô tả chi tiết)').split(/\r?\n/);
    for (const line of descLines) {
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          children: [
            new TextRun({
              text: line,
              size: 22,
              color: '27272A',
              font: 'Calibri',
            }),
          ],
        })
      );
    }

    // Embedded images for this issue
    for (let j = 0; j < issue.images.length; j++) {
      const imgItem = issue.images[j];
      const loaded = await loadImageAsPng(imgItem.url, imgItem.name);
      if (!loaded) continue;

      const maxWidth = 540;
      const maxHeight = 420;
      const scale = Math.min(maxWidth / loaded.width, maxHeight / loaded.height, 1);
      const drawW = Math.round(loaded.width * scale);
      const drawH = Math.round(loaded.height * scale);

      children.push(
        new Paragraph({
          spacing: { before: 120, after: 60 },
          children: [
            new ImageRun({
              type: 'png',
              data: loaded.bytes,
              transformation: {
                width: drawW,
                height: drawH,
              },
            }),
          ],
        })
      );

      children.push(
        new Paragraph({
          spacing: { after: 160 },
          children: [
            new TextRun({
              text: `Ảnh ${i + 1}.${j + 1}: ${loaded.name}`,
              italics: true,
              size: 18,
              color: '71717A',
              font: 'Calibri',
            }),
          ],
        })
      );
    }
  }

  const doc = new Document({
    creator: 'Wiszy Feedback',
    title: feedback.title,
    description: 'Báo cáo lỗi Wiszy cho đội ngũ Dev / AI',
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `${slugifyFileName(feedback.title)}.docx`);
}

// ============================================================
// PDF (.pdf) EXPORT — with full Vietnamese Unicode font
// ============================================================

let cachedRegularBase64: string | null = null;
let cachedBoldBase64: string | null = null;

async function fetchFontBase64(path: string): Promise<string> {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Không thể tải font ${path}`);
  const buf = await res.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function ensureVietnameseFont(doc: jsPDF): Promise<void> {
  if (!cachedRegularBase64) {
    cachedRegularBase64 = await fetchFontBase64('/fonts/BeVietnamPro-Regular.ttf');
  }
  if (!cachedBoldBase64) {
    cachedBoldBase64 = await fetchFontBase64('/fonts/BeVietnamPro-Bold.ttf');
  }

  doc.addFileToVFS('BeVietnamPro-Regular.ttf', cachedRegularBase64);
  doc.addFont('BeVietnamPro-Regular.ttf', 'BeVietnamPro', 'normal');
  doc.addFileToVFS('BeVietnamPro-Bold.ttf', cachedBoldBase64);
  doc.addFont('BeVietnamPro-Bold.ttf', 'BeVietnamPro', 'bold');
  doc.setFont('BeVietnamPro', 'normal');
}

export async function exportFeedbackToPdf(feedback: ExportableFeedback): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  await ensureVietnameseFont(doc);

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const marginTop = 18;
  const marginBottom = 18;
  const contentWidth = pageWidth - marginX * 2;
  let cursorY = marginTop;

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > pageHeight - marginBottom) {
      doc.addPage();
      cursorY = marginTop;
    }
  };

  // Header label
  doc.setFont('BeVietnamPro', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(113, 113, 122);
  doc.text('WISZY FEEDBACK REPORT', marginX, cursorY);
  cursorY += 7;

  // Main title
  doc.setFont('BeVietnamPro', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(24, 24, 27);
  const titleLines: string[] = doc.splitTextToSize(
    feedback.title || 'Báo cáo lỗi Wiszy',
    contentWidth
  );
  doc.text(titleLines, marginX, cursorY);
  cursorY += titleLines.length * 7 + 3;

  // Metadata card
  const statusLabel = feedback.status === 'done' ? 'Done (Đã fix)' : 'Chưa xong (Open)';
  const metaText = [
    `Phân loại: ${feedback.module}   •   Ưu tiên: ${PRIORITY_LABELS[feedback.priority]}   •   Trạng thái: ${statusLabel}`,
    `Thời gian: ${formatDateTime(feedback.createdAt)}   •   Tổng số lỗi: ${feedback.issues.length}`,
  ];

  doc.setFillColor(244, 244, 245);
  doc.setDrawColor(228, 228, 231);
  doc.roundedRect(marginX, cursorY, contentWidth, 16, 2, 2, 'FD');

  doc.setFont('BeVietnamPro', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(63, 63, 70);
  doc.text(metaText[0], marginX + 4, cursorY + 6.5);
  doc.text(metaText[1], marginX + 4, cursorY + 12);
  cursorY += 23;

  // Issues
  for (let i = 0; i < feedback.issues.length; i++) {
    const issue = feedback.issues[i];
    ensureSpace(22);

    // Issue heading
    doc.setFont('BeVietnamPro', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(24, 24, 27);
    doc.text(`Lỗi #${i + 1}`, marginX, cursorY);
    cursorY += 2.5;
    doc.setDrawColor(228, 228, 231);
    doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
    cursorY += 6;

    // Issue description
    doc.setFont('BeVietnamPro', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(39, 39, 42);
    const descLines: string[] = doc.splitTextToSize(
      issue.description || '(Chưa có mô tả chi tiết)',
      contentWidth
    );

    for (const line of descLines) {
      ensureSpace(6);
      doc.text(line, marginX, cursorY);
      cursorY += 5.5;
    }

    cursorY += 3;

    // Issue images
    for (let j = 0; j < issue.images.length; j++) {
      const imgItem = issue.images[j];
      const loaded = await loadImageAsPng(imgItem.url, imgItem.name);
      if (!loaded) continue;

      const maxW = contentWidth;
      const maxH = 115; // mm
      const ratio = Math.min(maxW / loaded.width, maxH / loaded.height);
      const drawW = loaded.width * ratio;
      const drawH = loaded.height * ratio;

      ensureSpace(drawH + 10);

      doc.setDrawColor(228, 228, 231);
      doc.addImage(loaded.dataUrl, 'PNG', marginX, cursorY, drawW, drawH);
      doc.rect(marginX, cursorY, drawW, drawH);
      cursorY += drawH + 4;

      doc.setFont('BeVietnamPro', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(113, 113, 122);
      doc.text(`Ảnh ${i + 1}.${j + 1}: ${loaded.name}`, marginX, cursorY);
      cursorY += 7;
    }

    cursorY += 4;
  }

  // Page numbers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('BeVietnamPro', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(161, 161, 170);
    doc.text(
      `Wiszy Feedback • Trang ${p} / ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 8,
      { align: 'right' }
    );
  }

  doc.save(`${slugifyFileName(feedback.title)}.pdf`);
}

// ============================================================
// BONUS: COPY MARKDOWN FOR AI DEV
// ============================================================

export function buildAiMarkdown(feedback: ExportableFeedback): string {
  const statusLabel = feedback.status === 'done' ? 'Done' : 'Open';
  const lines: string[] = [
    `# [Wiszy Feedback] ${feedback.title}`,
    `- **Phân loại:** ${feedback.module}`,
    `- **Ưu tiên:** ${PRIORITY_LABELS[feedback.priority]}`,
    `- **Trạng thái:** ${statusLabel}`,
    `- **Thời gian:** ${formatDateTime(feedback.createdAt)}`,
    '',
  ];

  feedback.issues.forEach((issue, idx) => {
    lines.push(`## Lỗi #${idx + 1}`);
    lines.push(issue.description || '(Chưa có mô tả)');
    if (issue.images.length > 0) {
      lines.push('');
      issue.images.forEach((img, j) => {
        const isHttp = img.url.startsWith('http');
        lines.push(
          isHttp
            ? `- Ảnh ${idx + 1}.${j + 1} (${img.name}): ${img.url}`
            : `- Ảnh ${idx + 1}.${j + 1}: ${img.name} (đính kèm trong file Word/PDF)`
        );
      });
    }
    lines.push('');
  });

  return lines.join('\n').trim();
}
