const DEFAULT_CONFIG = {
  cnTags: ["𝙁𝙩 𝙓𝙉𝙍", "𝐗𝐍𝐑", "𝙓𝙄𝙊𝙉𝘼𝙍𝘼"],
  requiredBio: "part of xionara community",
  backgroundPreset: "ios-aurora", // "ios-aurora" | "titanium-blue" | "midnight-oled" | "custom"
  customBgUrl: "",
  updatedAt: null
};

async function readStoredConfig() {
  const url = (process.env.UPSTASH_REDIS_REST_URL || "").trim();
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || "").trim();

  if (!url || !token) {
    return { ...DEFAULT_CONFIG, storage: "memory-default" };
  }

  const res = await fetch(`${url}/get/xionara_liquid_config`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const data = await res.json();

  if (!data?.result) {
    return { ...DEFAULT_CONFIG, storage: "upstash-redis" };
  }

  const parsed = typeof data.result === "string" ? JSON.parse(data.result) : data.result;
  return {
    ...DEFAULT_CONFIG,
    ...parsed,
    storage: "upstash-redis"
  };
}

async function writeStoredConfig(nextConfig) {
  const url = (process.env.UPSTASH_REDIS_REST_URL || "").trim();
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || "").trim();

  if (!url || !token) {
    return { savedPersistent: false };
  }

  const payload = JSON.stringify(nextConfig);
  const res = await fetch(`${url}/set/xionara_liquid_config`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    throw new Error("Gagal menyimpan ke Upstash Redis.");
  }
  return { savedPersistent: true };
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-admin-pin");

  if (req.method === "OPTIONS") return res.status(200).end();

  if (req.method === "GET") {
    try {
      const cfg = await readStoredConfig();
      return res.status(200).json(cfg);
    } catch (err) {
      return res.status(500).json({ error: err.message || "Gagal memuat config." });
    }
  }

  if (req.method === "POST") {
    const adminPin = (process.env.ADMIN_PANEL_PIN || "").trim();
    const providedPin = String(req.headers["x-admin-pin"] || req.body?.pin || "").trim();

    if (!adminPin) {
      return res.status(500).json({
        error: "ADMIN_PANEL_PIN belum diatur di Environment Variables Vercel."
      });
    }

    if (!providedPin || providedPin !== adminPin) {
      return res.status(401).json({ error: "PIN Admin salah." });
    }

    try {
      const current = await readStoredConfig();
      const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});

      const nextCnTags = Array.isArray(body.cnTags)
        ? [...new Set(body.cnTags.map(t => String(t || "").trim()).filter(Boolean))]
        : current.cnTags;

      const nextBio =
        typeof body.requiredBio === "string" && body.requiredBio.trim()
          ? body.requiredBio.trim()
          : current.requiredBio;

      const validPresets = ["ios-aurora", "titanium-blue", "midnight-oled", "custom"];
      const nextPreset = validPresets.includes(body.backgroundPreset)
        ? body.backgroundPreset
        : current.backgroundPreset;

      const nextCustomBg =
        typeof body.customBgUrl === "string"
          ? body.customBgUrl.trim()
          : current.customBgUrl;

      const updatedConfig = {
        cnTags: nextCnTags,
        requiredBio: nextBio,
        backgroundPreset: nextPreset,
        customBgUrl: nextCustomBg,
        updatedAt: new Date().toISOString()
      };

      const persistInfo = await writeStoredConfig(updatedConfig);

      return res.status(200).json({
        ok: true,
        ...updatedConfig,
        ...persistInfo
      });
    } catch (err) {
      return res.status(500).json({ error: err.message || "Gagal menyimpan config." });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
  }
