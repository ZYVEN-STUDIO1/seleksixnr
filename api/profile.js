export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const API_KEY = process.env.EULERSTREAM_API_KEY;
  const username = String(req.query.username || "")
    .trim()
    .replace(/^@+/, "");

  if (!API_KEY) {
    return res.status(500).json({
      error: "EULERSTREAM_API_KEY belum diatur di Vercel."
    });
  }

  if (!username) {
    return res.status(400).json({
      error: "Username TikTok wajib diisi."
    });
  }

  try {
    const url =
      "https://api.eulerstream.com/tiktok/users/" +
      encodeURIComponent(username) + "/basic";

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "x-api-key": API_KEY,
        "Accept": "application/json"
      }
    });

    const raw = await response.text();
    let data;

    try {
      data = JSON.parse(raw);
    } catch {
      return res.status(502).json({
        error: "Respons EulerStream bukan JSON.",
        detail: raw.slice(0, 250)
      });
    }

    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.message || data?.error || "EulerStream request gagal.",
        detail: data
      });
    }

    const user = data?.data?.user || data?.user || data?.data;
    const stats =
      data?.data?.stats ||
      data?.stats ||
      user?.stats ||
      {};

    if (!user || typeof user !== "object") {
      return res.status(502).json({
        error: "Profil tidak ditemukan dalam respons API.",
        response: data
      });
    }

    const followers =
      stats.followerCount ??
      stats.followers ??
      user.followerCount ??
      user.followers ??
      0;

    const likes =
      stats.heartCount ??
      stats.heart ??
      stats.likes ??
      user.heartCount ??
      user.likes ??
      0;

    const following =
      stats.followingCount ??
      stats.following ??
      user.followingCount ??
      user.following ??
      0;

    return res.status(200).json({
      username: user.uniqueId || user.username || username,
      name: user.nickname || user.name || username,
      bio:
        user.signature ||
        user.bio ||
        user.bioDescription ||
        user.bio_description ||
        "",
      avatar:
        user.avatarLarger ||
        user.avatarMedium ||
        user.avatarThumb ||
        user.avatar_url ||
        user.avatar_large_url ||
        "",
      followers: Number(followers) || 0,
      likes: Number(likes) || 0,
      following: Number(following) || 0
    });
  } catch (error) {
    return res.status(500).json({
      error: "Gagal terhubung ke EulerStream.",
      detail: error?.message || String(error)
    });
  }
      }
