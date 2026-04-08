document.addEventListener('DOMContentLoaded', () => {
  const toggleEl = document.getElementById('toggleEnabled');
  const statusTextEl = document.getElementById('statusText');
  const mirrorNameEl = document.getElementById('mirrorName');
  const mirrorDomainEl = document.getElementById('mirrorDomain');
  const mirrorDotEl = document.getElementById('mirrorDot');
  const btnSettings = document.getElementById('btnSettings');
  const btnRefreshCheck = document.getElementById('btnRefreshCheck');
  const btnRepair = document.getElementById('btnRepair');
  const healthBadgeEl = document.getElementById('healthBadge');
  const ruleStatusEl = document.getElementById('ruleStatus');
  const scriptStatusEl = document.getElementById('scriptStatus');
  const targetHostEl = document.getElementById('targetHost');
  const lastSyncEl = document.getElementById('lastSync');
  const issueListEl = document.getElementById('issueList');

  loadDashboard();

  toggleEl.addEventListener('change', async () => {
    setBusy(true, '正在更新状态…');
    try {
      await sendMessage({ type: 'TOGGLE_ENABLED' });
      await sendMessage({ type: 'RESYNC_EXTENSION' });
      await loadDashboard();
    } catch (error) {
      renderInlineError(error);
    } finally {
      setBusy(false);
    }
  });

  btnRefreshCheck.addEventListener('click', async () => {
    setBusy(true, '正在重新检测…');
    try {
      renderHealthCheck(await sendMessage({ type: 'GET_HEALTHCHECK' }));

    } catch (error) {
      renderInlineError(error);
    } finally {
      setBusy(false);
    }
  });

  btnRepair.addEventListener('click', async () => {
    setBusy(true, '正在重新同步…');
    try {
      renderHealthCheck(await sendMessage({ type: 'RESYNC_EXTENSION' }));

      await loadStatus();
    } catch (error) {
      renderInlineError(error);
    } finally {
      setBusy(false);
    }
  });

  btnSettings.addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  async function loadDashboard() {
    setBusy(true, '正在读取扩展状态…');
    try {
      await Promise.all([loadStatus(), loadHealthCheck()]);
    } catch (error) {
      renderInlineError(error);
    } finally {
      setBusy(false);
    }
  }

  async function loadStatus() {
    const response = await sendMessage({ type: 'GET_STATUS' });
    updateStatusUI(response.enabled);
    mirrorNameEl.textContent = response.currentMirror?.name || '未知';
    mirrorDomainEl.textContent = response.currentMirror?.domain || '—';
  }

  async function loadHealthCheck() {
    const response = await sendMessage({ type: 'GET_HEALTHCHECK' });
    renderHealthCheck(response);
  }

  function updateStatusUI(enabled) {
    toggleEl.checked = enabled;
    if (enabled) {
      statusTextEl.textContent = '已开启';
      statusTextEl.className = 'status-value enabled';
      mirrorDotEl.className = 'mirror-status-dot active';
    } else {
      statusTextEl.textContent = '已关闭';
      statusTextEl.className = 'status-value disabled';
      mirrorDotEl.className = 'mirror-status-dot inactive';
    }
  }

  function renderHealthCheck(response) {
    const overallText = {
      ok: '正常',
      warning: '需关注',
      error: '异常',
      running: '同步中'
    }[response?.overallStatus] || '未知';

    healthBadgeEl.textContent = overallText;
    healthBadgeEl.className = `health-badge ${response?.overallStatus || 'warning'}`;

    const ruleState = response?.enabled
      ? response?.redirectRule?.registered && response?.redirectRule?.valid
        ? ['已注册', 'ok']
        : ['异常', 'error']
      : ['已停用', 'warning'];

    const scriptState = response?.contentScript?.registered && response?.contentScript?.valid
      ? [`已注册 (${response.contentScript.matchCount})`, 'ok']
      : response?.contentScript?.registered
        ? [`不完整 (${response.contentScript.matchCount}/${response.contentScript.expectedMatchCount})`, 'warning']
        : ['缺失', 'error'];

    setCheckValue(ruleStatusEl, ruleState[0], ruleState[1]);
    setCheckValue(scriptStatusEl, scriptState[0], scriptState[1]);
    setCheckValue(targetHostEl, response?.redirectRule?.targetHost || '—');
    setCheckValue(lastSyncEl, formatLastSync(response?.diagnostics));

    const issues = Array.isArray(response?.issues) ? response.issues : [];
    if (issues.length === 0) {
      issueListEl.innerHTML = '<li class="issue-empty">未发现异常，自动跳转规则已就绪。</li>';
      return;
    }

    issueListEl.innerHTML = issues.map((issue) => `<li>${escapeHtml(issue)}</li>`).join('');
  }

  function setCheckValue(element, text, statusClass = '') {
    element.textContent = text;
    element.className = `check-value ${statusClass}`.trim();
  }

  function setBusy(busy, message) {
    toggleEl.disabled = busy;
    btnRefreshCheck.disabled = busy;
    btnRepair.disabled = busy;

    if (busy && message) {
      healthBadgeEl.textContent = message;
      healthBadgeEl.className = 'health-badge checking';
    }
  }

  function renderInlineError(error) {
    const message = error?.message || '读取扩展状态失败';
    healthBadgeEl.textContent = '异常';
    healthBadgeEl.className = 'health-badge error';
    setCheckValue(ruleStatusEl, '读取失败', 'error');
    setCheckValue(scriptStatusEl, '读取失败', 'error');
    setCheckValue(targetHostEl, '—');
    setCheckValue(lastSyncEl, '未获取到');
    issueListEl.innerHTML = `<li>${escapeHtml(message)}</li>`;
  }

  function formatLastSync(diagnostics) {
    if (!diagnostics?.lastSyncAt) {
      return '暂无记录';
    }

    const time = new Date(diagnostics.lastSyncAt);
    const formattedTime = Number.isNaN(time.getTime())
      ? diagnostics.lastSyncAt
      : `${time.toLocaleDateString()} ${time.toLocaleTimeString()}`;

    const statusText = {
      ok: '成功',
      error: '失败',
      running: '同步中',
      unknown: '未知'
    }[diagnostics.lastSyncStatus] || diagnostics.lastSyncStatus || '未知';

    return `${statusText} · ${formattedTime}`;
  }

  function sendMessage(message) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(message, (response) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        resolve(response);
      });
    });
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = String(str || '');
    return div.innerHTML;
  }
});
