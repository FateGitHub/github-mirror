(function () {
  'use strict';

  const STYLE_ID = 'gmr-floating-style';
  const BUTTON_ID = 'gmr-floating-button';

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) {
      return;
    }

    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .gmr-float-btn {
        position: fixed;
        bottom: 28px;
        right: 28px;
        z-index: 2147483647;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 18px;
        background: #24292F;
        color: #ffffff;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
        font-size: 13px;
        font-weight: 500;
        border: none;
        border-radius: 24px;
        cursor: pointer;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
        transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
        text-decoration: none;
        line-height: 1;
        user-select: none;
      }

      .gmr-float-btn:hover {
        transform: translateY(-2px) scale(1.03);
        box-shadow: 0 6px 24px rgba(0, 0, 0, 0.4);
        background: #2D333B;
      }

      .gmr-float-btn:active {
        transform: translateY(0) scale(0.98);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
      }

      .gmr-float-btn svg {
        flex-shrink: 0;
      }

      .gmr-float-btn span {
        white-space: nowrap;
      }

      @keyframes gmr-slide-up {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
      }

      .gmr-float-btn {
        animation: gmr-slide-up 0.35s cubic-bezier(0.4, 0, 0.2, 1) both;
      }
    `;

    (document.head || document.documentElement).appendChild(style);
  }

  function createGitHubUrl() {
    const githubUrl = new URL(window.location.href);
    githubUrl.protocol = 'https:';
    githubUrl.hostname = 'github.com';
    githubUrl.port = '';
    return githubUrl.toString();
  }

  function mountButton() {
    if (!document.body || document.getElementById(BUTTON_ID)) {
      return;
    }

    ensureStyle();

    const button = document.createElement('a');
    button.id = BUTTON_ID;
    button.href = createGitHubUrl();
    button.className = 'gmr-float-btn';
    button.title = '返回 GitHub 原站';
    button.setAttribute('aria-label', '返回 GitHub 原站');
    button.innerHTML = `
      <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
        <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/>
      </svg>
      <span>返回 GitHub</span>
    `;

    document.body.appendChild(button);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountButton, { once: true });
    return;
  }

  mountButton();
})();
