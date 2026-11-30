#!/usr/bin/env node
'use strict';

const indexNowService = require('../src/services/indexNowService');

async function main() {
  const args = process.argv.slice(2);
  const isForce = args.includes('--force');
  const isAll = args.includes('--all');
  const slugArg = args.find(a => a.startsWith('--slug='));

  console.log('[IndexNow] Starting URL submission to IndexNow (Bing, Yandex, Seznam)...');

  if (slugArg) {
    const slug = slugArg.split('=')[1].trim();
    console.log(`[IndexNow] Submitting movie slug: ${slug}`);
    const res = await indexNowService.submitMovieSlugs([slug], { force: true });
    console.log('[IndexNow] Result:', res);
    return;
  }

  const limit = isAll ? 8000 : 1000;
  console.log(`[IndexNow] Submitting catalog batch (limit: ${limit}, force: ${isForce})...`);
  const res = await indexNowService.submitCatalogBatch({ limit, force: isForce });
  console.log('[IndexNow] Submission completed:');
  console.log(`  - URLs submitted: ${res.submitted}`);
  console.log(`  - IndexNow.org status: ${res.indexnow_status || res.status}`);
  console.log(`  - Bing status: ${res.bing_status || 'N/A'}`);
}

main().catch(err => {
  console.error('[IndexNow] Error:', err);
  process.exit(1);
});
