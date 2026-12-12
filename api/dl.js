// Vercel Serverless Function: /api/dl?u=URL_FILE&n=nama.mp4
// Mengalirkan file ke pengguna sebagai unduhan asli (Content-Disposition: attachment).
// Hanya host TikTok/tikwm yang diizinkan, supaya endpoint ini tidak jadi proxy terbuka.
const { Readable } = require('stream');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const OK = /(^|\.)(tikwm\.com|tiktokcdn(-[a-z]+)?\.com|tiktokv\.(com|us|eu)|byteoversea\.com|ibytedtos\.com|ibyteimg\.com|muscdn\.com)$/i;
const TYPES = { mp4: 'video/mp4', mp3: 'audio/mpeg', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', png: 'image/png' };

const allowed = s => { try { const x = new URL(s); return x.protocol === 'https:' && OK.test(x.hostname); } catch (_) { return false; } };

module.exports = async (req, res) => {
  const u = String((req.query && req.query.u) || '');
  let name = String((req.query && req.query.n) || 'video.mp4').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'video.mp4';
  if (!allowed(u)) return res.status(400).send('Host tidak diizinkan');
  try {
    const r = await fetch(u, {
      redirect: 'follow',
      headers: { 'User-Agent': UA, 'Referer': 'https://www.tikwm.com/' },
      signal: AbortSignal.timeout(25000)
    });
    if (!allowed(r.url)) return res.status(400).send('Pengalihan ke host tidak diizinkan');
    if (!r.ok || !r.body) return res.status(502).send('Sumber file menolak (HTTP ' + r.status + ')');
    const ext = (name.split('.').pop() || '').toLowerCase();
    res.setHeader('Content-Type', TYPES[ext] || r.headers.get('content-type') || 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment; filename="' + name + '"; filename*=UTF-8\'\'' + encodeURIComponent(name));
    const len = r.headers.get('content-length');
    if (len) res.setHeader('Content-Length', len);
    res.setHeader('Cache-Control', 'no-store');
    const s = Readable.fromWeb(r.body);
    s.on('error', () => res.destroy());
    s.pipe(res);
  } catch (e) {
    if (!res.headersSent) res.status(502).send('Gagal mengunduh: ' + (e && e.message ? e.message : e));
    else res.destroy();
  }
};
