#!/usr/bin/env node
'use strict';

const streamHealth = require('../src/services/streamHealthService');
const kkphimService = require('../src/services/kkphimService');
const shortflixService = require('../src/services/shortflixService');

async function main() {
  const args = process.argv.slice(2);
  const slugArg = args.find(a => a.startsWith('--slug='));

  console.log('[StreamHealth] Scanning movie streams for availability...');

  if (slugArg) {
    const slug = slugArg.split('=')[1].trim();
    console.log(`[StreamHealth] Checking movie: ${slug}`);
    const res = await streamHealth.scanMovieStreams(slug);
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  // Check latest movies + latest short drama
  console.log('[StreamHealth] Checking latest movies from home feed...');
  const home = typeof kkphimService.getHomeData === 'function' ? await kkphimService.getHomeData() : await kkphimService.getHome?.();
  const movies = (home?.items || home?.data?.items || home?.latest || []).slice(0, 5);

  for (const m of movies) {
    process.stdout.write(`- Phim "${m.name}" (${m.slug}): `);
    try {
      const res = await streamHealth.scanMovieStreams(m.slug, { kkphimService });
      const healthyCount = res.report.filter(r => r.healthy).length;
      console.log(`${healthyCount}/${res.report.length} servers OK (${res.report.map(r => `${r.server}: ${r.healthy ? 'OK' : 'FAIL'}`).join(', ')})`);
    } catch (e) {
      console.log(`Error: ${e.message}`);
    }
  }

  console.log('\n[StreamHealth] Checking latest Short Drama from ShortFlix...');
  try {
    const shortCat = await shortflixService.getCatalog({ limit: 3 });
    for (const s of (shortCat.items || []).slice(0, 3)) {
      process.stdout.write(`- Short Drama "${s.name}" (${s.slug}): `);
      const st = await shortflixService.getStreams(s.slug, 1);
      const ep1Url = st.servers?.[0]?.url;
      if (ep1Url) {
        const probe = await streamHealth.probeStream(ep1Url);
        console.log(`Server 1080p: ${probe.healthy ? 'OK (' + probe.latencyMs + 'ms)' : 'FAIL'}`);
      } else {
        console.log('No stream url found');
      }
    }
  } catch (e) {
    console.log(`ShortFlix check error: ${e.message}`);
  }

  console.log('\n[StreamHealth] Scan complete.');
}

main().catch(err => {
  console.error('[StreamHealth] Fatal error:', err);
  process.exit(1);
});
