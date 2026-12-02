// AURO · /api/leaders: Hyperliquid's public leaderboard is a ~40 MB file. This trims it to the top 100 accounts per
// window and lets Vercel's edge cache the result for ten minutes, so visitors download a few kilobytes instead.
module.exports = async (req, res) => {
  try {
    const r = await fetch('https://stats-data.hyperliquid.xyz/Mainnet/leaderboard', { headers: { accept: 'application/json' } });
    if (!r.ok) throw new Error('upstream ' + r.status);
    const rows = (await r.json()).leaderboardRows || [];
    const pick = w => rows.map(x => { const p = Object.fromEntries(x.windowPerformances || [])[w] || {}; return { a: x.ethAddress, n: x.displayName || null, av: +x.accountValue || 0, pnl: +p.pnl, roi: +p.roi, vlm: +p.vlm || 0 }; })
      .filter(x => Number.isFinite(x.pnl)).sort((a, b) => b.pnl - a.pnl).slice(0, 100);
    const out = { at: Date.now(), total: rows.length, day: pick('day'), week: pick('week'), month: pick('month'), allTime: pick('allTime') };
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1800');
    res.end(JSON.stringify(out));
  } catch (e) {
    res.statusCode = 502; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ error: 'leaderboard unavailable' }));
  }
};
