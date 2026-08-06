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
  // 尝试多种字段名
  const siteKey = r.siteKey || r.site_key || r.key || '';
  const vodId = r.vodId || r.vod_id || r.id || '';
  const vodName = r.vodName || r.vod_name || r.name || r.title || '';
  
  if (!siteKey || !vodId || !vodName) {
    // 尝试从 historyKey 解析
    if (r.historyKey) {
      const parts = r.historyKey.split('@@@');
      if (parts.length >= 2) {
        return writeRecord({
          ...r,
          siteKey: parts[0],
          vodId: parts[1],
          vodName: r.vodName || r.vod_name || r.name || r.title || parts[1]
        });
      }
    }
    return null;
  }

  const existIdx = storage.records.findIndex(record =>
    record.site_key === siteKey && record.vod_id === vodId
  );

  const now = Date.now();

  const record = {
    user_token: TOKEN,
    site_key: siteKey,
    site_name: r.siteName || r.site_name || '',
    vod_id: vodId,
    vod_name: vodName,
    vod_pic: r.vodPic || r.vod_pic || r.pic || '',
    flag: r.flag || r.source || '',
    episode_name: r.episodeName || r.episode_name || r.remarks || '',
    episode_url: r.episodeUrl || r.episode_url || r.url || '',
    position_ms: parseInt(r.positionMs || r.position_ms || r.position || 0),
    duration_ms: parseInt(r.durationMs || r.duration_ms || r.duration || 0),
    speed: parseFloat(r.speed || 1.0),
    completed: normalizeCompleted(r.completed),
    updated_at: now
  };

  if (existIdx >= 0) {
    storage.records[existIdx] = { ...storage.records[existIdx], ...record };
    return { action: 'updated', historyKey: `${siteKey}@@@${vodId}` };
  } else {
    storage.records.push({ ...record, created_at: now });
    return { action: 'created', historyKey: `${siteKey}@@@${vodId}` };
  }
}

// ========== 接受所有路径的所有请求 ==========
app.all('*', (req, res) => {
  console.log(`📥 ${req.method} ${req.path}`);
  
  // 检查 Token
  const token = req.headers['x-webhtv-token'] || req.body.token || req.query.token;
  if (token !== TOKEN) {
    return res.status(401).json({ 
      error: 'Invalid token', 
      expected: TOKEN,
      path: req.path,
      method: req.method
    });
  }

  // 如果是 GET 请求，返回查询结果
  if (req.method === 'GET') {
    return res.json({ 
      items: storage.records, 
      count: storage.records.length,
      path: req.path
    });
  }

  // POST/PUT/PATCH 请求：尝试写入数据
  const r = req.body;
  
  if (!r || Object.keys(r).length === 0) {
    return res.status(400).json({ 
      error: 'Empty request body', 
      path: req.path,
      method: req.method
    });
  }

  // 提取记录
  let records = [];
  if (r.items && Array.isArray(r.items)) records = r.items;
  else if (r.records && Array.isArray(r.records)) records = r.records;
  else if (r.data && Array.isArray(r.data)) records = r.data;
  else if (r.list && Array.isArray(r.list)) records = r.list;
  else if (r.vod_id || r.vodId || r.siteKey || r.site_key) records = [r];
  else {
    // 尝试从对象中提取所有可能是记录的字段
    for (const key of Object.keys(r)) {
      if (Array.isArray(r[key]) && r[key].length > 0 && typeof r[key][0] === 'object') {
        records = r[key];
        break;
      }
    }
  }

  if (records.length === 0) {
    return res.status(400).json({ 
      error: 'No records found', 
      path: req.path
    });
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

  console.log(`✅ ${req.path} -> created:${created} updated:${updated} total:${storage.records.length}`);

  res.json({
    success: true,
    path: req.path,
    method: req.method,
    total: records.length,
    created,
    updated,
    skipped,
    failed,
    total_records: storage.records.length
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`🔑 Token: ${TOKEN}`);
});const express = require('express');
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
  // 尝试多种字段名
  const siteKey = r.siteKey || r.site_key || r.key || '';
  const vodId = r.vodId || r.vod_id || r.id || '';
  const vodName = r.vodName || r.vod_name || r.name || r.title || '';
  
  if (!siteKey || !vodId || !vodName) {
    // 尝试从 historyKey 解析
    if (r.historyKey) {
      const parts = r.historyKey.split('@@@');
      if (parts.length >= 2) {
        return writeRecord({
          ...r,
          siteKey: parts[0],
          vodId: parts[1],
          vodName: r.vodName || r.vod_name || r.name || r.title || parts[1]
        });
      }
    }
    return null;
  }

  const existIdx = storage.records.findIndex(record =>
    record.site_key === siteKey && record.vod_id === vodId
  );

  const now = Date.now();

  const record = {
    user_token: TOKEN,
    site_key: siteKey,
    site_name: r.siteName || r.site_name || '',
    vod_id: vodId,
    vod_name: vodName,
    vod_pic: r.vodPic || r.vod_pic || r.pic || '',
    flag: r.flag || r.source || '',
    episode_name: r.episodeName || r.episode_name || r.remarks || '',
    episode_url: r.episodeUrl || r.episode_url || r.url || '',
    position_ms: parseInt(r.positionMs || r.position_ms || r.position || 0),
    duration_ms: parseInt(r.durationMs || r.duration_ms || r.duration || 0),
    speed: parseFloat(r.speed || 1.0),
    completed: normalizeCompleted(r.completed),
    updated_at: now
  };

  if (existIdx >= 0) {
    storage.records[existIdx] = { ...storage.records[existIdx], ...record };
    return { action: 'updated', historyKey: `${siteKey}@@@${vodId}` };
  } else {
    storage.records.push({ ...record, created_at: now });
    return { action: 'created', historyKey: `${siteKey}@@@${vodId}` };
  }
}

// ========== 接受所有路径的所有请求 ==========
app.all('*', (req, res) => {
  console.log(`📥 ${req.method} ${req.path}`);
  
  // 检查 Token
  const token = req.headers['x-webhtv-token'] || req.body.token || req.query.token;
  if (token !== TOKEN) {
    return res.status(401).json({ 
      error: 'Invalid token', 
      expected: TOKEN,
      path: req.path,
      method: req.method
    });
  }

  // 如果是 GET 请求，返回查询结果
  if (req.method === 'GET') {
    return res.json({ 
      items: storage.records, 
      count: storage.records.length,
      path: req.path
    });
  }

  // POST/PUT/PATCH 请求：尝试写入数据
  const r = req.body;
  
  if (!r || Object.keys(r).length === 0) {
    return res.status(400).json({ 
      error: 'Empty request body', 
      path: req.path,
      method: req.method
    });
  }

  // 提取记录
  let records = [];
  if (r.items && Array.isArray(r.items)) records = r.items;
  else if (r.records && Array.isArray(r.records)) records = r.records;
  else if (r.data && Array.isArray(r.data)) records = r.data;
  else if (r.list && Array.isArray(r.list)) records = r.list;
  else if (r.vod_id || r.vodId || r.siteKey || r.site_key) records = [r];
  else {
    // 尝试从对象中提取所有可能是记录的字段
    for (const key of Object.keys(r)) {
      if (Array.isArray(r[key]) && r[key].length > 0 && typeof r[key][0] === 'object') {
        records = r[key];
        break;
      }
    }
  }

  if (records.length === 0) {
    return res.status(400).json({ 
      error: 'No records found', 
      path: req.path
    });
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

  console.log(`✅ ${req.path} -> created:${created} updated:${updated} total:${storage.records.length}`);

  res.json({
    success: true,
    path: req.path,
    method: req.method,
    total: records.length,
    created,
    updated,
    skipped,
    failed,
    total_records: storage.records.length
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`🔑 Token: ${TOKEN}`);
});const express = require('express');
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
  // 尝试多种字段名
  const siteKey = r.siteKey || r.site_key || r.key || '';
  const vodId = r.vodId || r.vod_id || r.id || '';
  const vodName = r.vodName || r.vod_name || r.name || r.title || '';
  
  if (!siteKey || !vodId || !vodName) {
    // 尝试从 historyKey 解析
    if (r.historyKey) {
      const parts = r.historyKey.split('@@@');
      if (parts.length >= 2) {
        return writeRecord({
          ...r,
          siteKey: parts[0],
          vodId: parts[1],
          vodName: r.vodName || r.vod_name || r.name || r.title || parts[1]
        });
      }
    }
    return null;
  }

  const existIdx = storage.records.findIndex(record =>
    record.site_key === siteKey && record.vod_id === vodId
  );

  const now = Date.now();

  const record = {
    user_token: TOKEN,
    site_key: siteKey,
    site_name: r.siteName || r.site_name || '',
    vod_id: vodId,
    vod_name: vodName,
    vod_pic: r.vodPic || r.vod_pic || r.pic || '',
    flag: r.flag || r.source || '',
    episode_name: r.episodeName || r.episode_name || r.remarks || '',
    episode_url: r.episodeUrl || r.episode_url || r.url || '',
    position_ms: parseInt(r.positionMs || r.position_ms || r.position || 0),
    duration_ms: parseInt(r.durationMs || r.duration_ms || r.duration || 0),
    speed: parseFloat(r.speed || 1.0),
    completed: normalizeCompleted(r.completed),
    updated_at: now
  };

  if (existIdx >= 0) {
    storage.records[existIdx] = { ...storage.records[existIdx], ...record };
    return { action: 'updated', historyKey: `${siteKey}@@@${vodId}` };
  } else {
    storage.records.push({ ...record, created_at: now });
    return { action: 'created', historyKey: `${siteKey}@@@${vodId}` };
  }
}

// ========== 接受所有路径的所有请求 ==========
app.all('*', (req, res) => {
  console.log(`📥 ${req.method} ${req.path}`);
  
  // 检查 Token
  const token = req.headers['x-webhtv-token'] || req.body.token || req.query.token;
  if (token !== TOKEN) {
    return res.status(401).json({ 
      error: 'Invalid token', 
      expected: TOKEN,
      path: req.path,
      method: req.method
    });
  }

  // 如果是 GET 请求，返回查询结果
  if (req.method === 'GET') {
    return res.json({ 
      items: storage.records, 
      count: storage.records.length,
      path: req.path
    });
  }

  // POST/PUT/PATCH 请求：尝试写入数据
  const r = req.body;
  
  if (!r || Object.keys(r).length === 0) {
    return res.status(400).json({ 
      error: 'Empty request body', 
      path: req.path,
      method: req.method
    });
  }

  // 提取记录
  let records = [];
  if (r.items && Array.isArray(r.items)) records = r.items;
  else if (r.records && Array.isArray(r.records)) records = r.records;
  else if (r.data && Array.isArray(r.data)) records = r.data;
  else if (r.list && Array.isArray(r.list)) records = r.list;
  else if (r.vod_id || r.vodId || r.siteKey || r.site_key) records = [r];
  else {
    // 尝试从对象中提取所有可能是记录的字段
    for (const key of Object.keys(r)) {
      if (Array.isArray(r[key]) && r[key].length > 0 && typeof r[key][0] === 'object') {
        records = r[key];
        break;
      }
    }
  }

  if (records.length === 0) {
    return res.status(400).json({ 
      error: 'No records found', 
      path: req.path
    });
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

  console.log(`✅ ${req.path} -> created:${created} updated:${updated} total:${storage.records.length}`);

  res.json({
    success: true,
    path: req.path,
    method: req.method,
    total: records.length,
    created,
    updated,
    skipped,
    failed,
    total_records: storage.records.length
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`🔑 Token: ${TOKEN}`);
});const express = require('express');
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
  // 尝试多种字段名
  const siteKey = r.siteKey || r.site_key || r.key || '';
  const vodId = r.vodId || r.vod_id || r.id || '';
  const vodName = r.vodName || r.vod_name || r.name || r.title || '';
  
  if (!siteKey || !vodId || !vodName) {
    // 尝试从 historyKey 解析
    if (r.historyKey) {
      const parts = r.historyKey.split('@@@');
      if (parts.length >= 2) {
        return writeRecord({
          ...r,
          siteKey: parts[0],
          vodId: parts[1],
          vodName: r.vodName || r.vod_name || r.name || r.title || parts[1]
        });
      }
    }
    return null;
  }

  const existIdx = storage.records.findIndex(record =>
    record.site_key === siteKey && record.vod_id === vodId
  );

  const now = Date.now();

  const record = {
    user_token: TOKEN,
    site_key: siteKey,
    site_name: r.siteName || r.site_name || '',
    vod_id: vodId,
    vod_name: vodName,
    vod_pic: r.vodPic || r.vod_pic || r.pic || '',
    flag: r.flag || r.source || '',
    episode_name: r.episodeName || r.episode_name || r.remarks || '',
    episode_url: r.episodeUrl || r.episode_url || r.url || '',
    position_ms: parseInt(r.positionMs || r.position_ms || r.position || 0),
    duration_ms: parseInt(r.durationMs || r.duration_ms || r.duration || 0),
    speed: parseFloat(r.speed || 1.0),
    completed: normalizeCompleted(r.completed),
    updated_at: now
  };

  if (existIdx >= 0) {
    storage.records[existIdx] = { ...storage.records[existIdx], ...record };
    return { action: 'updated', historyKey: `${siteKey}@@@${vodId}` };
  } else {
    storage.records.push({ ...record, created_at: now });
    return { action: 'created', historyKey: `${siteKey}@@@${vodId}` };
  }
}

// ========== 接受所有路径的所有请求 ==========
app.all('*', (req, res) => {
  console.log(`📥 ${req.method} ${req.path}`);
  
  // 检查 Token
  const token = req.headers['x-webhtv-token'] || req.body.token || req.query.token;
  if (token !== TOKEN) {
    return res.status(401).json({ 
      error: 'Invalid token', 
      expected: TOKEN,
      path: req.path,
      method: req.method
    });
  }

  // 如果是 GET 请求，返回查询结果
  if (req.method === 'GET') {
    return res.json({ 
      items: storage.records, 
      count: storage.records.length,
      path: req.path
    });
  }

  // POST/PUT/PATCH 请求：尝试写入数据
  const r = req.body;
  
  if (!r || Object.keys(r).length === 0) {
    return res.status(400).json({ 
      error: 'Empty request body', 
      path: req.path,
      method: req.method
    });
  }

  // 提取记录
  let records = [];
  if (r.items && Array.isArray(r.items)) records = r.items;
  else if (r.records && Array.isArray(r.records)) records = r.records;
  else if (r.data && Array.isArray(r.data)) records = r.data;
  else if (r.list && Array.isArray(r.list)) records = r.list;
  else if (r.vod_id || r.vodId || r.siteKey || r.site_key) records = [r];
  else {
    // 尝试从对象中提取所有可能是记录的字段
    for (const key of Object.keys(r)) {
      if (Array.isArray(r[key]) && r[key].length > 0 && typeof r[key][0] === 'object') {
        records = r[key];
        break;
      }
    }
  }

  if (records.length === 0) {
    return res.status(400).json({ 
      error: 'No records found', 
      path: req.path
    });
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

  console.log(`✅ ${req.path} -> created:${created} updated:${updated} total:${storage.records.length}`);

  res.json({
    success: true,
    path: req.path,
    method: req.method,
    total: records.length,
    created,
    updated,
    skipped,
    failed,
    total_records: storage.records.length
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`🔑 Token: ${TOKEN}`);
});const express = require('express');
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
  // 尝试多种字段名
  const siteKey = r.siteKey || r.site_key || r.key || '';
  const vodId = r.vodId || r.vod_id || r.id || '';
  const vodName = r.vodName || r.vod_name || r.name || r.title || '';
  
  if (!siteKey || !vodId || !vodName) {
    // 尝试从 historyKey 解析
    if (r.historyKey) {
      const parts = r.historyKey.split('@@@');
      if (parts.length >= 2) {
        return writeRecord({
          ...r,
          siteKey: parts[0],
          vodId: parts[1],
          vodName: r.vodName || r.vod_name || r.name || r.title || parts[1]
        });
      }
    }
    return null;
  }

  const existIdx = storage.records.findIndex(record =>
    record.site_key === siteKey && record.vod_id === vodId
  );

  const now = Date.now();

  const record = {
    user_token: TOKEN,
    site_key: siteKey,
    site_name: r.siteName || r.site_name || '',
    vod_id: vodId,
    vod_name: vodName,
    vod_pic: r.vodPic || r.vod_pic || r.pic || '',
    flag: r.flag || r.source || '',
    episode_name: r.episodeName || r.episode_name || r.remarks || '',
    episode_url: r.episodeUrl || r.episode_url || r.url || '',
    position_ms: parseInt(r.positionMs || r.position_ms || r.position || 0),
    duration_ms: parseInt(r.durationMs || r.duration_ms || r.duration || 0),
    speed: parseFloat(r.speed || 1.0),
    completed: normalizeCompleted(r.completed),
    updated_at: now
  };

  if (existIdx >= 0) {
    storage.records[existIdx] = { ...storage.records[existIdx], ...record };
    return { action: 'updated', historyKey: `${siteKey}@@@${vodId}` };
  } else {
    storage.records.push({ ...record, created_at: now });
    return { action: 'created', historyKey: `${siteKey}@@@${vodId}` };
  }
}

// ========== 接受所有路径的所有请求 ==========
app.all('*', (req, res) => {
  console.log(`📥 ${req.method} ${req.path}`);
  
  // 检查 Token
  const token = req.headers['x-webhtv-token'] || req.body.token || req.query.token;
  if (token !== TOKEN) {
    return res.status(401).json({ 
      error: 'Invalid token', 
      expected: TOKEN,
      path: req.path,
      method: req.method
    });
  }

  // 如果是 GET 请求，返回查询结果
  if (req.method === 'GET') {
    return res.json({ 
      items: storage.records, 
      count: storage.records.length,
      path: req.path
    });
  }

  // POST/PUT/PATCH 请求：尝试写入数据
  const r = req.body;
  
  if (!r || Object.keys(r).length === 0) {
    return res.status(400).json({ 
      error: 'Empty request body', 
      path: req.path,
      method: req.method
    });
  }

  // 提取记录
  let records = [];
  if (r.items && Array.isArray(r.items)) records = r.items;
  else if (r.records && Array.isArray(r.records)) records = r.records;
  else if (r.data && Array.isArray(r.data)) records = r.data;
  else if (r.list && Array.isArray(r.list)) records = r.list;
  else if (r.vod_id || r.vodId || r.siteKey || r.site_key) records = [r];
  else {
    // 尝试从对象中提取所有可能是记录的字段
    for (const key of Object.keys(r)) {
      if (Array.isArray(r[key]) && r[key].length > 0 && typeof r[key][0] === 'object') {
        records = r[key];
        break;
      }
    }
  }

  if (records.length === 0) {
    return res.status(400).json({ 
      error: 'No records found', 
      path: req.path
    });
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

  console.log(`✅ ${req.path} -> created:${created} updated:${updated} total:${storage.records.length}`);

  res.json({
    success: true,
    path: req.path,
    method: req.method,
    total: records.length,
    created,
    updated,
    skipped,
    failed,
    total_records: storage.records.length
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`🔑 Token: ${TOKEN}`);
});const express = require('express');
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
  // 尝试多种字段名
  const siteKey = r.siteKey || r.site_key || r.key || '';
  const vodId = r.vodId || r.vod_id || r.id || '';
  const vodName = r.vodName || r.vod_name || r.name || r.title || '';
  
  if (!siteKey || !vodId || !vodName) {
    // 尝试从 historyKey 解析
    if (r.historyKey) {
      const parts = r.historyKey.split('@@@');
      if (parts.length >= 2) {
        return writeRecord({
          ...r,
          siteKey: parts[0],
          vodId: parts[1],
          vodName: r.vodName || r.vod_name || r.name || r.title || parts[1]
        });
      }
    }
    return null;
  }

  const existIdx = storage.records.findIndex(record =>
    record.site_key === siteKey && record.vod_id === vodId
  );

  const now = Date.now();

  const record = {
    user_token: TOKEN,
    site_key: siteKey,
    site_name: r.siteName || r.site_name || '',
    vod_id: vodId,
    vod_name: vodName,
    vod_pic: r.vodPic || r.vod_pic || r.pic || '',
    flag: r.flag || r.source || '',
    episode_name: r.episodeName || r.episode_name || r.remarks || '',
    episode_url: r.episodeUrl || r.episode_url || r.url || '',
    position_ms: parseInt(r.positionMs || r.position_ms || r.position || 0),
    duration_ms: parseInt(r.durationMs || r.duration_ms || r.duration || 0),
    speed: parseFloat(r.speed || 1.0),
    completed: normalizeCompleted(r.completed),
    updated_at: now
  };

  if (existIdx >= 0) {
    storage.records[existIdx] = { ...storage.records[existIdx], ...record };
    return { action: 'updated', historyKey: `${siteKey}@@@${vodId}` };
  } else {
    storage.records.push({ ...record, created_at: now });
    return { action: 'created', historyKey: `${siteKey}@@@${vodId}` };
  }
}

// ========== 接受所有路径的所有请求 ==========
app.all('*', (req, res) => {
  console.log(`📥 ${req.method} ${req.path}`);
  
  // 检查 Token
  const token = req.headers['x-webhtv-token'] || req.body.token || req.query.token;
  if (token !== TOKEN) {
    return res.status(401).json({ 
      error: 'Invalid token', 
      expected: TOKEN,
      path: req.path,
      method: req.method
    });
  }

  // 如果是 GET 请求，返回查询结果
  if (req.method === 'GET') {
    return res.json({ 
      items: storage.records, 
      count: storage.records.length,
      path: req.path
    });
  }

  // POST/PUT/PATCH 请求：尝试写入数据
  const r = req.body;
  
  if (!r || Object.keys(r).length === 0) {
    return res.status(400).json({ 
      error: 'Empty request body', 
      path: req.path,
      method: req.method
    });
  }

  // 提取记录
  let records = [];
  if (r.items && Array.isArray(r.items)) records = r.items;
  else if (r.records && Array.isArray(r.records)) records = r.records;
  else if (r.data && Array.isArray(r.data)) records = r.data;
  else if (r.list && Array.isArray(r.list)) records = r.list;
  else if (r.vod_id || r.vodId || r.siteKey || r.site_key) records = [r];
  else {
    // 尝试从对象中提取所有可能是记录的字段
    for (const key of Object.keys(r)) {
      if (Array.isArray(r[key]) && r[key].length > 0 && typeof r[key][0] === 'object') {
        records = r[key];
        break;
      }
    }
  }

  if (records.length === 0) {
    return res.status(400).json({ 
      error: 'No records found', 
      path: req.path
    });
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

  console.log(`✅ ${req.path} -> created:${created} updated:${updated} total:${storage.records.length}`);

  res.json({
    success: true,
    path: req.path,
    method: req.method,
    total: records.length,
    created,
    updated,
    skipped,
    failed,
    total_records: storage.records.length
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`🔑 Token: ${TOKEN}`);
});
