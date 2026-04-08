import assert from 'node:assert/strict';
import test from 'node:test';

import {
  normalizeStoredConfig,
  shouldPersistNormalizedConfig
} from '../src/utils/settings.js';

test('归一化设置时移除无效和重复的自定义镜像', () => {
  const normalized = normalizeStoredConfig({
    settings: {
      enabled: false,
      currentMirrorId: 'custom_valid'
    },
    customMirrors: [
      { id: 'custom_valid', name: ' Example Mirror ', domain: 'https://mirror.example.com/path' },
      { id: 'custom_duplicate_domain', name: 'Duplicate Domain', domain: 'mirror.example.com' },
      { id: 'custom_builtin_domain', name: 'Built-in Duplicate', domain: 'kkgithub.com' },
      { id: '', name: 'Missing Id Mirror', domain: 'mirror-two.example.com' },
      { id: 'custom_missing_name', name: '   ', domain: 'mirror-three.example.com' }
    ]
  });

  assert.deepEqual(normalized, {
    settings: {
      enabled: false,
      currentMirrorId: 'custom_valid'
    },
    customMirrors: [
      { id: 'custom_valid', name: 'Example Mirror', domain: 'mirror.example.com' },
      { id: 'custom_mirror_two_example_com', name: 'Missing Id Mirror', domain: 'mirror-two.example.com' }
    ]
  });
});

test('归一化设置时为无效目标镜像回退默认值', () => {
  const normalized = normalizeStoredConfig({
    settings: {
      enabled: 'yes',
      currentMirrorId: 'missing-mirror'
    },
    customMirrors: 'invalid-value'
  });

  assert.deepEqual(normalized, {
    settings: {
      enabled: true,
      currentMirrorId: 'kkgithub'
    },
    customMirrors: []
  });
});

test('检测到原始配置需要被清洗时返回 true', () => {
  const rawConfig = {
    settings: {
      enabled: true,
      currentMirrorId: 'custom_valid'
    },
    customMirrors: [
      { id: 'custom_valid', name: 'Example Mirror', domain: 'https://mirror.example.com/repo', builtIn: false },
      { id: 'custom_duplicate', name: 'Duplicate', domain: 'mirror.example.com' }
    ]
  };

  assert.equal(shouldPersistNormalizedConfig(rawConfig), true);
  assert.equal(shouldPersistNormalizedConfig(normalizeStoredConfig(rawConfig)), false);
});
