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

// 处理 completed 字段
function normalizeCompleted(value) {
  if (value === true || value === false) return value;
  if (value === 1 || value === '1') return true;
  if (value === 0 || value === '0') return false;
  return false;
}

// 通用写入函数
function writeRecord(r) {
  if (!r.siteKey && !r.site_key) return null;
  
  const siteKey = r.siteKey || r.site_key;
  const vodId = r.vodId || r.vod_id;
  const vodName = r.vodName || r.vod_name;
  
  if (!siteKey || !vodId || !vodName) return null;

  const existIdx = storage.records.findIndex(record =>
    record.site_key === siteKey && record.vod_id === vodId
  );

  const now = Date.now();

  if (existIdx >= 0) {
    storage.records[existIdx] = {
      ...storage.records[existIdx],
      site_key: siteKey,
      site_name: r.siteName || r.site_name || '',
      vod_id: vodId,
      vod_name: vodName,
      vod_pic: r.vodPic || r.vod_pic || '',
      flag: r.flag || '',
      episode_name: r.episodeName || r.episode_name || '',
      episode_url: r.episodeUrl || r.episode_url || '',
      position_ms: parseInt(r.positionMs || r.position_ms || 0),
      duration_ms: parseInt(r.durationMs || r.duration_ms || 0),
      speed: parseFloat(r.speed || 1.0),
      completed: normalizeCompleted(r.completed),
      updated_at: now
    };
    return { action: 'updated', historyKey: `${siteKey}@@@${vodId}` };
  } else {
    storage.records.push({
      user_token: TOKEN,
      site_key: siteKey,
      site_name: r.siteName || r.site_name || '',
      vod_id: vodId,
      vod_name: vodName,
      vod_pic: r.vodPic || r.vod_pic || '',
      flag: r.flag || '',
      episode_name: r.episodeName || r.episode_name || '',
      episode_url: r.episodeUrl || r.episode_url || '',
      position_ms: parseInt(r.positionMs || r.position_ms || 0),
      duration_ms: parseInt(r.durationMs || r.duration_ms || 0),
      speed: parseFloat(r.speed || 1.0),
      completed: normalizeCompleted(r.completed),
      updated_at: now,
      created_at: now
    });
    return { action: 'created', historyKey: `${siteKey}@@@${vodId}` };
  }
}

// ========== 接受所有路径的 POST 请求 ==========
app.post('*', (req, res) => {
  // 检查 Token（从 header 或 body）
  const token = req.headers['x-webhtv-token'] || req.body.token || req.query.token;
  if (token !== TOKEN) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  const r = req.body;
  
  // 尝试从 body 中提取记录
  let records = [];
  if (r.items && Array.isArray(r.items)) {
    records = r.items;
  } else if (r.records && Array.isArray(r.records)) {
    records = r.records;
  } else if (r.data && Array.isArray(r.data)) {
    records = r.data;
  } else if (r.list && Array.isArray(r.list)) {
    records = r.list;
  } else if (r.siteKey || r.site_key) {
    records = [r];
  }

  if (records.length === 0) {
    // 尝试从 body 中提取所有字段
    if (r.siteKey || r.site_key || r.vodId || r.vod_id) {
      records = [r];
    } else {
      return res.status(400).json({ error: 'No records found in request' });
    }
  }

  let created = 0, updated = 0, skipped = 0, failed = 0;

  for (const record of records) {
    try {
      const result = writeRecord(record);
      if (result) {
        if (result.action === 'created') created++;
        else if (result.action === 'updated') updated++;
        else skipped++;
      } else {
        failed++;
      }
    } catch (e) {
      failed++;
    }
  }

  res.json({
    success: true,
    total: records.length,
    created,
    updated,
    skipped,
    failed,
    records: storage.records.length
  });
});

// ========== GET /api/sync - 查询记录 ==========
app.get('/api/sync', (req, res) => {
  const token = req.headers['x-webhtv-token'] || req.query.token;
  if (token !== TOKEN) {
    return res.status(401).json({ error: 'Invalid token' });
  }
  res.json({ items: storage.records, count: storage.records.length });
});

// ========== GET / - 健康检查 ==========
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
