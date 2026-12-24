// Vercel serverless function: POST /api/resep { nama }
// Butuh environment variable ANTHROPIC_API_KEY di Vercel.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Gunakan POST.' });
  const nama = String(req.body?.nama || '').trim().slice(0, 80);
  if (!nama) return res.status(400).json({ error: 'Nama menu kosong.' });
  const prompt = `Perkirakan bahan untuk 1 porsi/item menu jualan UMKM Indonesia bernama ${JSON.stringify(nama)}.
Terima menu apa pun, termasuk nama daerah, nama buatan sendiri, atau salah ketik: tebak dari katanya.
Jawab HANYA JSON: {"bahan":[{"nama":"tepung terigu","satuan":"gram","harga":12000,"isi":1000,"pakai":50}]}
satuan: gram, ml, butir, pcs, bungkus, atau buah. harga = rupiah per kemasan, isi = isi kemasan, pakai = dipakai per item. Maksimal 12 bahan.
Jika jelas bukan produk jualan, jawab {"error":"alasan singkat"}.`;
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 2000, messages: [{ role: 'user', content: prompt }] }),
    });
    if (!r.ok) throw new Error('API ' + r.status);
    const text = (await r.json()).content.map(c => c.text || '').join('');
    const out = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    if (out.error) return res.status(422).json({ error: out.error });
    const bahan = (out.bahan || []).filter(b => b.nama && b.harga > 0 && b.isi > 0 && b.pakai > 0);
    if (!bahan.length) throw new Error('kosong');
    res.status(200).json({ bahan });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: 'AI gagal memperkirakan. Coba lagi.' });
  }
}
