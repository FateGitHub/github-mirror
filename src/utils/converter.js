import { BUILT_IN_MIRRORS } from './mirrors.js';

export const GITHUB_NON_REPO_FIRST_SEGMENTS = [
  'settings', 'notifications', 'new', 'organizations', 'explore',
  'topics', 'trending', 'collections', 'events', 'sponsors',
  'features', 'enterprise', 'team', 'pricing', 'search',
  'login', 'signup', 'join', 'sessions', 'password_reset',
  'about', 'contact', 'security', 'site', 'codeload',
  'raw', 'gist', 'apps', 'marketplace', 'customers',
  'status', 'dev', 'education', 'community'
];

const NON_REPO_SEGMENT_PATTERN = GITHUB_NON_REPO_FIRST_SEGMENTS
  .map((segment) => segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  .join('|');

export const GITHUB_REPO_REDIRECT_REGEX = '^https://github\\.com/[^/?#]+/[^/?#]+/?(?:[?#].*)?$';
export const GITHUB_NON_REPO_ALLOW_REGEX = `^https://github\\.com/(?:${NON_REPO_SEGMENT_PATTERN})/[^/?#]+/?(?:[?#].*)?$`;

/**
 * 判断给定的 URL 是否为 GitHub 仓库主页。
 * 仅允许 github.com/{owner}/{repo}，可带结尾斜杠和查询参数。
 * @param {string} url
 * @returns {boolean}
 */
export function isGitHubRepoPage(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== 'github.com') return false;

    const segments = parsed.pathname.split('/').filter(Boolean);
    return segments.length === 2 && !isGitHubNonRepoPage(segments);
  } catch {
    return false;
  }
}

/**
 * 判断路径是否为已知的 GitHub 非仓库页面。
 * @param {string[]} segments
 * @returns {boolean}
 */
function isGitHubNonRepoPage(segments) {
  return GITHUB_NON_REPO_FIRST_SEGMENTS.includes((segments[0] || '').toLowerCase());
}

/**
 * 规范化镜像域名输入。
 * @param {string} mirrorDomain
 * @returns {string}
 */
export function normalizeMirrorDomain(mirrorDomain) {
  return String(mirrorDomain || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase();
}

/**
 * 将 GitHub URL 转换为镜像站 URL。
 * 仅转换仓库主页地址。
 * @param {string} githubUrl
 * @param {string} mirrorDomain
 * @returns {string|null}
 */
export function toMirrorUrl(githubUrl, mirrorDomain) {
  const normalizedMirrorDomain = normalizeMirrorDomain(mirrorDomain);
  if (!normalizedMirrorDomain || !isGitHubRepoPage(githubUrl)) return null;

  try {
    const parsed = new URL(githubUrl);
    parsed.protocol = 'https:';
    parsed.hostname = normalizedMirrorDomain;
    parsed.port = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * 将镜像站 URL 转换回 GitHub URL。
 * @param {string} mirrorUrl
 * @returns {string|null}
 */
export function toGitHubUrl(mirrorUrl) {
  try {
    const parsed = new URL(mirrorUrl);
    parsed.protocol = 'https:';
    parsed.hostname = 'github.com';
    parsed.port = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * 获取所有镜像站域名列表（包括内置和自定义）。
 * @param {Array} customMirrors
 * @returns {string[]}
 */
export function getAllMirrorDomains(customMirrors = []) {
  const builtIn = BUILT_IN_MIRRORS.map((mirror) => normalizeMirrorDomain(mirror.domain));
  const custom = customMirrors.map((mirror) => normalizeMirrorDomain(mirror?.domain));
  return [...new Set([...builtIn, ...custom].filter(Boolean))];
}

/**
 * 生成 Content Script 的镜像站匹配规则，同时覆盖裸域和子域名。
 * @param {Array} customMirrors
 * @returns {string[]}
 */
export function getMirrorContentScriptMatches(customMirrors = []) {
  return getAllMirrorDomains(customMirrors).flatMap((domain) => [
    `*://${domain}/*`,
    `*://*.${domain}/*`
  ]);
}

/**
 * 生成 GitHub 仓库主页重定向条件。
 * declarativeNetRequest 的 condition 里不能同时指定 urlFilter 和 regexFilter。
 * @returns {{resourceTypes: string[], regexFilter: string}}
 */
export function getGitHubRepoRedirectCondition() {
  return {
    resourceTypes: ['main_frame'],
    regexFilter: GITHUB_REPO_REDIRECT_REGEX
  };
}

/**
 * 生成 GitHub 全局页面放行条件，避免双层路径误命中重定向规则。
 * @returns {{resourceTypes: string[], regexFilter: string}}
 */
export function getGitHubNonRepoAllowCondition() {
  return {
    resourceTypes: ['main_frame'],
    regexFilter: GITHUB_NON_REPO_ALLOW_REGEX
  };
}

/**
 * 根据镜像站 ID 查找镜像站信息。
 * @param {string} mirrorId
 * @param {Array} customMirrors
 * @returns {object|null}
 */
export function findMirrorById(mirrorId, customMirrors = []) {
  let found = BUILT_IN_MIRRORS.find((mirror) => mirror.id === mirrorId);
  if (!found) {
    found = customMirrors.find((mirror) => mirror.id === mirrorId);
  }
  return found || BUILT_IN_MIRRORS[0];
}
