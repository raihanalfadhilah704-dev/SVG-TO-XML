// Vercel Serverless Function: /api/tiktok?url=LINK_TIKTOK
// Mengambil data video lewat tikwm dari sisi server, jadi tidak kena blokir CORS di browser.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const abs = p => (p ? (/^https?:\/\//i.test(p) ? p : 'https://www.tikwm.com' + p) : '');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const u = String((req.query && req.query.url) || '').trim();
  if (!/^https:\/\/([a-z0-9-]+\.)*tiktok\.com\//i.test(u)) {
    return res.status(400).json({ code: -1, msg: 'Link harus berasal dari tiktok.com' });
  }
  let last = 'tidak ada respons';
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch('https://www.tikwm.com/api/', {
        method: 'POST',
        headers: {
          'User-Agent': UA,
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'Accept': 'application/json',
          'Referer': 'https://www.tikwm.com/',
          'Origin': 'https://www.tikwm.com'
        },
        body: new URLSearchParams({ url: u, hd: '1' }).toString(),
        signal: AbortSignal.timeout(15000)
      });
      const j = await r.json();
      if (j && j.code === 0 && j.data) {
        const d = j.data;
        d.play = abs(d.play); d.hdplay = abs(d.hdplay); d.wmplay = abs(d.wmplay); d.music = abs(d.music);
        if (Array.isArray(d.images)) d.images = d.images.map(abs);
        return res.status(200).json(j);
      }
      last = (j && j.msg) || 'link tidak bisa diambil';
      // tikwm gratis dibatasi 1 permintaan/detik: tunggu lalu coba lagi
      if (/limit|second|frequen/i.test(last) && i < 2) { await sleep(1300); continue; }
      return res.status(200).json({ code: -1, msg: last });
    } catch (e) {
      last = e && e.message ? e.message : String(e);
      if (i < 2) await sleep(700);
    }
  }
  // code -2 = server tidak bisa menjangkau tikwm (browser boleh coba jalur cadangan)
  return res.status(502).json({ code: -2, msg: 'Server tidak bisa menghubungi layanan TikTok: ' + last });
};
