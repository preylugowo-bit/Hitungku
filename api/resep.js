// Vercel serverless function: POST /api/resep { nama }
// Butuh environment variable GEMINI_API_KEY di Vercel.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Gunakan POST.' });
  const nama = String(req.body?.nama || '').trim().slice(0, 80);
  if (!nama) return res.status(400).json({ error: 'Nama menu kosong.' });
  const prompt = `Perkirakan bahan untuk 1 porsi/item menu jualan UMKM Indonesia bernama ${JSON.stringify(nama)}.
Terima menu apa pun, termasuk nama daerah, nama buatan sendiri, atau salah ketik: tebak dari katanya.
Pakai porsi hemat warung kaki lima dan harga pasar tradisional kota kecil di Jawa.
Acuan per porsi: ayam 1 potong 80-100 gram; nasi ditulis sebagai beras 80-100 gram; minyak hanya yang terserap 15-30 ml; bumbu secukupnya. Jangan tambahkan bahan yang tidak wajib.
"pasaran" = perkiraan harga jual 1 porsi menu ini di warung sederhana (rupiah).
Jawab HANYA JSON: {"pasaran":14000,"bahan":[{"nama":"tepung terigu","satuan":"gram","harga":12000,"isi":1000,"pakai":50}]}
satuan: gram, ml, butir, pcs, bungkus, atau buah. harga = rupiah per kemasan, isi = isi kemasan, pakai = dipakai per item. Maksimal 12 bahan.
Jika jelas bukan produk jualan, jawab {"error":"alasan singkat"}.`;
  try {
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    });
    if (!r.ok) throw new Error('Gemini ' + r.status + ' ' + (await r.text()));
    const text = (await r.json()).candidates[0].content.parts.map(p => p.text || '').join('');
    const out = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    if (out.error) return res.status(422).json({ error: out.error });
    const bahan = (out.bahan || []).filter(b => b.nama && b.harga > 0 && b.isi > 0 && b.pakai > 0);
    if (!bahan.length) throw new Error('kosong');
    res.status(200).json({ bahan, pasaran: Number(out.pasaran) || 0 });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: 'AI gagal memperkirakan. Coba lagi.' });
  }
}
