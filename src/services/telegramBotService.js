'use strict';

const config = require('../config');

class TelegramBotService {
  constructor() {
    this.token = process.env.TELEGRAM_QUAN_GIA_BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '7753584505:AAHkpiWQzO__cfFiBKz1HX6D8LNSCF01AbM';
    this.miniAppDirectUrl = 'https://t.me/quangiacinevietbot/app';
    this.miniAppWebUrl = 'https://cineviet.live/tg-app';
    this.webUrl = 'https://cineviet.live';
  }

  async sendApi(method, payload) {
    if (!this.token) return null;
    const url = `https://api.telegram.org/bot${this.token}/${method}`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000)
      });
      return await res.json();
    } catch (err) {
      console.error(`[TelegramBot] ${method} error:`, err.message);
      return null;
    }
  }

  async sendMessage(chatId, text, { replyMarkup = null, replyToMessageId = null, messageThreadId = null } = {}) {
    const payload = {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true
    };
    if (replyMarkup) payload.reply_markup = replyMarkup;
    if (replyToMessageId) payload.reply_to_message_id = replyToMessageId;
    if (messageThreadId) payload.message_thread_id = messageThreadId;

    return this.sendApi('sendMessage', payload);
  }

  getMiniAppKeyboard(customText = '🎬 Mở Rạp Phim CineViet (Mini App)', isGroup = false) {
    const mainButton = isGroup
      ? { text: customText, url: this.miniAppDirectUrl }
      : { text: customText, web_app: { url: this.miniAppWebUrl } };

    return {
      inline_keyboard: [
        [mainButton],
        [
          {
            text: '🌐 Mở Trang Chủ Website',
            url: this.webUrl
          }
        ]
      ]
    };
  }

  async handleWebhookUpdate(update) {
    if (!update || typeof update !== 'object') return;

    const msg = update.message || update.edited_message;
    if (!msg || !msg.chat) return;

    const chatId = msg.chat.id;
    const chatType = msg.chat.type || 'private';
    const isGroup = chatType === 'group' || chatType === 'supergroup';
    const sender = msg.from?.first_name || 'bạn';
    const text = String(msg.text || msg.caption || '').trim();
    const threadId = msg.message_thread_id || null;

    // 1. Handle New Members in Group
    if (Array.isArray(msg.new_chat_members) && msg.new_chat_members.length > 0) {
      const isBotAdded = msg.new_chat_members.some(u => u.is_bot && (u.username === 'quangiacinevietbot' || u.id === 7753584505));
      if (isBotAdded) {
        const welcomeGroupText = [
          `👋 <b>Kính chào mọi người! Tôi là Quản Gia CineViet.</b>`,
          ``,
          `🍿 Tôi có mặt tại đây để phục vụ kho phim miễn phí chất lượng cao cho cả nhóm.`,
          `⚡ Bất kỳ lúc nào, mọi người chỉ cần gõ <code>/app</code>, <code>/phim</code> hoặc bấm nút bên dưới để mở Mini App CineViet xem ngay trong nhóm nhé!`
        ].join('\n');

        await this.sendMessage(chatId, welcomeGroupText, {
          messageThreadId: threadId,
          replyMarkup: this.getMiniAppKeyboard('🎬 Mở Rạp Phim CineViet Trong Nhóm', isGroup)
        });
        return;
      }

      // Welcome regular new member
      const newMemberNames = msg.new_chat_members.map(u => u.first_name || 'Bạn mới').join(', ');
      const welcomeUserText = [
        `👋 Chào mừng <b>${newMemberNames}</b> đã tham gia nhóm!`,
        `🎬 Nhóm có tích hợp rạp phim CineViet miễn phí Full HD. Bấm nút bên dưới để mở Mini App cày phim ngay nhé:`
      ].join('\n');

      await this.sendMessage(chatId, welcomeUserText, {
        messageThreadId: threadId,
        replyMarkup: this.getMiniAppKeyboard('🍿 Xem Phim Miễn Phí (Mini App)', isGroup)
      });
      return;
    }

    // 2. Check Commands and Triggers
    const lower = text.toLowerCase();
    const isCommand = lower.startsWith('/') || lower.includes('@quangiacinevietbot');
    const isPrivate = chatType === 'private';

    // Search query: e.g. "/phim lật mặt" or "/tim conan" or "/phim vp-bao-chau"
    const searchMatch = lower.match(/^\/(?:phim|tim|search)\s+(.+)$/i);
    if (searchMatch && searchMatch[1]) {
      const keyword = searchMatch[1].trim();
      try {
        const kk = require('./kkphimService');
        const searchRes = await kk.getCatalog({ keyword, limit: 5 });
        const items = searchRes?.items || [];

        if (items.length > 0) {
          const top = items.slice(0, 3);
          const lines = [
            `🔍 <b>Kết quả tìm kiếm cho: "${keyword}"</b>`,
            ``
          ];
          for (let i = 0; i < top.length; i++) {
            const m = top[i];
            const badge = m.has_song_ngu ? ' [Song Ngữ]' : (m.quality ? ` [${m.quality}]` : '');
            lines.push(`${i + 1}. <b>${m.name}</b> (${m.year || 'Mới'})${badge} — <i>${m.origin_name || ''}</i>`);
          }
          lines.push(``);
          lines.push(`👇 Bấm nút bên dưới để mở Mini App thưởng thức ngay:`);

          await this.sendMessage(chatId, lines.join('\n'), {
            replyToMessageId: msg.message_id,
            messageThreadId: threadId,
            replyMarkup: this.getMiniAppKeyboard(`🎬 Xem "${top[0].name.slice(0, 25)}" Trên Mini App`, isGroup)
          });
          return;
        } else {
          await this.sendMessage(chatId, `⚠️ Không tìm thấy phim phù hợp với từ khóa: "<b>${keyword}</b>".\nBạn thử tìm theo tên tiếng Việt không dấu hoặc tên gốc xem sao nhé!`, {
            replyToMessageId: msg.message_id,
            messageThreadId: threadId,
            replyMarkup: this.getMiniAppKeyboard('🎬 Mở Kho Phim CineViet (Mini App)', isGroup)
          });
          return;
        }
      } catch (_) {}
    }

    // General commands or triggers
    const triggerPhrases = ['/start', '/app', '/phim', '/xem', '/cineviet', '/mini', '/play', '/help', 'xem phim', 'mở web', 'link phim', 'phim gì', 'cineviet'];
    const matchedTrigger = triggerPhrases.some(p => lower.startsWith(p) || (p.length > 5 && lower.includes(p)));

    if (isPrivate || isCommand || matchedTrigger) {
      const responseText = [
        `🎬 <b>Rạp Phim CineViet — Xem Trực Tuyến Full HD</b>`,
        ``,
        `Chào <b>${sender}</b>! CineViet cung cấp hơn 35.000+ bộ phim chiếu rạp, phim bộ, phim lẻ thuyết minh và song ngữ Vietsub tốc độ cao.`,
        ``,
        `👉 <b>Bấm nút bên dưới để mở Mini App xem phim ngay lập tức:</b>`
      ].join('\n');

      await this.sendMessage(chatId, responseText, {
        replyToMessageId: isGroup ? msg.message_id : null,
        messageThreadId: threadId,
        replyMarkup: this.getMiniAppKeyboard('🎬 Mở Kho Phim CineViet (Mini App)', isGroup)
      });
    }
  }
}

module.exports = new TelegramBotService();
