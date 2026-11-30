#!/usr/bin/env node
'use strict';

/**
 * CineViet Autonomous Viral Clip Daemon & Runner
 * Scans Shortflix and Movie catalogs for unclipped content,
 * extracts 9:16 vertical viral teasers with watermarks,
 * and delivers them straight to Telegram for one-click download/reup.
 *
 * Usage:
 *   node scripts/auto-clip.cjs --once
 *   node scripts/auto-clip.cjs --daemon --interval 180
 */

const autoClipService = require('../src/services/autoClipService');

const args = process.argv.slice(2);
const isOnce = args.includes('--once') || !args.includes('--daemon');
const intervalIdx = args.indexOf('--interval');
const intervalMins = intervalIdx !== -1 && args[intervalIdx + 1] ? parseInt(args[intervalIdx + 1], 10) : 240;

async function runOnce() {
  console.log('[AutoClipRunner] Running single-pass auto-clip scan...');
  try {
    const res = await autoClipService.autoPickAndProcessNextClip();
    console.log('[AutoClipRunner] Result:', JSON.stringify(res, null, 2));
    process.exit(res && res.success === false && res.error ? 1 : 0);
  } catch (err) {
    console.error('[AutoClipRunner] Error:', err.message);
    process.exit(1);
  }
}

function runDaemon() {
  console.log(`[AutoClipRunner] Starting AutoClip in daemon mode (interval: ${intervalMins}m)...`);
  autoClipService.startScheduler({
    intervalMinutes: intervalMins,
    initialDelayMinutes: 0 // run immediately in daemon mode
  });

  const stop = () => {
    console.log('\n[AutoClipRunner] Stopping daemon...');
    autoClipService.stopScheduler();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

if (isOnce && !args.includes('--daemon')) {
  runOnce();
} else {
  runDaemon();
}
