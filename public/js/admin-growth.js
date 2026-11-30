(function (root) {
  'use strict';

  let currentCandidates = [];
  let generatedBatches = [];

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toast(message, type = 'info') {
    if (typeof root.showToast === 'function') {
      root.showToast(message, type);
    } else {
      console.log(`[Toast ${type}]`, message);
    }
  }

  function formatTime(iso) {
    if (!iso) return 'Chưa có';
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ' + d.toLocaleDateString('vi-VN');
    } catch (_) {
      return iso;
    }
  }

  function getPlatformBadge(platform) {
    const p = String(platform || '').toLowerCase();
    switch (p) {
      case 'threads':
        return '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-neutral-800 text-white border border-neutral-700">Threads</span>';
      case 'telegram':
        return '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/20 text-sky-400 border border-sky-500/30">Telegram</span>';
      case 'tiktok':
        return '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">TikTok</span>';
      case 'facebook':
        return '<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-500/20 text-blue-400 border border-blue-500/30">Facebook</span>';
      default:
        return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-surface-container-highest text-on-surface-variant">${escapeHtml(p)}</span>`;
    }
  }

  // --- Main Data Loader ---
  async function loadGrowthDashboard() {
    try {
      if (!root.API || typeof root.API.getAdminGrowthStats !== 'function') return;
      const [statsData, candidates] = await Promise.all([
        root.API.getAdminGrowthStats().catch(() => null),
        root.API.getAdminGrowthAutoMovies(25).catch(() => [])
      ]);

      if (statsData) {
        renderKpiCards(statsData);
        renderBotAccounts(statsData.botStats?.accounts || []);
        renderDistributionStatus(statsData.distribution);
      }

      if (Array.isArray(candidates) && candidates.length) {
        currentCandidates = candidates;
        renderCandidateMoviesDropdown(candidates);
        const elMoviesCount = document.getElementById('growth-stat-movies-count');
        if (elMoviesCount) elMoviesCount.textContent = `${candidates.length} phim`;
      }
    } catch (err) {
      console.error('[GrowthDashboard] Error loading data:', err);
    }
  }

  function renderKpiCards(data) {
    const bot = data.botStats || {};

    const elTotalBot = document.getElementById('growth-stat-bot-total');
    if (elTotalBot) elTotalBot.textContent = `${bot.activeAccounts || 0} / ${bot.totalAccounts || 0}`;

    const elActionsToday = document.getElementById('growth-stat-bot-actions');
    if (elActionsToday) elActionsToday.textContent = `${bot.dailyActionsToday || 0} / ${bot.maxDailyCapacity || 0}`;
  }

  function renderDistributionStatus(dist = {}) {
    const elFb = document.getElementById('growth-dist-fb');
    if (elFb) {
      elFb.className = dist.facebook?.configured
        ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-500/15 text-blue-400 border border-blue-500/30'
        : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-surface-container-highest text-on-surface-variant';
      elFb.innerHTML = dist.facebook?.configured
        ? '<span class="material-symbols-outlined text-[15px]">check_circle</span> FB Reels: Đã Kết Nối'
        : '<span class="material-symbols-outlined text-[15px]">cancel</span> FB Reels: Chưa Bật';
    }

    const elTg = document.getElementById('growth-dist-tg');
    if (elTg) {
      elTg.className = dist.telegram?.configured
        ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-sky-500/15 text-sky-400 border border-sky-500/30'
        : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-surface-container-highest text-on-surface-variant';
      elTg.innerHTML = dist.telegram?.configured
        ? '<span class="material-symbols-outlined text-[15px]">check_circle</span> Telegram: Đã Kết Nối'
        : '<span class="material-symbols-outlined text-[15px]">cancel</span> Telegram: Chưa Bật';
    }
  }

  function renderBotAccounts(accounts) {
    const tbody = document.getElementById('growth-bot-table-body');
    if (!tbody) return;

    if (!accounts.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center py-6 text-on-surface-variant text-sm">Chưa có tài khoản clone nào. Bấm "+ Thêm Tài Khoản" để thiết lập dàn bot.</td></tr>';
      return;
    }

    tbody.innerHTML = accounts.map(acc => {
      const isActive = acc.status === 'active';
      const pct = Math.min(100, Math.round(((acc.daily_count || 0) / (acc.max_daily || 1)) * 100));
      return `
        <tr class="border-b border-surface-container-highest/40 hover:bg-surface-container-high/40 transition-colors">
          <td class="py-3 px-4">${getPlatformBadge(acc.platform)}</td>
          <td class="py-3 px-4 font-semibold text-sm text-on-surface">${escapeHtml(acc.username)}</td>
          <td class="py-3 px-4">
            <div class="flex items-center gap-2">
              <span class="text-xs font-bold text-on-surface">${acc.daily_count || 0}/${acc.max_daily || 20}</span>
              <div class="w-16 h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
                <div class="h-full bg-primary" style="width: ${pct}%"></div>
              </div>
            </div>
          </td>
          <td class="py-3 px-4">
            <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${isActive ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : 'bg-surface-container-highest text-on-surface-variant'}">
              ${isActive ? 'Hoạt động' : 'Tạm dừng'}
            </span>
          </td>
          <td class="py-3 px-4 text-xs text-on-surface-variant">${formatTime(acc.last_action)}</td>
          <td class="py-3 px-4 text-right">
            <div class="inline-flex items-center gap-1.5">
              <button type="button" class="btn-toggle-bot-acc p-1.5 rounded-lg hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer" data-id="${escapeHtml(acc.id)}" title="${isActive ? 'Tạm dừng tài khoản' : 'Kích hoạt lại'}">
                <span class="material-symbols-outlined text-[18px]">${isActive ? 'pause_circle' : 'play_circle'}</span>
              </button>
              <button type="button" class="btn-delete-bot-acc p-1.5 rounded-lg hover:bg-rose-500/20 text-on-surface-variant hover:text-rose-400 transition-colors cursor-pointer" data-id="${escapeHtml(acc.id)}" title="Xóa tài khoản này">
                <span class="material-symbols-outlined text-[18px]">delete</span>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderCandidateMoviesDropdown(candidates) {
    const select = document.getElementById('seed-auto-movie-select');
    if (!select) return;

    select.innerHTML = candidates.map(c => `
      <option value="${escapeHtml(c.slug)}" data-title="${escapeHtml(c.title)}">
        🎬 ${escapeHtml(c.title)} (${c.year || 'Mới'}) — /phim/${escapeHtml(c.slug)}
      </option>
    `).join('');
  }

  function renderAutoBatchSeeds(batchList) {
    const container = document.getElementById('seed-samples-container');
    const copyAllBtn = document.getElementById('btn-copy-all-seeds');
    if (!container) return;

    if (!batchList.length) {
      container.innerHTML = '<p class="text-xs text-on-surface-variant italic">Không có bình luận nào được sinh.</p>';
      if (copyAllBtn) copyAllBtn.classList.add('hidden');
      return;
    }

    generatedBatches = batchList;
    if (copyAllBtn) copyAllBtn.classList.remove('hidden');

    container.innerHTML = batchList.map((item, mIdx) => `
      <div class="p-4 rounded-2xl bg-surface-container border border-surface-container-highest/60 space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-surface-container-highest/40 pb-2.5">
          <div class="flex items-center gap-2">
            <span class="p-1 rounded-lg bg-primary/20 text-primary material-symbols-outlined text-[18px]">movie</span>
            <div>
              <span class="font-bold text-sm text-on-surface">${escapeHtml(item.movie)}</span>
              <span class="text-xs text-on-surface-variant ml-1 font-mono">(${item.year || '2026'})</span>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener" class="text-xs text-primary hover:underline font-mono">
              ${escapeHtml(item.url)}
            </a>
            <button type="button" class="btn-copy-movie-seeds px-2.5 py-1 rounded-lg bg-surface-container-highest hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1" data-midx="${mIdx}">
              <span class="material-symbols-outlined text-[13px]">content_copy</span>
              <span>Copy toàn bộ phim này</span>
            </button>
          </div>
        </div>

        <div class="space-y-2">
          ${item.comments.map((comment) => `
            <div class="p-2.5 rounded-xl bg-surface-container-low border border-surface-container-highest/50 flex items-start justify-between gap-3 group hover:border-primary/40 transition-colors">
              <div class="text-xs text-on-surface flex-1 leading-relaxed break-words">${escapeHtml(comment)}</div>
              <button type="button" class="btn-copy-single-seed px-2 py-1 rounded-lg bg-surface-container-highest hover:bg-primary hover:text-white text-on-surface-variant text-[11px] font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1" data-text="${escapeHtml(comment)}">
                <span class="material-symbols-outlined text-[13px]">content_copy</span>
                <span>Copy</span>
              </button>
            </div>
          `).join('')}
        </div>
      </div>
    `).join('');

    // Bind individual copy buttons
    container.querySelectorAll('.btn-copy-single-seed').forEach(btn => {
      btn.addEventListener('click', () => {
        const txt = btn.dataset.text;
        navigator.clipboard.writeText(txt).then(() => {
          const original = btn.innerHTML;
          btn.innerHTML = '<span class="material-symbols-outlined text-[13px] text-emerald-400">check</span> Đã chép!';
          btn.classList.add('bg-emerald-500/20', 'text-emerald-300');
          setTimeout(() => {
            btn.innerHTML = original;
            btn.classList.remove('bg-emerald-500/20', 'text-emerald-300');
          }, 1500);
        }).catch(() => {
          toast('Không thể copy vào clipboard', 'error');
        });
      });
    });

    // Bind copy movie seeds
    container.querySelectorAll('.btn-copy-movie-seeds').forEach(btn => {
      btn.addEventListener('click', () => {
        const mIdx = parseInt(btn.dataset.midx, 10);
        const item = generatedBatches[mIdx];
        if (!item || !item.comments.length) return;
        const allText = item.comments.join('\n\n');
        navigator.clipboard.writeText(allText).then(() => {
          toast(`Đã chép ${item.comments.length} mẫu bình luận của phim "${item.movie}"!`, 'success');
        });
      });
    });
  }

  // --- Bind Event Handlers ---
  function bindGrowthEvents() {
    // 1. Sub-tab switching inside tab-social
    const subnavBtns = document.querySelectorAll('.growth-subnav-btn');
    subnavBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.subtab;
        subnavBtns.forEach(b => {
          b.classList.remove('bg-primary', 'text-white');
          b.classList.add('bg-surface-container', 'text-on-surface-variant');
        });
        btn.classList.add('bg-primary', 'text-white');
        btn.classList.remove('bg-surface-container', 'text-on-surface-variant');

        const growthPane = document.getElementById('growth-weapons-pane');
        const officialPane = document.getElementById('growth-official-pane');

        if (target === 'weapons') {
          if (growthPane) growthPane.classList.remove('hidden');
          if (officialPane) officialPane.classList.add('hidden');
          loadGrowthDashboard();
        } else {
          if (growthPane) growthPane.classList.add('hidden');
          if (officialPane) officialPane.classList.remove('hidden');
        }
      });
    });

    // 2. Open / Close Add Bot Account Modal
    const btnOpenAddBot = document.getElementById('btn-open-add-bot-modal');
    const modalAddBot = document.getElementById('modal-add-bot-account');
    const btnCloseAddBot = document.getElementById('btn-close-add-bot');
    const btnCancelAddBot = document.getElementById('btn-cancel-add-bot');

    if (btnOpenAddBot && modalAddBot) {
      btnOpenAddBot.addEventListener('click', () => {
        modalAddBot.classList.remove('hidden');
      });
    }
    const closeAddModal = () => {
      if (modalAddBot) modalAddBot.classList.add('hidden');
    };
    if (btnCloseAddBot) btnCloseAddBot.addEventListener('click', closeAddModal);
    if (btnCancelAddBot) btnCancelAddBot.addEventListener('click', closeAddModal);

    // 3. Form Submit Add Bot Account
    const formAddBot = document.getElementById('form-add-bot-account');
    if (formAddBot) {
      formAddBot.addEventListener('submit', async (e) => {
        e.preventDefault();
        const platform = document.getElementById('bot-acc-platform')?.value;
        const username = document.getElementById('bot-acc-username')?.value;
        const token = document.getElementById('bot-acc-token')?.value;
        const proxy = document.getElementById('bot-acc-proxy')?.value;
        const maxDaily = document.getElementById('bot-acc-max-daily')?.value;

        try {
          await root.API.addAdminGrowthBotAccount({
            platform,
            username,
            token,
            proxy: proxy || null,
            max_daily: maxDaily || 20
          });
          toast('Đã thêm tài khoản bot clone thành công!', 'success');
          formAddBot.reset();
          closeAddModal();
          await loadGrowthDashboard();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    }

    // 4. Delegated Actions: Toggle & Delete Bot Account
    const botTbody = document.getElementById('growth-bot-table-body');
    if (botTbody) {
      botTbody.addEventListener('click', async (e) => {
        const toggleBtn = e.target.closest('.btn-toggle-bot-acc');
        if (toggleBtn) {
          const id = toggleBtn.dataset.id;
          try {
            const res = await root.API.toggleAdminGrowthBotAccount(id);
            toast(res.message || 'Đã đổi trạng thái tài khoản', 'info');
            await loadGrowthDashboard();
          } catch (err) {
            toast(err.message, 'error');
          }
          return;
        }

        const deleteBtn = e.target.closest('.btn-delete-bot-acc');
        if (deleteBtn) {
          const id = deleteBtn.dataset.id;
          if (confirm(`Bạn có chắc muốn xóa tài khoản bot "${id}"?`)) {
            try {
              await root.API.deleteAdminGrowthBotAccount(id);
              toast('Đã xóa tài khoản bot', 'info');
              await loadGrowthDashboard();
            } catch (err) {
              toast(err.message, 'error');
            }
          }
        }
      });
    }

    // 5. 100% Auto Batch Seeding Generation (Header Button & Sub-pane Button)
    const runAutoBatch = async () => {
      const perMovieCount = parseInt(document.getElementById('seed-per-movie-count')?.value || '3', 10);
      const btnHeader = document.getElementById('btn-auto-batch-seed');
      const btnPane = document.getElementById('btn-run-auto-batch');

      if (btnHeader) {
        btnHeader.disabled = true;
        btnHeader.innerHTML = '<span class="material-symbols-outlined text-[18px] animate-spin">progress_activity</span> Đang quét phim & sinh mẫu...';
      }
      if (btnPane) {
        btnPane.disabled = true;
        btnPane.innerHTML = '<span class="material-symbols-outlined text-[16px] animate-spin">progress_activity</span> Đang sinh...';
      }

      try {
        const batch = await root.API.generateAdminGrowthAutoBatch({
          movieCount: 6,
          commentsPerMovie: perMovieCount
        });
        renderAutoBatchSeeds(batch);
        toast(`Đã tự động quét kho và sinh bình luận seeding cho ${batch.length} phim hot!`, 'success');
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        if (btnHeader) {
          btnHeader.disabled = false;
          btnHeader.innerHTML = '<span class="material-symbols-outlined text-[18px]">bolt</span> <span>Quét & Sinh Seeding Tự Động (1-Click)</span>';
        }
        if (btnPane) {
          btnPane.disabled = false;
          btnPane.innerHTML = '<span class="material-symbols-outlined text-[16px]">bolt</span> <span>Quét & Sinh Tự Động</span>';
        }
      }
    };

    const btnHeaderBatch = document.getElementById('btn-auto-batch-seed');
    if (btnHeaderBatch) btnHeaderBatch.addEventListener('click', runAutoBatch);

    const btnPaneBatch = document.getElementById('btn-run-auto-batch');
    if (btnPaneBatch) btnPaneBatch.addEventListener('click', runAutoBatch);

    // 6. Generate for Single Selected Movie from Dropdown
    const btnSeedSingle = document.getElementById('btn-seed-selected-movie');
    if (btnSeedSingle) {
      btnSeedSingle.addEventListener('click', async () => {
        const select = document.getElementById('seed-auto-movie-select');
        const selectedOpt = select?.options[select.selectedIndex];
        const slug = selectedOpt?.value;
        const title = selectedOpt?.dataset.title;
        const perMovieCount = parseInt(document.getElementById('seed-per-movie-count')?.value || '3', 10);

        if (!slug || !title) {
          toast('Vui lòng chọn một phim trong danh sách!', 'warning');
          return;
        }

        btnSeedSingle.disabled = true;
        btnSeedSingle.innerHTML = '<span class="material-symbols-outlined text-[16px] animate-spin">progress_activity</span> Đang tạo...';

        try {
          const res = await root.API.generateAdminGrowthSeed({ title, slug, count: perMovieCount });
          renderAutoBatchSeeds([
            {
              movie: title,
              slug,
              year: new Date().getFullYear(),
              url: `https://cineviet.live/phim/${encodeURIComponent(slug)}`,
              comments: res.samples || []
            }
          ]);
          toast(`Đã sinh ${res.samples?.length || 0} mẫu bình luận cho "${title}"!`, 'success');
        } catch (err) {
          toast(err.message, 'error');
        } finally {
          btnSeedSingle.disabled = false;
          btnSeedSingle.innerHTML = '<span class="material-symbols-outlined text-[16px] text-primary">play_arrow</span> <span>Sinh Phim Đã Chọn</span>';
        }
      });
    }

    // 7. Copy All Generated Seeds Across All Movies
    const btnCopyAll = document.getElementById('btn-copy-all-seeds');
    if (btnCopyAll) {
      btnCopyAll.addEventListener('click', () => {
        if (!generatedBatches.length) return;
        const fullText = generatedBatches.map(item => {
          return `=== [Phim: ${item.movie} (${item.url})] ===\n` + item.comments.join('\n\n');
        }).join('\n\n----------------------------------------\n\n');

        navigator.clipboard.writeText(fullText).then(() => {
          toast(`Đã sao chép toàn bộ bình luận của ${generatedBatches.length} phim vào clipboard!`, 'success');
        }).catch(() => {
          toast('Không thể copy vào clipboard', 'error');
        });
      });
    }
  }

  // --- Export and Hook onto Tab Switch ---
  root.loadAdminGrowthTab = loadGrowthDashboard;

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
      bindGrowthEvents();
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
