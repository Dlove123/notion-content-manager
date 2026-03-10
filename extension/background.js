// Notion Sync - Background Service

const NOTION_API = 'https://api.notion.com/v1';

// 监听同步请求
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'syncToNotion') {
    syncToNotion(request.summary, request.metadata)
      .then(result => sendResponse({ success: true, result }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // 保持连接异步
  }
  
  if (request.action === 'checkNotionAuth') {
    checkNotionAuth()
      .then(connected => sendResponse({ connected }))
      .catch(() => sendResponse({ connected: false }));
    return true;
  }
});

// 同步到Notion
async function syncToNotion(summary, metadata) {
  // 获取存储的Token和数据库ID
  const config = await chrome.storage.sync.get(['notionToken', 'notionDatabaseId']);
  
  if (!config.notionToken || !config.notionDatabaseId) {
    throw new Error('请先配置Notion Token和数据库ID');
  }
  
  // 创建Notion页面
  const response = await fetch(`${NOTION_API}/pages`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${config.notionToken}`,
      'Content-Type': 'application/json',
      'Notion-Version': '2022-06-28'
    },
    body: JSON.stringify({
      parent: { database_id: config.notionDatabaseId },
      properties: {
        '标题': {
          title: [{ text: { content: metadata.title || '网页摘要' } }]
        },
        '来源URL': {
          url: metadata.url
        },
        '摘要内容': {
          rich_text: [{ text: { content: summary.substring(0, 2000) } }]
        },
        '标签': {
          multi_select: metadata.tags || []
        },
        '创建时间': {
          date: { start: new Date().toISOString() }
        }
      }
    })
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Notion API错误: ${error.message || response.status}`);
  }
  
  const page = await response.json();
  
  // 保存到本地历史
  await saveToLocalHistory(summary, metadata, page.id);
  
  return { pageId: page.id, url: page.url };
}

// 检查Notion授权
async function checkNotionAuth() {
  const config = await chrome.storage.sync.get(['notionToken', 'notionDatabaseId']);
  return !!(config.notionToken && config.notionDatabaseId);
}

// 保存到本地历史
async function saveToLocalHistory(summary, metadata, notionPageId) {
  const history = await chrome.storage.local.get('syncHistory');
  const items = history.syncHistory || [];
  
  items.unshift({
    id: Date.now(),
    summary: summary.substring(0, 500),
    metadata,
    notionPageId,
    syncedAt: new Date().toISOString()
  });
  
  // 只保留最近100条
  await chrome.storage.local.set({ syncHistory: items.slice(0, 100) });
}

// 获取Notion数据库
async function getNotionDatabase(databaseId, token) {
  const response = await fetch(`${NOTION_API}/databases/${databaseId}/query`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'Notion-Version': '2022-06-28'
    },
    body: JSON.stringify({ page_size: 100 })
  });
  
  if (!response.ok) {
    throw new Error('无法访问Notion数据库');
  }
  
  return await response.json();
}
