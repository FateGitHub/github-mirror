import { findMirrorById, normalizeMirrorDomain } from '../utils/converter.js';
import { BUILT_IN_MIRRORS, DEFAULT_SETTINGS } from '../utils/mirrors.js';
import {
  STORAGE_KEYS,
  createCustomMirror,
  normalizeStoredConfig,
  shouldPersistNormalizedConfig
} from '../utils/settings.js';
import { getSyncData, setSyncData } from '../utils/storage.js';

const DOMAIN_PATTERN = /^[a-zA-Z0-9]([a-zA-Z0-9\-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9\-]*[a-zA-Z0-9])?)*$/;
const MIRROR_TEST_TIMEOUT_MS = 8000;
const EMPTY_CUSTOM_MIRROR_LIST_HTML = '<p class="empty-state">暂无自定义镜像站</p>';

let toastTimerId = 0;

document.addEventListener('DOMContentLoaded', () => {
  const mirrorListEl = document.getElementById('mirrorList');
  const customMirrorListEl = document.getElementById('customMirrorList');
  const customNameEl = document.getElementById('customName');
  const customDomainEl = document.getElementById('customDomain');
  const btnAddCustom = document.getElementById('btnAddCustom');
  const btnAddAndTest = document.getElementById('btnAddAndTest');
  const btnTestCurrentMirror = document.getElementById('btnTestCurrentMirror');
  const btnExport = document.getElementById('btnExport');
  const btnImport = document.getElementById('btnImport');
  const fileImportEl = document.getElementById('fileImport');
  const toastEl = document.getElementById('toast');
  const mirrorTestTargetEl = document.getElementById('mirrorTestTarget');
  const mirrorTestBadgeEl = document.getElementById('mirrorTestBadge');
  const mirrorTestMessageEl = document.getElementById('mirrorTestMessage');

  loadSettings();

  btnAddCustom.addEventListener('click', () => {
    addCustomMirror({ testAfterAdd: false });
  });

  btnAddAndTest.addEventListener('click', () => {
    addCustomMirror({ testAfterAdd: true });
  });

  btnTestCurrentMirror.addEventListener('click', testCurrentMirrorAccessibility);
  btnExport.addEventListener('click', exportSettings);
  btnImport.addEventListener('click', () => fileImportEl.click());
  fileImportEl.addEventListener('change', importSettings);

  async function getConfig({ persistIfNeeded = false } = {}) {
    const rawData = await getSyncData(STORAGE_KEYS);
    const normalizedData = normalizeStoredConfig(rawData);

    if (persistIfNeeded && shouldPersistNormalizedConfig(rawData, normalizedData)) {
      await setSyncData(normalizedData);
    }

    return normalizedData;
  }

  async function loadSettings() {
    const { settings, customMirrors } = await getConfig({ persistIfNeeded: true });
    const currentMirror = findMirrorById(settings.currentMirrorId, customMirrors);

    renderBuiltInMirrors(settings.currentMirrorId);
    renderCustomMirrors(customMirrors, settings.currentMirrorId);
    renderMirrorTestState({
      status: 'idle',
      mirror: currentMirror,
      message: currentMirror
        ? '可点击“测试当前镜像”验证该域名是否可连通。'
        : '当前还没有可测试的镜像。'
    });
  }

  function renderBuiltInMirrors(currentMirrorId) {
    mirrorListEl.innerHTML = BUILT_IN_MIRRORS.map((mirror) => `
      <div class="mirror-item ${mirror.id === currentMirrorId ? 'selected' : ''}" data-mirror-id="${mirror.id}">
        <div class="mirror-radio"></div>
        <div class="mirror-details">
          <div class="mirror-item-name">${escapeHtml(mirror.name)}</div>
          <div class="mirror-item-domain">${escapeHtml(mirror.domain)}</div>
        </div>
        <span class="mirror-badge">内置</span>
      </div>
    `).join('');

    mirrorListEl.querySelectorAll('.mirror-item').forEach((item) => {
      item.addEventListener('click', () => {
        selectMirror(item.dataset.mirrorId);
      });
    });
  }

  function renderCustomMirrors(customMirrors, currentMirrorId) {
    if (customMirrors.length === 0) {
      customMirrorListEl.innerHTML = EMPTY_CUSTOM_MIRROR_LIST_HTML;
      return;
    }

    customMirrorListEl.innerHTML = customMirrors.map((mirror) => `
      <div class="custom-mirror-item ${mirror.id === currentMirrorId ? 'selected' : ''}">
        <div class="mirror-radio"></div>
        <div class="custom-mirror-info" data-mirror-id="${mirror.id}">
          <div class="custom-mirror-name">${escapeHtml(mirror.name)}</div>
          <div class="custom-mirror-domain">${escapeHtml(mirror.domain)}</div>
        </div>
        <button class="btn-delete" data-mirror-id="${mirror.id}" title="删除" type="button">
          <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
            <path fill-rule="evenodd" d="M3.72 3.72a.75.75 0 011.06 0L8 6.94l3.22-3.22a.75.75 0 111.06 1.06L9.06 8l3.22 3.22a.75.75 0 11-1.06 1.06L8 9.06l-3.22 3.22a.75.75 0 01-1.06-1.06L6.94 8 3.72 4.78a.75.75 0 010-1.06z"/>
          </svg>
        </button>
      </div>
    `).join('');

    customMirrorListEl.querySelectorAll('.custom-mirror-info').forEach((info) => {
      info.addEventListener('click', () => {
        selectMirror(info.dataset.mirrorId);
      });
    });

    customMirrorListEl.querySelectorAll('.btn-delete').forEach((button) => {
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        deleteCustomMirror(button.dataset.mirrorId);
      });
    });
  }

  async function selectMirror(mirrorId) {
    const { settings } = await getConfig();
    const nextSettings = {
      ...settings,
      currentMirrorId: mirrorId
    };

    await setSyncData({ settings: nextSettings });
    await loadSettings();
    showToast('已切换镜像站');
  }

  async function addCustomMirror({ testAfterAdd }) {
    const name = customNameEl.value.trim();
    const domain = normalizeMirrorDomain(customDomainEl.value);

    if (!name) {
      showToast('请输入镜像站名称');
      return;
    }

    if (!domain) {
      showToast('请输入镜像站域名');
      return;
    }

    if (!DOMAIN_PATTERN.test(domain)) {
      showToast('域名格式不正确');
      return;
    }

    const { settings, customMirrors } = await getConfig();

    if (
      customMirrors.some((mirror) => normalizeMirrorDomain(mirror.domain) === domain)
      || BUILT_IN_MIRRORS.some((mirror) => normalizeMirrorDomain(mirror.domain) === domain)
    ) {
      showToast('该镜像站已存在');
      return;
    }

    const newMirror = createCustomMirror({
      id: `custom_${Date.now()}`,
      name,
      domain
    });

    const nextCustomMirrors = [...customMirrors, newMirror];
    const nextSettings = {
      ...settings,
      currentMirrorId: newMirror.id
    };

    await setSyncData({
      customMirrors: nextCustomMirrors,
      settings: nextSettings
    });

    customNameEl.value = '';
    customDomainEl.value = '';
    await loadSettings();

    if (!testAfterAdd) {
      showToast('已添加自定义镜像');
      return;
    }

    showToast('已添加镜像，开始检测可访问性');
    await testMirrorAccessibility(newMirror);
  }

  async function deleteCustomMirror(mirrorId) {
    const { settings, customMirrors } = await getConfig();
    const nextCustomMirrors = customMirrors.filter((mirror) => mirror.id !== mirrorId);
    const nextSettings = {
      ...settings,
      currentMirrorId: settings.currentMirrorId === mirrorId
        ? DEFAULT_SETTINGS.currentMirrorId
        : settings.currentMirrorId
    };

    await setSyncData({
      customMirrors: nextCustomMirrors,
      settings: nextSettings
    });

    await loadSettings();
    showToast('已删除自定义镜像');
  }

  async function testCurrentMirrorAccessibility() {
    const { settings, customMirrors } = await getConfig();
    const mirror = findMirrorById(settings.currentMirrorId, customMirrors);

    if (!mirror) {
      renderMirrorTestState({
        status: 'error',
        mirror: null,
        message: '当前没有可检测的镜像站，请先选择或添加一个镜像。'
      });
      showToast('当前没有可测试的镜像');
      return;
    }

    await testMirrorAccessibility(mirror);
  }

  async function testMirrorAccessibility(mirror) {
    setTestingState(true);
    renderMirrorTestState({
      status: 'loading',
      mirror,
      message: `正在检测 https://${mirror.domain}/ 的连通性...`
    });

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), MIRROR_TEST_TIMEOUT_MS);
    const startedAt = performance.now();

    try {
      await fetch(`https://${mirror.domain}/`, {
        method: 'GET',
        mode: 'no-cors',
        cache: 'no-store',
        redirect: 'follow',
        credentials: 'omit',
        signal: controller.signal
      });

      const duration = Math.round(performance.now() - startedAt);
      renderMirrorTestState({
        status: 'success',
        mirror,
        message: `已检测到网络响应，当前镜像可访问（约 ${duration} ms）。`
      });
      showToast('当前镜像可访问');
    } catch (error) {
      renderMirrorTestState({
        status: 'error',
        mirror,
        message: `检测失败：${getFetchErrorMessage(error)}`
      });
      showToast('当前镜像暂时不可访问');
    } finally {
      window.clearTimeout(timeoutId);
      setTestingState(false);
    }
  }

  async function exportSettings() {
    const config = await getConfig({ persistIfNeeded: true });
    const exportData = {
      ...config,
      version: '1.1'
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'github-mirror-settings.json';
    anchor.click();
    URL.revokeObjectURL(url);
    showToast('设置已导出');
  }

  function importSettings(event) {
    const file = event.target.files[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = async (loadEvent) => {
      try {
        const data = JSON.parse(String(loadEvent.target?.result || ''));

        if (!data || typeof data !== 'object' || Array.isArray(data)) {
          throw new Error('无效的设置文件');
        }

        if (!('settings' in data) && !('customMirrors' in data)) {
          throw new Error('无效的设置文件');
        }

        const normalizedConfig = normalizeStoredConfig(data);
        await setSyncData(normalizedConfig);
        await loadSettings();
        showToast('设置已导入');
      } catch {
        showToast('导入失败：文件格式不正确');
      }
    };

    reader.readAsText(file);
    fileImportEl.value = '';
  }

  function renderMirrorTestState({ status, mirror, message }) {
    const badgeTextMap = {
      idle: '未检测',
      loading: '检测中',
      success: '可访问',
      error: '失败'
    };

    mirrorTestTargetEl.textContent = mirror
      ? `当前镜像：${mirror.name}（${mirror.domain}）`
      : '当前镜像：—';

    mirrorTestBadgeEl.textContent = badgeTextMap[status] || '未检测';
    mirrorTestBadgeEl.className = `mirror-test-badge status-${status}`;
    mirrorTestMessageEl.textContent = message;
  }

  function setTestingState(isTesting) {
    [btnAddCustom, btnAddAndTest, btnTestCurrentMirror].forEach((button) => {
      button.disabled = isTesting;
      button.classList.toggle('is-loading', isTesting);
      button.setAttribute('aria-busy', String(isTesting));
    });
  }

  function getFetchErrorMessage(error) {
    if (error?.name === 'AbortError') {
      return '连接超时，请稍后重试或更换镜像域名';
    }

    return error?.message || '无法建立网络连接';
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('show');

    if (toastTimerId) {
      window.clearTimeout(toastTimerId);
    }

    toastTimerId = window.setTimeout(() => {
      toastEl.classList.remove('show');
      toastTimerId = 0;
    }, 2000);
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = String(str || '');
    return div.innerHTML;
  }
});
