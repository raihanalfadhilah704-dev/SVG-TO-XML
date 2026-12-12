// api/yt.js — backend YouTube Downloader (Vercel Serverless Function, Node.js)
// Butuh dependency: "@distube/ytdl-core" (lihat package.json)
const ytdl = require('@distube/ytdl-core');

const MAX_SECONDS = 3600; // batasi video maksimal 1 jam supaya tidak timeout

function friendly(e) {
  const m = String((e && e.message) || e);
  if (/sign in|bot|confirm/i.test(m)) return 'YouTube meminta verifikasi dari server ini (anti-bot). Coba lagi nanti atau pakai tab Unduh Video.';
  if (/private|unavailable|not available|removed/i.test(m)) return 'Video privat, dihapus, atau tidak tersedia.';
  if (/age/i.test(m)) return 'Video dibatasi umur, tidak bisa diunduh.';
  return 'Gagal mengambil video: ' + m.slice(0, 160);
}

module.exports = async (req, res) => {
  const { url, itag, dl, n } = req.query || {};
  res.setHeader('Cache-Control', 'no-store');
  if (!url || !ytdl.validateURL(url)) {
    return res.status(400).json({ error: 'Link YouTube tidak valid.' });
  }
  try {
    const info = await ytdl.getInfo(url);
    const vd = info.videoDetails;
    if (+vd.lengthSeconds > MAX_SECONDS) {
      return res.status(413).json({ error: 'Video terlalu panjang (maksimal 1 jam).' });
    }

    if (!dl) {
      const items = [];
      const seen = new Set();
      info.formats
        .filter((f) => f.hasVideo && f.hasAudio && f.container === 'mp4')
        .sort((a, b) => (b.height || 0) - (a.height || 0))
        .forEach((f) => {
          const label = f.qualityLabel || (f.height ? f.height + 'p' : 'Video');
          if (seen.has(label)) return;
          seen.add(label);
          items.push({ label: 'Video ' + label, itag: f.itag, ext: 'mp4' });
        });
      const audio = info.formats
        .filter((f) => f.hasAudio && !f.hasVideo)
        .sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0))[0];
      if (audio) {
        const ext = /webm/.test(audio.mimeType || '') ? 'webm' : 'm4a';
        items.push({ label: 'Audio saja', itag: audio.itag, ext, audio: true });
      }
      const th = vd.thumbnails || [];
      return res.status(200).json({
        title: vd.title,
        author: vd.author && vd.author.name,
        seconds: +vd.lengthSeconds,
        thumb: th.length ? th[th.length - 1].url : '',
        items,
      });
    }

    const f = info.formats.find((x) => String(x.itag) === String(itag));
    if (!f) return res.status(400).json({ error: 'Format tidak ditemukan. Cek video lagi.' });
    const mime = (f.mimeType || 'application/octet-stream').split(';')[0];
    const ext = mime.includes('webm') ? 'webm' : mime.startsWith('audio') ? 'm4a' : 'mp4';
    const name = String(n || vd.title || 'video').replace(/[^\w\- ().]+/g, '').trim().slice(0, 60) || 'video';
    res.setHeader('Content-Type', mime);
    res.setHeader('Content-Disposition', `attachment; filename="${name}.${ext}"; filename*=UTF-8''${encodeURIComponent(name)}.${ext}`);
    if (f.contentLength) res.setHeader('Content-Length', f.contentLength);
    ytdl.downloadFromInfo(info, { format: f })
      .on('error', () => res.end())
      .pipe(res);
  } catch (e) {
    if (!res.headersSent) return res.status(502).json({ error: friendly(e) });
    res.end();
  }
};
