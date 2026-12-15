export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const API_KEY = process.env.SCRAPINGDOG_API_KEY;
  const username = String(req.query.username || "")
    .trim()
    .replace(/^@+/, "");

  if (!API_KEY) {
    return res.status(500).json({
      error: "SCRAPINGDOG_API_KEY belum diatur di Environment Variables Vercel."
    });
  }

  if (!username) {
    return res.status(400).json({
      error: "Username TikTok wajib diisi."
    });
  }

  try {
    const targetUrl = `https://www.tiktok.com/@${encodeURIComponent(username)}`;
    const scrapeUrl =
      "https://api.scrapingdog.com/scrape" +
      `?api_key=${encodeURIComponent(API_KEY)}` +
      `&url=${encodeURIComponent(targetUrl)}` +
      `&dynamic=true`;

    const response = await fetch(scrapeUrl, {
      method: "GET",
      headers: {
        Accept: "text/html,application/json"
      }
    });

    const html = await response.text();

    if (!response.ok) {
      return res.status(response.status).json({
        error: `Scrapingdog gagal mengambil profil (HTTP ${response.status}).`,
        detail: html.slice(0, 250)
      });
    }

    const match = html.match(
      /<script[^>]*id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/
    );

    if (!match || !match[1]) {
      return res.status(502).json({
        error: "Data profil TikTok tidak ditemukan di halaman (akun mungkin privat atau terblokir)."
      });
    }

    let parsed;
    try {
      parsed = JSON.parse(match[1]);
    } catch {
      return res.status(502).json({
        error: "Gagal memparsing data JSON dari halaman TikTok."
      });
    }

    const userDetail =
      parsed?.__DEFAULT_SCOPE__?.["webapp.user-detail"]?.userInfo || {};

    const user = userDetail.user || {};
    const stats = userDetail.stats || {};

    if (!user.uniqueId && !user.nickname) {
      return res.status(404).json({
        error: "Username TikTok tidak ditemukan."
      });
    }

    const avatar =
      user.avatarLarger ||
      user.avatarMedium ||
      user.avatarThumb ||
      "";

    const followers = Number(
      stats.followerCount ??
      stats.followers ??
      user.followerCount ??
      0
    ) || 0;

    const likes = Number(
      stats.heartCount ??
      stats.heart ??
      stats.likes ??
      user.heartCount ??
      0
    ) || 0;

    return res.status(200).json({
      username: user.uniqueId || username,
      name: user.nickname || user.uniqueId || username,
      bio: String(user.signature || ""),
      avatar,
      followers,
      likes
    });
  } catch (error) {
    return res.status(500).json({
      error: "Gagal memproses permintaan profil TikTok.",
      detail: error?.message || String(error)
    });
  }
}
