import { DailyRecord, Language } from '../types/game';
import { getChronicleRank } from '../game/scoring';

function drawPixelFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  border: string,
  highlight: string,
  shadow: string
) {
  ctx.fillStyle = border;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
  ctx.fillStyle = highlight;
  ctx.fillRect(x + 3, y + 3, w - 6, 3);
  ctx.fillRect(x + 3, y + 3, 3, h - 6);
  ctx.fillStyle = shadow;
  ctx.fillRect(x + 3, y + h - 6, w - 6, 3);
  ctx.fillRect(x + w - 6, y + 3, 3, h - 6);
}

function drawPixelShield(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  tone: 'gold' | 'jade' | 'wine'
) {
  const outer = tone === 'gold' ? '#f0be52' : tone === 'jade' ? '#64c486' : '#c42b48';
  const inner = tone === 'gold' ? '#d4922a' : tone === 'jade' ? '#3b8558' : '#8c1d32';
  const px = size / 10;

  ctx.fillStyle = '#0c0916';
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = outer;
  ctx.fillRect(x + px, y + px, size - px * 2, size - px * 3);
  ctx.fillStyle = inner;
  ctx.fillRect(x + px * 2, y + px * 6, size - px * 4, px * 3);
  ctx.fillStyle = '#f8f1e2';
  ctx.fillRect(x + px * 4, y + px * 2, px * 2, px * 5);
  ctx.fillRect(x + px * 3, y + px * 3, px * 4, px * 2);
}

function truncateToFit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 3 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

/**
 * Renders a crisp 16-color pixel-art bilingual daily chronicle card on HTML5 Canvas
 * (no photos or portraits of real people).
 */
export async function renderShareResultCardBlob(params: {
  record: DailyRecord;
  language: Language;
  streak: number;
  isArchive?: boolean;
}): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  const { record, language, streak, isArchive = false } = params;
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed cleanly
    }
  }

  const width = 800;
  const height = 660;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = false;

  // Pixel night sky & stepped Caucasus silhouette backdrop (strictly 16-color palette)
  ctx.fillStyle = '#17112b';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#261e40';
  ctx.fillRect(0, 120, width, 90);
  ctx.fillStyle = '#3e3554';
  ctx.fillRect(0, 210, width, 450);

  // Subtle pixel mountain ridges
  ctx.fillStyle = '#261e40';
  for (let i = 0; i < 6; i++) {
    const mx = i * 160;
    ctx.beginPath();
    ctx.moveTo(mx - 40, 260);
    ctx.lineTo(mx + 60, 165);
    ctx.lineTo(mx + 160, 260);
    ctx.closePath();
    ctx.fill();
  }

  // Outer pixel parchment card
  drawPixelFrame(ctx, 28, 28, width - 56, height - 56, '#efe3c8', '#0c0916', '#f8f1e2', '#dfd3b8');

  // Top crimson royal banner
  drawPixelFrame(ctx, 48, 48, width - 96, 86, '#8c1d32', '#0c0916', '#c42b48', '#231814');

  const fontHeading =
    language === 'ka'
      ? 'bold 28px "Noto Serif Georgian", "Noto Sans Georgian", sans-serif'
      : 'bold 24px "Silkscreen", "Noto Sans Georgian", monospace';
  const fontBody = 'bold 16px "Noto Sans Georgian", sans-serif';
  const fontMono = 'bold 20px "JetBrains Mono", monospace';
  const fontSmall = '600 14px "Noto Sans Georgian", sans-serif';

  ctx.fillStyle = '#f8f1e2';
  ctx.font = fontHeading;
  ctx.fillText(
    language === 'ka' ? 'მატიანე' : 'CHRONICLE',
    68,
    92
  );

  ctx.fillStyle = '#f0be52';
  ctx.font = fontSmall;
  const subTag = isArchive
    ? `${language === 'ka' ? 'არქივი' : 'ARCHIVE'} · ${record.dateKey}`
    : `${record.dateKey} · UTC+4`;
  ctx.fillText(subTag, 68, 118);

  // Rank & Score strip
  const rankTitle = getChronicleRank(record.correctCount, record.totalScore, language);
  ctx.fillStyle = '#8c1d32';
  ctx.font = fontBody;
  ctx.fillText(rankTitle, 52, 168);

  ctx.fillStyle = '#231814';
  ctx.font = 'bold 34px "JetBrains Mono", monospace';
  ctx.fillText(`${record.totalScore.toLocaleString('en-US')}`, 52, 208);

  ctx.fillStyle = '#3e3554';
  ctx.font = fontMono;
  ctx.fillText(
    `${record.correctCount}/${record.results.length}  ·  ${
      language === 'ka' ? 'სერია' : 'STREAK'
    }: ${streak}`,
    240,
    205
  );

  // 7 Pixel outcome shields
  const shieldStartX = 52;
  const shieldY = 224;
  record.results.forEach((res, idx) => {
    const tone = res.isPerfect ? 'gold' : res.isCorrect ? 'jade' : 'wine';
    drawPixelShield(ctx, shieldStartX + idx * 42, shieldY, 32, tone);
  });

  // Divider
  ctx.fillStyle = '#dfd3b8';
  ctx.fillRect(50, 272, width - 100, 3);

  // 7 Monarchs + Landmarks list
  let rowY = 290;
  const rowH = 44;
  record.results.slice(0, 7).forEach((res, idx) => {
    const isAlt = idx % 2 === 0;
    ctx.fillStyle = isAlt ? '#f8f1e2' : '#dfd3b8';
    ctx.fillRect(52, rowY, width - 104, rowH - 4);
    ctx.strokeStyle = '#0c0916';
    ctx.lineWidth = 2;
    ctx.strokeRect(52, rowY, width - 104, rowH - 4);

    // Pixel check or cross indicator
    ctx.fillStyle = res.isCorrect ? '#3b8558' : '#8c1d32';
    ctx.fillRect(62, rowY + 8, 22, 22);
    ctx.fillStyle = '#f8f1e2';
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.fillText(res.isCorrect ? '✓' : '✕', 67, rowY + 24);

    // King name + landmark name
    ctx.fillStyle = '#231814';
    ctx.font = 'bold 15px "Noto Sans Georgian", sans-serif';
    const kingLine = `${idx + 1}. ${res.monarchName[language]} (${res.reignLabel[language]})`;
    ctx.fillText(truncateToFit(ctx, kingLine, 355), 94, rowY + 25);

    ctx.fillStyle = '#3e3554';
    ctx.font = '600 13px "Noto Sans Georgian", sans-serif';
    ctx.fillText(truncateToFit(ctx, res.landmarkName[language], 185), 462, rowY + 25);

    ctx.fillStyle = res.isCorrect ? '#8c1d32' : '#6e657a';
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    const ptsLabel = `+${res.pointsEarned}`;
    const ptsWidth = ctx.measureText(ptsLabel).width;
    ctx.fillText(ptsLabel, width - 66 - ptsWidth, rowY + 25);

    rowY += rowH;
  });

  // Footer
  ctx.fillStyle = '#6e657a';
  ctx.font = '600 12px "Noto Sans Georgian", sans-serif';
  ctx.fillText(
    language === 'ka'
      ? 'ქრონოლოგიური მოგზაურობა · საქართველოს 63 მონარქი'
      : 'Chronological Journey · 63 Georgian Monarchs',
    52,
    height - 44
  );

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}
