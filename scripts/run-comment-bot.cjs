#!/usr/bin/env node
'use strict';

/**
 * CineViet Social Hijacker & Comment Farm Runner
 * Manages clone accounts, generates dynamic anti-spam seeding comments,
 * and answers movie queries automatically.
 *
 * Usage:
 *   node scripts/run-comment-bot.cjs --status
 *   node scripts/run-comment-bot.cjs --seed <movie_slug>
 *   node scripts/run-comment-bot.cjs --reply "ai có link phim Chuyến Bay Đánh Mất 50 Năm không"
 *   node scripts/run-comment-bot.cjs --add-account threads <token> [username] [proxy] [max_daily]
 */

const botEngine = require('../src/services/commentBotEngine');

const args = process.argv.slice(2);

async function main() {
  if (args.includes('--status') || args.length === 0) {
    console.log('\n=== CINEVIET SOCIAL COMMENT BOT FARM STATUS ===');
    const stats = botEngine.getStats();
    console.log(`Tổng tài khoản: ${stats.totalAccounts} (Đang hoạt động: ${stats.activeAccounts})`);
    console.log(`Lượt tương tác hôm nay: ${stats.dailyActionsToday} / ${stats.maxDailyCapacity} max`);
    console.log('\nDanh sách tài khoản:');
    console.table(stats.accounts);
    return;
  }

  if (args.includes('--seed')) {
    const slugIdx = args.indexOf('--seed');
    const slug = args[slugIdx + 1] || 'chuyen-bay-danh-mat-50-nam';
    console.log(`\n=== 5 MẪU BÌNH LUẬN VIRAL TỰ NHIÊN CHO PHIM "${slug}" ===\n`);
    for (let i = 1; i <= 5; i++) {
      const c = botEngine.generateSpintaxComment({
        title: slug.replace(/-/g, ' ').toUpperCase(),
        slug,
        isShort: true
      });
      console.log(`[${i}] ${c}\n`);
    }
    return;
  }

  if (args.includes('--reply')) {
    const textIdx = args.indexOf('--reply');
    const query = args[textIdx + 1];
    if (!query) {
      console.error('Vui lòng nhập câu hỏi sau --reply');
      process.exit(1);
    }
    console.log(`\n=== GIẢ LẬP PHẢN HỒI THẮC MẮC TRONG GROUP ===`);
    console.log(`Câu hỏi nhận diện: "${query}"`);
    const res = await botEngine.processIncomingQuestion({
      text: query,
      platform: 'telegram'
    });
    console.log('Kết quả xử lý:', JSON.stringify(res, null, 2));
    return;
  }

  if (args.includes('--add-account')) {
    const addIdx = args.indexOf('--add-account');
    const platform = args[addIdx + 1];
    const token = args[addIdx + 2];
    const username = args[addIdx + 3] || `${platform}_user`;
    const proxy = args[addIdx + 4] || null;
    const max_daily = args[addIdx + 5] || 20;

    if (!platform || !token) {
      console.error('Cú pháp: --add-account <platform> <token/cookie> [username] [proxy] [max_daily]');
      process.exit(1);
    }

    const created = botEngine.addAccount({
      platform,
      token,
      username,
      proxy,
      max_daily
    });
    console.log('\n[+] Đã thêm tài khoản mới thành công:');
    console.log(JSON.stringify(created, null, 2));
    return;
  }

  console.log('Tùy chọn không hợp lệ. Dùng --status, --seed <slug>, --reply "<câu hỏi>", hoặc --add-account.');
}

main().catch(err => {
  console.error('[CommentBot] Error:', err.message);
  process.exit(1);
});
