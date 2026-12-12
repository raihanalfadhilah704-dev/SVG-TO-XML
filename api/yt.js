const ytdl = require('@distube/ytdl-core');

// Opsional: isi env YT_COOKIES (JSON array cookie YouTube) agar tidak diblokir "bukan bot"
let agent;
try {
  if (process.env.YT_COOKIES) agent = ytdl.createAgent(JSON.parse(process.env.YT_COOKIES));
} catch (_) {}
const opt = agent ? { agent } : {};

const clean = (s) => String(s || 'video').replace(/[\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'video';

function extOf(f) {
  const mime = (f.mimeType || '').split(';')[0];
  if (f.hasVideo) return mime.includes('webm') ? 'webm' : 'mp4';
  return mime.includes('webm') ? 'webm' : 'm4a';
}

module.exports = async (req, res) => {
  const { url, dl, itag, n } = req.query;
  if (!url || !ytdl.validateURL(url)) {
    return res.status(400).json({ error: 'Link YouTube tidak valid.' });
  }
  try {
    const info = await ytdl.getInfo(url, opt);

    if (dl) {
      const f = info.formats.find((x) => String(x.itag) === String(itag));
      if (!f) return res.status(404).json({ error: 'Format tidak ditemukan.' });
      const name = clean(n || info.videoDetails.title);
      const file = `${name}.${extOf(f)}`;
      res.setHeader('Content-Type', (f.mimeType || 'application/octet-stream').split(';')[0]);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${file.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(file)}`
      );
      if (f.contentLength) res.setHeader('Content-Length', f.contentLength);
      res.setHeader('Cache-Control', 'no-store');
      const stream = ytdl.downloadFromInfo(info, { format: f, ...opt });
      stream.on('error', () => res.destroy());
      req.on('close', () => stream.destroy());
      stream.pipe(res);
      return;
    }

    const items = [];
    const seen = new Set();
    info.formats
      .filter((f) => f.hasVideo && f.hasAudio && f.height)
      .sort((a, b) => b.height - a.height)
      .forEach((f) => {
        const key = f.height + extOf(f);
        if (seen.has(key)) return;
        seen.add(key);
        items.push({ itag: f.itag, label: `Video ${f.qualityLabel || f.height + 'p'}`, ext: extOf(f), audio: false });
      });
    const audio = info.formats
      .filter((f) => f.hasAudio && !f.hasVideo)
      .sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0))[0];
    if (audio) items.push({ itag: audio.itag, label: 'Audio saja', ext: extOf(audio), audio: true });

    const d = info.videoDetails;
    const thumbs = d.thumbnails || [];
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      title: d.title,
      author: d.author && d.author.name,
      seconds: +d.lengthSeconds || 0,
      thumb: thumbs.length ? thumbs[thumbs.length - 1].url : '',
      items,
    });
  } catch (e) {
    const m = String((e && e.message) || e);
    const bot = /sign in|bot|confirm/i.test(m);
    return res.status(502).json({
      error: bot
        ? 'YouTube memblokir server ini (dianggap bot). Isi env YT_COOKIES di Vercel, atau pakai instance Cobalt sendiri.'
        : 'Gagal mengambil video: ' + m.slice(0, 160),
    });
  }
};
