const express = require('express');
const app = express();
const PORT = process.env.PORT || 10000;

app.use(express.json());

// 内存存储
const storage = { records: [] };
const TOKEN = process.env.SYNC_TOKEN || 'my-2024';

// 验证 Token
function checkToken(req) {
  const token = req.headers['x-webhtv-token'] || req.query.token || req.body.token;
  return token === TOKEN;
}

// GET /api/sync - 拉取记录
app.get('/api/sync', (req, res) => {
  if (!checkToken(req)) {
    return res.status(401).json({ error: 'Invalid token' });
  }
  res.json({ items: storage.records, count: storage.records.length });
});

// POST /api/sync - 写入记录
app.post('/api/sync', (req, res) => {
  if (!checkToken(req)) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  const r = req.body;
  if (!r.siteKey || !r.vodId || !r.vodName) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const existIdx = storage.records.findIndex(record =>
    record.site_key === r.siteKey && record.vod_id === r.vodId
  );

  const now = Date.now();

  if (existIdx >= 0) {
    storage.records[existIdx] = {
      ...storage.records[existIdx],
      ...r,
      updated_at: now
    };
    res.json({ action: 'updated', historyKey: `${r.siteKey}@@@${r.vodId}` });
  } else {
    storage.records.push({
      user_token: TOKEN,
      site_key: r.siteKey,
      site_name: r.siteName || '',
      vod_id: r.vodId,
      vod_name: r.vodName,
      vod_pic: r.vodPic || '',
      flag: r.flag || '',
      episode_name: r.episodeName || '',
      episode_url: r.episodeUrl || '',
      position_ms: r.positionMs || 0,
      duration_ms: r.durationMs || 0,
      speed: r.speed || 1.0,
      completed: r.completed ? 1 : 0,
      updated_at: now,
      created_at: now
    });
    res.json({ action: 'created', historyKey: `${r.siteKey}@@@${r.vodId}` });
  }
});

// POST /api/sync/batch - 批量写入
app.post('/api/sync/batch', (req, res) => {
  if (!checkToken(req)) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  let items = req.body.items || req.body.records || [];
  if (!Array.isArray(items)) {
    items = [items];
  }

  let created = 0, updated = 0, skipped = 0, failed = 0;

  for (const r of items) {
    try {
      if (!r.siteKey || !r.vodId || !r.vodName) {
        failed++;
        continue;
      }

      const existIdx = storage.records.findIndex(record =>
        record.site_key === r.siteKey && record.vod_id === r.vodId
      );

      const now = Date.now();

      if (existIdx >= 0) {
        const existing = storage.records[existIdx];
        if (r.updatedAt && existing.updated_at >= r.updatedAt) {
          skipped++;
          continue;
        }
        storage.records[existIdx] = {
          ...existing,
          ...r,
          updated_at: r.updatedAt || now
        };
        updated++;
      } else {
        storage.records.push({
          user_token: TOKEN,
          site_key: r.siteKey,
          site_name: r.siteName || '',
          vod_id: r.vodId,
          vod_name: r.vodName,
          vod_pic: r.vodPic || '',
          flag: r.flag || '',
          episode_name: r.episodeName || '',
          episode_url: r.episodeUrl || '',
          position_ms: r.positionMs || 0,
          duration_ms: r.durationMs || 0,
          speed: r.speed || 1.0,
          completed: r.completed ? 1 : 0,
          updated_at: r.updatedAt || now,
          created_at: now
        });
        created++;
      }
    } catch (e) {
      failed++;
    }
  }

  res.json({
    total: items.length,
    applied: created + updated,
    created,
    updated,
    skipped,
    failed
  });
});

// GET / - 健康检查
app.get('/', (req, res) => {
  res.json({
    name: 'WebHTV Sync',
    status: 'ok',
    token: TOKEN,
    records: storage.records.length
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`🔑 Token: ${TOKEN}`);
});
