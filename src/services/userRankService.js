const RANKS = [
  { level: 1, minXp: 0, title: 'Tân Binh', tier: 'bronze' },
  { level: 2, minXp: 50, title: 'Mọt Phim', tier: 'silver' },
  { level: 3, minXp: 200, title: 'Tín Đồ', tier: 'gold' },
  { level: 4, minXp: 500, title: 'Bạch Kim', tier: 'platinum' },
  { level: 5, minXp: 1200, title: 'Kim Cương', tier: 'diamond' },
  { level: 6, minXp: 2500, title: 'Huyền Thoại', tier: 'legend' }
];

function rankFromXp(xp = 0) {
  const safeXp = Math.max(0, Math.floor(Number(xp) || 0));
  let current = RANKS[0];
  for (const tier of RANKS) {
    if (safeXp >= tier.minXp) current = tier;
  }
  const idx = RANKS.indexOf(current);
  const next = RANKS[idx + 1] || null;
  const span = next ? (next.minXp - current.minXp) : 1;
  const progressPercent = next
    ? Math.min(100, Math.max(0, Math.round(((safeXp - current.minXp) / span) * 100)))
    : 100;

  return {
    xp: safeXp,
    level: current.level,
    title: current.title,
    tier: current.tier,
    nextXp: next ? next.minXp : null,
    progressPercent
  };
}

function createActivityIndex(db) {
  const counts = new Map();
  const add = (userId, key, amount = 1) => {
    if (!userId) return;
    let rec = counts.get(userId);
    if (!rec) {
      rec = { watched: 0, comments: 0, watchlist: 0, ratings: 0 };
      counts.set(userId, rec);
    }
    rec[key] += amount;
  };

  for (const h of db?.history || []) add(h?.user_id, 'watched', 1);
  for (const w of db?.watchlist || []) add(w?.user_id, 'watchlist', 1);
  for (const r of db?.ratings || []) add(r?.user_id, 'ratings', 1);
  for (const c of db?.comments || []) {
    add(c?.user_id, 'comments', 1);
    for (const rep of c?.replies || []) add(rep?.user_id, 'comments', 1);
  }
  return counts;
}

function rankForUser(db, user, activityIndex = null) {
  if (!user?.id) return rankFromXp(0);
  if (user.role === 'admin') return null;
  const index = activityIndex || createActivityIndex(db);
  const rec = index.get(user.id) || { watched: 0, comments: 0, watchlist: 0, ratings: 0 };
  const xp = (rec.watched * 15) + (rec.comments * 10) + (rec.ratings * 8) + (rec.watchlist * 5) + (user.is_vip ? 150 : 0);
  return {
    ...rankFromXp(xp),
    watchedCount: rec.watched,
    commentsCount: rec.comments,
    watchlistCount: rec.watchlist
  };
}

module.exports = {
  RANKS,
  rankFromXp,
  createActivityIndex,
  rankForUser
};
