// Gemini の各応答 (<model-response>) の左にアイコンを付け、LINE風の表示にする
(() => {
  const ICON_SVG = `
<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="glc-g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#4285F4"/>
      <stop offset="0.5" stop-color="#9B72CB"/>
      <stop offset="1" stop-color="#D96570"/>
    </linearGradient>
  </defs>
  <path fill="url(#glc-g)" d="M14 28C14 26.06 13.63 24.24 12.88 22.53 12.16 20.82 11.16 19.33 9.91 18.08 8.66 16.83 7.18 15.84 5.47 15.12 3.76 14.37 1.94 14 0 14 1.94 14 3.76 13.64 5.47 12.92 7.18 12.17 8.66 11.16 9.91 9.91 11.16 8.66 12.16 7.18 12.88 5.47 13.63 3.76 14 1.94 14 0 14 1.94 14.36 3.76 15.08 5.47 15.83 7.18 16.84 8.66 18.09 9.91 19.34 11.16 20.82 12.17 22.53 12.92 24.24 13.64 26.06 14 28 14 26.06 14 24.24 14.37 22.53 15.12 20.82 15.84 19.34 16.83 18.09 18.08 16.84 19.33 15.83 20.82 15.08 22.53 14.36 24.24 14 26.06 14 28Z"/>
</svg>`;

  let customIcon = null; // 設定画面で指定した画像 (data URL)

  function renderAvatar(avatar) {
    if (customIcon) {
      avatar.innerHTML = '';
      const img = document.createElement('img');
      img.src = customIcon;
      img.alt = 'Gemini';
      avatar.appendChild(img);
      avatar.classList.add('glc-custom');
    } else {
      avatar.innerHTML = ICON_SVG;
      avatar.classList.remove('glc-custom');
    }
  }

  function refreshAll() {
    document.querySelectorAll('.glc-avatar').forEach(renderAvatar);
  }

  chrome.storage.local.get('customIcon', (res) => {
    customIcon = res.customIcon || null;
    refreshAll();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && 'customIcon' in changes) {
      customIcon = changes.customIcon.newValue || null;
      refreshAll();
    }
  });

  function decorate(root = document) {
    root.querySelectorAll('model-response:not([data-glc])').forEach((el) => {
      el.setAttribute('data-glc', '1');
      el.classList.add('glc-model');
      const avatar = document.createElement('div');
      avatar.className = 'glc-avatar';
      renderAvatar(avatar);
      const name = document.createElement('div');
      name.className = 'glc-name';
      name.textContent = 'Gemini';
      el.prepend(name);
      el.prepend(avatar);
    });
    root.querySelectorAll('user-query:not([data-glc])').forEach((el) => {
      el.setAttribute('data-glc', '1');
      el.classList.add('glc-user');
    });
  }

  decorate();
  // Gemini はSPAなので、会話の追加・切り替えを監視して都度適用する
  new MutationObserver(() => decorate()).observe(document.body, {
    childList: true,
    subtree: true,
  });
})();
