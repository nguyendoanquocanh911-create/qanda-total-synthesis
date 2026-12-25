let schemaInitPromise = null;

function ensureSchema(db) {
  if (!schemaInitPromise) {
    schemaInitPromise = (async () => {
      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS syntheses (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            year INTEGER,
            payload_json TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
          )`
        )
        .run();

      await db
        .prepare(
          `CREATE TABLE IF NOT EXISTS media (
            id TEXT PRIMARY KEY,
            entry_id TEXT NOT NULL,
            slot TEXT NOT NULL,
            data_url TEXT NOT NULL,
            created_at TEXT NOT NULL
          )`
        )
        .run();

      await db
        .prepare(`CREATE INDEX IF NOT EXISTS idx_media_entry ON media(entry_id)`)
        .run();
    })().catch((err) => {
      schemaInitPromise = null;
      throw err;
    });
  }
  return schemaInitPromise;
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function extractMediaId(value) {
  if (typeof value !== "string") return null;
  const prefix = "/api/media/";
  if (!value.startsWith(prefix)) return null;
  return decodeURIComponent(value.slice(prefix.length));
}

async function processEntryMedia(db, rawEntry) {
  const entry = structuredClone(rawEntry);
  const now = new Date().toISOString();
  const keptMediaIds = new Set();
  const newInserts = [];

  const handleField = (currentValue, slot) => {
    if (!currentValue || typeof currentValue !== "string") return "";

    const existingId = extractMediaId(currentValue);
    if (existingId) {
      keptMediaIds.add(existingId);
      return currentValue;
    }

    if (currentValue.startsWith("data:image/")) {
      if (currentValue.length > 900000) {
        const err = new Error("Ảnh quá lớn (vượt quá giới hạn ~900KB cho mỗi ảnh trên D1). Hãy dùng ảnh nhẹ hơn.");
        err.status = 413;
        throw err;
      }
      const mediaId = `${entry.id}__${slot}__${crypto.randomUUID().slice(0, 8)}`;
      keptMediaIds.add(mediaId);
      newInserts.push({ id: mediaId, entryId: entry.id, slot, dataUrl: currentValue, createdAt: now });
      return `/api/media/${encodeURIComponent(mediaId)}`;
    }

    return currentValue;
  };

  entry.targetImage = handleField(entry.targetImage, "target");
  entry.synthesisImage = handleField(entry.synthesisImage, "synthesis");
  if (!entry.retrosynthesis || typeof entry.retrosynthesis !== "object") {
    entry.retrosynthesis = { image: "", summary: "", disconnections: [] };
  }
  entry.retrosynthesis.image = handleField(entry.retrosynthesis.image, "retro");

  if (Array.isArray(entry.steps)) {
    entry.steps = entry.steps.map((step, idx) => ({
      ...step,
      image: handleField(step.image, `step-${idx + 1}`)
    }));
  }

  // Delete stale media rows for this entry
  const existingRows = await db
    .prepare("SELECT id FROM media WHERE entry_id = ?")
    .bind(entry.id)
    .all();

  for (const row of existingRows.results || []) {
    if (!keptMediaIds.has(row.id)) {
      await db.prepare("DELETE FROM media WHERE id = ?").bind(row.id).run();
    }
  }

  for (const img of newInserts) {
    await db
      .prepare("INSERT INTO media (id, entry_id, slot, data_url, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(img.id, img.entryId, img.slot, img.dataUrl, img.createdAt)
      .run();
  }

  return entry;
}

function decodeDataUrl(dataUrl) {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return null;
  const header = dataUrl.slice(5, commaIdx); // after "data:"
  const body = dataUrl.slice(commaIdx + 1);
  const parts = header.split(";");
  const mime = parts[0] || "application/octet-stream";
  const isBase64 = parts.includes("base64");

  if (isBase64) {
    const bin = atob(body);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return { mime, body: bytes };
  }

  return { mime, body: decodeURIComponent(body) };
}

async function saveEntry(db, rawEntry, forceNewId = false) {
  if (!rawEntry || typeof rawEntry !== "object" || !String(rawEntry.name || "").trim()) {
    const err = new Error("Thiếu tên phân tử mục tiêu.");
    err.status = 400;
    throw err;
  }

  const now = new Date().toISOString();
  const cleanId =
    !forceNewId && rawEntry.id
      ? String(rawEntry.id).replace(/[^a-zA-Z0-9_-]/g, "-")
      : `syn-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;

  const normalized = {
    ...rawEntry,
    id: cleanId,
    name: String(rawEntry.name).trim(),
    year: Number(rawEntry.year) || new Date().getFullYear(),
    updatedAt: now
  };

  const processed = await processEntryMedia(db, normalized);
  const existing = await db.prepare("SELECT created_at FROM syntheses WHERE id = ?").bind(cleanId).first();
  const createdAt = existing?.created_at || now;

  await db
    .prepare(
      `INSERT INTO syntheses (id, name, year, payload_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         year = excluded.year,
         payload_json = excluded.payload_json,
         updated_at = excluded.updated_at`
    )
    .bind(cleanId, processed.name, processed.year, JSON.stringify(processed), createdAt, now)
    .run();

  return processed;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === "/api/health") {
      if (!env.DB) {
        return jsonResponse({ ok: true, hasDb: false });
      }
      try {
        await ensureSchema(env.DB);
        return jsonResponse({ ok: true, hasDb: true });
      } catch (err) {
        return jsonResponse({ ok: false, hasDb: false, error: err.message }, 500);
      }
    }

    if (pathname.startsWith("/api/")) {
      if (!env.DB) {
        return jsonResponse(
          { ok: false, error: "Cloudflare D1 binding (DB) chưa được cấu hình trong wrangler.jsonc." },
          503
        );
      }

      try {
        await ensureSchema(env.DB);

        // GET /api/media/:id
        if (pathname.startsWith("/api/media/") && request.method === "GET") {
          const mediaId = decodeURIComponent(pathname.slice("/api/media/".length));
          const row = await env.DB.prepare("SELECT data_url FROM media WHERE id = ?").bind(mediaId).first();
          if (!row?.data_url) {
            return new Response("Not found", { status: 404 });
          }
          const decoded = decodeDataUrl(row.data_url);
          if (!decoded) {
            return new Response("Invalid media", { status: 500 });
          }
          return new Response(decoded.body, {
            headers: {
              "Content-Type": decoded.mime,
              "Cache-Control": "public, max-age=31536000, immutable"
            }
          });
        }

        // GET /api/syntheses
        if (pathname === "/api/syntheses" && request.method === "GET") {
          const { results } = await env.DB.prepare(
            "SELECT payload_json FROM syntheses ORDER BY updated_at DESC"
          ).all();
          const items = (results || [])
            .map((r) => {
              try {
                return JSON.parse(r.payload_json);
              } catch {
                return null;
              }
            })
            .filter(Boolean);
          return jsonResponse({ ok: true, items });
        }

        // POST /api/syntheses
        if (pathname === "/api/syntheses" && request.method === "POST") {
          const body = await request.json();
          const saved = await saveEntry(env.DB, body, false);
          return jsonResponse({ ok: true, item: saved }, 201);
        }

        // POST /api/syntheses/import
        if (pathname === "/api/syntheses/import" && request.method === "POST") {
          const body = await request.json();
          if (!Array.isArray(body?.items)) {
            return jsonResponse({ ok: false, error: "Dữ liệu import phải là mảng items." }, 400);
          }
          const savedItems = [];
          for (const raw of body.items) {
            if (raw && raw.name) {
              savedItems.push(await saveEntry(env.DB, raw, false));
            }
          }
          return jsonResponse({ ok: true, count: savedItems.length, items: savedItems });
        }

        // PUT /api/syntheses/:id
        if (pathname.startsWith("/api/syntheses/") && request.method === "PUT") {
          const id = decodeURIComponent(pathname.slice("/api/syntheses/".length));
          const body = await request.json();
          const saved = await saveEntry(env.DB, { ...body, id }, false);
          return jsonResponse({ ok: true, item: saved });
        }

        // DELETE /api/syntheses/:id
        if (pathname.startsWith("/api/syntheses/") && request.method === "DELETE") {
          const id = decodeURIComponent(pathname.slice("/api/syntheses/".length));
          await env.DB.prepare("DELETE FROM media WHERE entry_id = ?").bind(id).run();
          await env.DB.prepare("DELETE FROM syntheses WHERE id = ?").bind(id).run();
          return jsonResponse({ ok: true });
        }

        return jsonResponse({ ok: false, error: "API route not found" }, 404);
      } catch (err) {
        return jsonResponse(
          { ok: false, error: err?.message || "Internal server error" },
          err?.status || 500
        );
      }
    }

    return env.ASSETS.fetch(request);
  }
};
