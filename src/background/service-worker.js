import {
  findMirrorById,
  getGitHubNonRepoAllowCondition,
  getGitHubRepoRedirectCondition,
  getMirrorContentScriptMatches
} from '../utils/converter.js';
import { DEFAULT_SETTINGS } from '../utils/mirrors.js';
import {
  STORAGE_KEYS,
  normalizeStoredConfig,
  shouldPersistNormalizedConfig
} from '../utils/settings.js';
import {
  getLocalData,
  getSyncData,
  patchLocalData,
  setSyncData
} from '../utils/storage.js';

const REDIRECT_RULE_ID = 1;
const NON_REPO_ALLOW_RULE_ID = 2;
const CONTENT_SCRIPT_ID = 'mirror-button';
const DIAGNOSTICS_KEY = 'runtimeDiagnostics';

chrome.runtime.onInstalled.addListener(() => {
  runTask('初始化扩展状态', syncExtensionState);
});

chrome.runtime.onStartup.addListener(() => {
  runTask('启动时同步扩展状态', syncExtensionState);
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'sync') return;
  if (!changes.settings && !changes.customMirrors) return;

  runTask('响应设置变更', syncExtensionState);
});

async function getStoredConfig({ persistIfNeeded = false } = {}) {
  const rawData = await getSyncData(STORAGE_KEYS);
  const normalizedData = normalizeStoredConfig(rawData);

  if (persistIfNeeded && shouldPersistNormalizedConfig(rawData, normalizedData)) {
    await setSyncData(normalizedData);
  }

  return normalizedData;
}

async function syncExtensionState() {
  await setRuntimeDiagnostics({
    lastSyncStatus: 'running',
    lastError: '',
    lastSyncAt: new Date().toISOString()
  });

  try {
    const { settings, customMirrors } = await getStoredConfig({ persistIfNeeded: true });

    await Promise.all([
      updateRedirectRules(settings, customMirrors),
      registerContentScripts(customMirrors)
    ]);

    await setRuntimeDiagnostics({
      lastSyncStatus: 'ok',
      lastError: '',
      lastSyncAt: new Date().toISOString()
    });
  } catch (error) {
    await setRuntimeDiagnostics({
      lastSyncStatus: 'error',
      lastError: error?.message || String(error),
      lastSyncAt: new Date().toISOString()
    });
    throw error;
  }
}

async function registerContentScripts(customMirrors) {
  try {
    await chrome.scripting.unregisterContentScripts({ ids: [CONTENT_SCRIPT_ID] });
  } catch {
    // 忽略首次注册时不存在的情况
  }

  const matches = getMirrorContentScriptMatches(customMirrors);

  await chrome.scripting.registerContentScripts([
    {
      id: CONTENT_SCRIPT_ID,
      js: ['src/content/mirror-button.js'],
      matches,
      runAt: 'document_idle'
    }
  ]);
}

async function updateRedirectRules(settings, customMirrors = []) {
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [REDIRECT_RULE_ID, NON_REPO_ALLOW_RULE_ID]
  });

  if (!settings.enabled) {
    return;
  }

  const mirror = findMirrorById(settings.currentMirrorId, customMirrors);
  if (!mirror) {
    return;
  }

  await chrome.declarativeNetRequest.updateDynamicRules({
    addRules: [
      {
        id: NON_REPO_ALLOW_RULE_ID,
        priority: 2,
        action: {
          type: 'allow'
        },
        condition: getGitHubNonRepoAllowCondition()
      },
      {
        id: REDIRECT_RULE_ID,
        priority: 1,
        action: {
          type: 'redirect',
          redirect: {
            transform: {
              host: mirror.domain,
              scheme: 'https'
            }
          }
        },
        condition: getGitHubRepoRedirectCondition()
      }
    ]
  });
}

async function inspectExtensionHealth() {
  const [{ settings, customMirrors }, diagnosticsData, dynamicRules, registeredScripts] = await Promise.all([
    getStoredConfig(),
    getLocalData([DIAGNOSTICS_KEY]),
    chrome.declarativeNetRequest.getDynamicRules(),
    chrome.scripting.getRegisteredContentScripts({ ids: [CONTENT_SCRIPT_ID] })
  ]);

  const mirror = findMirrorById(settings.currentMirrorId, customMirrors);
  const diagnostics = diagnosticsData[DIAGNOSTICS_KEY] || {};
  const expectedRedirectCondition = getGitHubRepoRedirectCondition();
  const expectedAllowCondition = getGitHubNonRepoAllowCondition();
  const expectedMatches = getMirrorContentScriptMatches(customMirrors);
  const activeRedirectRule = dynamicRules.find((rule) => rule.id === REDIRECT_RULE_ID) || null;
  const activeAllowRule = dynamicRules.find((rule) => rule.id === NON_REPO_ALLOW_RULE_ID) || null;
  const contentScript = registeredScripts.find((script) => script.id === CONTENT_SCRIPT_ID) || null;

  const redirectRuleRegistered = Boolean(activeRedirectRule);
  const allowRuleRegistered = Boolean(activeAllowRule);
  const redirectRuleMatchesExpected = !settings.enabled
    ? !activeRedirectRule
    : Boolean(
      activeRedirectRule
      && activeRedirectRule.action?.redirect?.transform?.host === mirror?.domain
      && activeRedirectRule.condition?.regexFilter === expectedRedirectCondition.regexFilter
    );

  const allowRuleMatchesExpected = !settings.enabled
    ? !activeAllowRule
    : Boolean(
      activeAllowRule
      && activeAllowRule.action?.type === 'allow'
      && activeAllowRule.condition?.regexFilter === expectedAllowCondition.regexFilter
    );

  const scriptRegistered = Boolean(contentScript);
  const actualMatches = Array.isArray(contentScript?.matches) ? [...contentScript.matches].sort() : [];
  const expectedSortedMatches = [...expectedMatches].sort();
  const contentScriptMatchesExpected = expectedSortedMatches.length === actualMatches.length
    && expectedSortedMatches.every((match, index) => match === actualMatches[index]);

  const issues = [];

  if (settings.enabled && !redirectRuleRegistered) {
    issues.push('未检测到 GitHub 仓库主页重定向规则');
  }
  if (settings.enabled && redirectRuleRegistered && !redirectRuleMatchesExpected) {
    issues.push('重定向规则已存在，但目标镜像或匹配条件与当前设置不一致');
  }
  if (settings.enabled && !allowRuleRegistered) {
    issues.push('未检测到 GitHub 全局页面放行规则');
  }
  if (settings.enabled && allowRuleRegistered && !allowRuleMatchesExpected) {
    issues.push('GitHub 全局页面放行规则与当前预期不一致');
  }
  if (!scriptRegistered) {
    issues.push('未检测到镜像页返回按钮脚本注册');
  }
  if (scriptRegistered && !contentScriptMatchesExpected) {
    issues.push('镜像页脚本的域名匹配范围不完整');
  }
  if (diagnostics.lastSyncStatus === 'error' && diagnostics.lastError) {
    issues.push(`最近一次同步失败：${diagnostics.lastError}`);
  }

  let overallStatus = 'ok';
  if (diagnostics.lastSyncStatus === 'running') {
    overallStatus = 'running';
  } else if (issues.length > 0) {
    overallStatus = diagnostics.lastSyncStatus === 'error' ? 'error' : 'warning';
  }

  return {
    overallStatus,
    enabled: settings.enabled,
    currentMirror: mirror,
    redirectRule: {
      expected: settings.enabled,
      registered: redirectRuleRegistered && allowRuleRegistered,
      valid: redirectRuleMatchesExpected && allowRuleMatchesExpected,
      targetHost: activeRedirectRule?.action?.redirect?.transform?.host || '—',
      regexFilter: activeRedirectRule?.condition?.regexFilter || '—'
    },
    contentScript: {
      registered: scriptRegistered,
      valid: scriptRegistered ? contentScriptMatchesExpected : false,
      matchCount: actualMatches.length,
      expectedMatchCount: expectedSortedMatches.length
    },
    diagnostics: {
      lastSyncAt: diagnostics.lastSyncAt || null,
      lastSyncStatus: diagnostics.lastSyncStatus || 'unknown',
      lastError: diagnostics.lastError || ''
    },
    issues
  };
}

async function setRuntimeDiagnostics(partial) {
  await patchLocalData(DIAGNOSTICS_KEY, partial);
}

function runTask(taskName, taskFactory) {
  Promise.resolve()
    .then(() => taskFactory())
    .catch((error) => {
      console.error(`[GitHub-Mirror] ${taskName}失败`, error);
    });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'GET_STATUS') {
    getStoredConfig()
      .then(({ settings, customMirrors }) => {
        const mirror = findMirrorById(settings.currentMirrorId, customMirrors);
        sendResponse({
          enabled: settings.enabled,
          currentMirror: mirror,
          customMirrors
        });
      })
      .catch((error) => {
        sendResponse({
          enabled: DEFAULT_SETTINGS.enabled,
          currentMirror: findMirrorById(DEFAULT_SETTINGS.currentMirrorId),
          customMirrors: [],
          error: error?.message || '读取扩展状态失败'
        });
      });
    return true;
  }

  if (message.type === 'GET_HEALTHCHECK') {
    inspectExtensionHealth()
      .then(sendResponse)
      .catch((error) => {
        sendResponse({
          overallStatus: 'error',
          issues: [error?.message || '自检失败'],
          diagnostics: {
            lastSyncAt: null,
            lastSyncStatus: 'error',
            lastError: error?.message || '自检失败'
          }
        });
      });
    return true;
  }

  if (message.type === 'RESYNC_EXTENSION') {
    syncExtensionState()
      .then(() => inspectExtensionHealth())
      .then(sendResponse)
      .catch(async (error) => {
        await setRuntimeDiagnostics({
          lastSyncStatus: 'error',
          lastError: error?.message || String(error),
          lastSyncAt: new Date().toISOString()
        });

        const health = await inspectExtensionHealth().catch(() => null);
        sendResponse(health || {
          overallStatus: 'error',
          issues: [error?.message || '重新同步失败'],
          diagnostics: {
            lastSyncAt: new Date().toISOString(),
            lastSyncStatus: 'error',
            lastError: error?.message || '重新同步失败'
          }
        });
      });
    return true;
  }

  if (message.type === 'TOGGLE_ENABLED') {
    getStoredConfig({ persistIfNeeded: true })
      .then(async ({ settings }) => {
        const nextSettings = {
          ...settings,
          enabled: !settings.enabled
        };

        await setSyncData({ settings: nextSettings });
        sendResponse({ enabled: nextSettings.enabled });
      })
      .catch((error) => {
        sendResponse({
          enabled: DEFAULT_SETTINGS.enabled,
          error: error?.message || '切换插件状态失败'
        });
      });
    return true;
  }

  return false;
});
