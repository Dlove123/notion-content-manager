// Notion Sync - Popup Script

document.addEventListener('DOMContentLoaded', async () => {
  // 加载已保存的配置
  const config = await chrome.storage.sync.get(['notionToken', 'notionDatabaseId']);
  
  if (config.notionToken && config.notionDatabaseId) {
    document.getElementById('notionToken').value = config.notionToken;
    document.getElementById('notionDatabaseId').value = config.notionDatabaseId;
    updateStatus(true);
  }
  
  // 加载同步历史
  loadHistory();
  
  // 保存配置
  document.getElementById('saveBtn').addEventListener('click', async () => {
    const token = document.getElementById('notionToken').value.trim();
    const databaseId = document.getElementById('notionDatabaseId').value.trim();
    
    if (!token || !databaseId) {
      alert('请填写完整的配置信息');
      return;
    }
    
    await chrome.storage.sync.set({ notionToken: token, notionDatabaseId: databaseId });
    updateStatus(true);
    alert('配置已保存！');
  });
  
  // 测试连接
  document.getElementById('testBtn').addEventListener('click', async () => {
    const token = document.getElementById('notionToken').value.trim();
    const databaseId = document.getElementById('notionDatabaseId').value.trim();
    
    if (!token || !databaseId) {
      alert('请先保存配置');
      return;
    }
    
    try {
      const response = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Notion-Version': '2022-06-28'
        }
      });
      
      if (response.ok) {
        alert('✅ 连接成功！');
      } else {
        const error = await response.json();
        alert(`❌ 连接失败：${error.message || response.status}`);
      }
    } catch (error) {
      alert(`❌ 连接失败：${error.message}`);
    }
  });
});

// 更新状态显示
function updateStatus(connected) {
  const status = document.getElementById('status');
  if (connected) {
    status.className = 'status connected';
    status.textContent = '✅ 已连接Notion';
  } else {
    status.className = 'status disconnected';
    status.textContent = '⚠️ 未连接Notion';
  }
}

// 加载同步历史
async function loadHistory() {
  const history = await chrome.storage.local.get('syncHistory');
  const items = history.syncHistory || [];
  
  if (items.length === 0) return;
  
  document.getElementById('historySection').style.display = 'block';
  
  const historyList = document.getElementById('historyList');
  historyList.innerHTML = items.slice(0, 10).map(item => `
    <div class="history-item">
      <div><strong>${item.metadata?.title || '网页摘要'}</strong></div>
      <div style="color: #666; margin-top: 4px;">${item.summary.substring(0, 80)}...</div>
      <div style="margin-top: 6px;">
        <a href="https://notion.so/${item.notionPageId}" target="_blank">查看Notion页面 →</a>
      </div>
      <div style="color: #999; font-size: 11px; margin-top: 4px;">
        ${new Date(item.syncedAt).toLocaleString('zh-CN')}
      </div>
    </div>
  `).join('');
}
