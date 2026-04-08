import assert from 'node:assert/strict';
import test from 'node:test';

import {
  GITHUB_NON_REPO_ALLOW_REGEX,
  GITHUB_REPO_REDIRECT_REGEX,
  getGitHubNonRepoAllowCondition,
  getGitHubRepoRedirectCondition,
  getMirrorContentScriptMatches,
  isGitHubRepoPage,
  toGitHubUrl,
  toMirrorUrl
} from '../src/utils/converter.js';

const validRepoUrls = [
  'https://github.com/FateGitHub/MineMD',
  'https://github.com/abhigyanpatwari/GitNexus',
  'https://github.com/facebook/react',
  'https://github.com/microsoft/TypeScript/',
  'https://github.com/vuejs/core?tab=readme-ov-file'
];

const invalidRepoUrls = [
  'https://github.com/FateGitHub',
  'https://github.com/FateGitHub/MineMD/issues',
  'https://github.com/explore',
  'https://github.com/settings/profile',
  'https://github.com/orgs/github/repositories'
];

test('识别任意 GitHub 仓库主页地址', () => {
  for (const url of validRepoUrls) {
    assert.equal(isGitHubRepoPage(url), true, `应识别为仓库主页: ${url}`);
  }
});

test('拒绝非仓库主页地址', () => {
  for (const url of invalidRepoUrls) {
    assert.equal(isGitHubRepoPage(url), false, `不应识别为仓库主页: ${url}`);
  }
});

test('将任意仓库主页地址转换为镜像地址', () => {
  const cases = [
    [
      'https://github.com/FateGitHub/MineMD?tab=readme-ov-file#top',
      'https://kkgithub.com/FateGitHub/MineMD?tab=readme-ov-file#top'
    ],
    [
      'https://github.com/abhigyanpatwari/GitNexus',
      'https://kkgithub.com/abhigyanpatwari/GitNexus'
    ],
    [
      'https://github.com/facebook/react',
      'https://kkgithub.com/facebook/react'
    ]
  ];

  for (const [input, expected] of cases) {
    assert.equal(toMirrorUrl(input, 'kkgithub.com'), expected);
  }
});

test('非仓库主页地址不执行镜像转换', () => {
  assert.equal(toMirrorUrl('https://github.com/FateGitHub/MineMD/issues', 'kkgithub.com'), null);
  assert.equal(toMirrorUrl('https://github.com/explore', 'kkgithub.com'), null);
  assert.equal(toMirrorUrl('https://github.com/settings/profile', 'kkgithub.com'), null);
});

test('将镜像地址还原为 GitHub 地址', () => {
  assert.equal(
    toGitHubUrl('https://kkgithub.com/FateGitHub/MineMD?tab=readme-ov-file#top'),
    'https://github.com/FateGitHub/MineMD?tab=readme-ov-file#top'
  );
});

test('生成同时覆盖裸域与子域名的镜像匹配规则', () => {
  const matches = getMirrorContentScriptMatches([{ id: 'custom', domain: 'git.example.com' }]);

  assert.deepEqual(matches, [
    '*://kkgithub.com/*',
    '*://*.kkgithub.com/*',
    '*://hub.njuu.cf/*',
    '*://*.hub.njuu.cf/*',
    '*://ghproxy.net/*',
    '*://*.ghproxy.net/*',
    '*://hub.nuaa.cf/*',
    '*://*.hub.nuaa.cf/*',
    '*://github.moeyy.xyz/*',
    '*://*.github.moeyy.xyz/*',
    '*://gh-proxy.com/*',
    '*://*.gh-proxy.com/*',
    '*://git.example.com/*',
    '*://*.git.example.com/*'
  ]);
});

test('DNR 重定向条件仅使用 regexFilter', () => {
  assert.deepEqual(getGitHubRepoRedirectCondition(), {
    resourceTypes: ['main_frame'],
    regexFilter: GITHUB_REPO_REDIRECT_REGEX
  });
});

test('DNR 放行条件仅匹配 GitHub 全局双层页面', () => {
  assert.deepEqual(getGitHubNonRepoAllowCondition(), {
    resourceTypes: ['main_frame'],
    regexFilter: GITHUB_NON_REPO_ALLOW_REGEX
  });

  const allowRegex = new RegExp(GITHUB_NON_REPO_ALLOW_REGEX);
  assert.equal(allowRegex.test('https://github.com/settings/profile'), true);
  assert.equal(allowRegex.test('https://github.com/about/releases'), true);
  assert.equal(allowRegex.test('https://github.com/facebook/react'), false);
});

test('重定向正则匹配任意仓库主页', () => {
  const repoRegex = new RegExp(GITHUB_REPO_REDIRECT_REGEX);

  for (const url of validRepoUrls) {
    assert.equal(repoRegex.test(url), true, `正则应命中: ${url}`);
  }

  assert.equal(repoRegex.test('https://github.com/FateGitHub'), false);
  assert.equal(repoRegex.test('https://github.com/FateGitHub/MineMD/issues'), false);
  assert.equal(repoRegex.test('https://github.com/explore'), false);
});
