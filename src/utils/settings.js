import { normalizeMirrorDomain } from './converter.js';
import { BUILT_IN_MIRRORS, DEFAULT_SETTINGS } from './mirrors.js';

export const STORAGE_KEYS = ['settings', 'customMirrors'];

const BUILT_IN_MIRROR_IDS = new Set(BUILT_IN_MIRRORS.map((mirror) => mirror.id));
const BUILT_IN_MIRROR_DOMAINS = new Set(BUILT_IN_MIRRORS.map((mirror) => normalizeMirrorDomain(mirror.domain)));

function getFallbackCustomMirrorId(domain, index) {
  const safeDomain = String(domain || '')
    .replace(/[^a-z0-9]+/gi, '_')
    .replace(/^_+|_+$/g, '');

  return `custom_${safeDomain || index + 1}`;
}

export function createCustomMirror({ id, name, domain }) {
  return {
    id: String(id || '').trim(),
    name: String(name || '').trim(),
    domain: normalizeMirrorDomain(domain)
  };
}

export function sanitizeCustomMirrors(customMirrors = []) {
  if (!Array.isArray(customMirrors)) {
    return [];
  }

  const seenIds = new Set();
  const seenDomains = new Set(BUILT_IN_MIRROR_DOMAINS);

  return customMirrors.reduce((result, mirror, index) => {
    const normalizedMirror = createCustomMirror({
      id: mirror?.id || getFallbackCustomMirrorId(mirror?.domain, index),
      name: mirror?.name,
      domain: mirror?.domain
    });

    if (!normalizedMirror.id || !normalizedMirror.name || !normalizedMirror.domain) {
      return result;
    }

    if (seenIds.has(normalizedMirror.id) || seenDomains.has(normalizedMirror.domain)) {
      return result;
    }

    seenIds.add(normalizedMirror.id);
    seenDomains.add(normalizedMirror.domain);
    result.push(normalizedMirror);
    return result;
  }, []);
}

export function normalizeSettings(settings = {}, customMirrors = []) {
  const enabled = typeof settings?.enabled === 'boolean'
    ? settings.enabled
    : DEFAULT_SETTINGS.enabled;

  const candidateMirrorId = String(settings?.currentMirrorId || '').trim();
  const availableMirrorIds = new Set([
    ...BUILT_IN_MIRROR_IDS,
    ...customMirrors.map((mirror) => mirror.id)
  ]);

  return {
    enabled,
    currentMirrorId: availableMirrorIds.has(candidateMirrorId)
      ? candidateMirrorId
      : DEFAULT_SETTINGS.currentMirrorId
  };
}

export function normalizeStoredConfig(data = {}) {
  const customMirrors = sanitizeCustomMirrors(data.customMirrors);

  return {
    settings: normalizeSettings(data.settings, customMirrors),
    customMirrors
  };
}

export function shouldPersistNormalizedConfig(rawData = {}, normalizedData = normalizeStoredConfig(rawData)) {
  const comparableRawData = {
    settings: rawData?.settings,
    customMirrors: Array.isArray(rawData?.customMirrors) ? rawData.customMirrors : []
  };

  return JSON.stringify(comparableRawData) !== JSON.stringify(normalizedData);
}
