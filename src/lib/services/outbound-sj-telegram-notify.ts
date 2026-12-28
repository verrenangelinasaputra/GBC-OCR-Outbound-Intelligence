import "server-only";

import {
  getTelegramOutboundBotToken,
  resolveTelegramOutboundChatId,
  telegramOutboundNotifyEnabled,
} from "@/lib/config/telegram-outbound";
import {
  buildOutboundSkulDriveFileName,
  buildOutboundRevisionDriveFileName,
  buildOutboundSuratKeluarDriveFileName,
} from "@/lib/outbound-sj/drive-export";
import { renderOutboundSuratKeluarPng } from "@/lib/outbound-sj/render";
import type { OutboundSjDocument } from "@/lib/outbound-sj/types";
import { sendTelegramMessage, sendTelegramPhoto } from "@/lib/providers/notifications/telegram-api";
import {
  buildOutboundTelegramMessageText,
  buildOutboundTelegramPhotoCaption,
  type OutboundTelegramStage,
} from "@/lib/services/telegram-outbound-message";

export type OutboundSjTelegramNotifyParams = {
  doc: OutboundSjDocument;
  stage: OutboundTelegramStage;
  driveUrl?: string;
  revisionSequence?: number;
};

/** Notifikasi Telegram grup Surat Keluar — tidak melempar error ke caller. */
export async function notifyOutboundSjTelegram(params: OutboundSjTelegramNotifyParams): Promise<void> {
  if (!telegramOutboundNotifyEnabled()) return;

  const chatId = resolveTelegramOutboundChatId(params.doc.gudang);
  if (!chatId) {
    console.warn("[telegram] Tidak ada chat_id outbound untuk tujuan:", params.doc.gudang);
    return;
  }

  const token = getTelegramOutboundBotToken();
  if (!token) return;

  const text = buildOutboundTelegramMessageText(params);
  const caption = buildOutboundTelegramPhotoCaption(params);

  try {
    const photo = await renderOutboundTelegramPng(params);
    const fileName = outboundTelegramFileName(params);
    const sentPhoto = await sendTelegramPhoto({
      chatId,
      photo,
      fileName,
      caption,
      token,
    });
    if (!sentPhoto.ok) {
      console.error("[telegram] Gagal kirim gambar outbound:", sentPhoto.error, {
        gudang: params.doc.gudang,
        chatId,
        stage: params.stage,
      });
    }
  } catch (err) {
    console.error("[telegram] Gagal render/kirim gambar outbound:", err);
  }

  const sent = await sendTelegramMessage({ chatId, text, token });
  if (!sent.ok) {
    console.error("[telegram] Gagal kirim notif outbound:", sent.error, {
      gudang: params.doc.gudang,
      chatId,
      stage: params.stage,
    });
    return;
  }
  console.info("[telegram] Notif outbound terkirim:", params.stage, params.doc.gudang, chatId);
}

async function renderOutboundTelegramPng(params: OutboundSjTelegramNotifyParams): Promise<Buffer> {
  if (params.stage === "finalisasi" || params.stage === "finalisasi_update") {
    return renderOutboundSuratKeluarPng({ ...params.doc, status: "SKUL" });
  }
  if (params.stage === "revisi") {
    return renderOutboundSuratKeluarPng(
      { ...params.doc, status: "SKUS_REVISION_REQUESTED" },
      { revisionSequence: params.revisionSequence }
    );
  }
  return renderOutboundSuratKeluarPng({ ...params.doc, status: "SKUS_SUBMITTED" });
}

function outboundTelegramFileName(params: OutboundSjTelegramNotifyParams): string {
  if (params.stage === "finalisasi" || params.stage === "finalisasi_update") {
    return buildOutboundSkulDriveFileName(params.doc);
  }
  if (params.stage === "revisi") {
    return buildOutboundRevisionDriveFileName(params.doc, params.revisionSequence ?? 1);
  }
  return buildOutboundSuratKeluarDriveFileName({ ...params.doc, status: "SKUS_SUBMITTED" });
}
