(() => {
  'use strict';

  const panel = document.getElementById('grammar-form');
  if (!panel || sessionStorage.getItem('admin_ok') !== '1') return;

  const queryInput = document.getElementById('grammar-query');
  const sourceSelect = document.getElementById('grammar-source');
  const clearButton = document.getElementById('grammar-clear');
  const browseButton = document.getElementById('grammar-browse');
  const status = document.getElementById('grammar-status');
  const results = document.getElementById('grammar-results');
  const moreButton = document.getElementById('grammar-more');
  const retryButton = document.getElementById('grammar-retry');
  const pageSize = 6;
  let entries = [];
  let matches = [];
  let shown = 0;
  let composing = false;
  let browsingAll = false;

  function normalize(value) {
    return String(value).normalize('NFKC').toLowerCase()
      .replace(/[\s\u200b-\u200d\ufeff!"#$%&'()*+,\-./:;<=>?@[\]\\^_`{|}~，。！？、；：「」『』（）【】《》〈〉—–－＋／’‘“”]/g, '');
  }

  function prepareEntries(data) {
    if (!Array.isArray(data) || data.some(entry => !entry ||
      typeof entry.student !== 'string' || !entry.student.trim() ||
      typeof entry.code !== 'string' || !entry.code.trim() ||
      typeof entry.title !== 'string' ||
      !Array.isArray(entry.tags) || entry.tags.some(tag => typeof tag !== 'string') ||
      !Array.isArray(entry.keywords) || entry.keywords.some(keyword => typeof keyword !== 'string'))) {
      throw new Error('文法教材清單格式不正確');
    }
    return data.map(entry => ({
      ...entry,
      searchText: [entry.student, entry.code, entry.title, ...entry.tags, ...entry.keywords].map(normalize).join('\n'),
    }));
  }

  function findEntries(data, query, student) {
    const terms = query.normalize('NFKC').trim().split(/\s+/).map(normalize).filter(Boolean);
    if (query.trim() && !terms.length) return [];
    return data.filter(entry => (!student || entry.student === student) &&
      terms.every(term => entry.searchText.includes(term)));
  }

  function previewUrl(entry) {
    const url = new URL('play.html', location.href);
    url.searchParams.set('src', entry.student);
    url.searchParams.set('units', entry.code);
    return url.href;
  }

  function makeResult(entry) {
    const row = document.createElement('li');
    row.className = 'grammar-result';
    const heading = document.createElement('h3');
    heading.textContent = `${entry.student} · ${entry.title}`;
    const code = document.createElement('p');
    code.className = 'grammar-code';
    code.textContent = entry.code;
    const tags = document.createElement('div');
    tags.className = 'grammar-tags';
    if (entry.tags.length) {
      entry.tags.forEach(tag => {
        const label = document.createElement('span');
        label.className = 'grammar-tag';
        label.textContent = tag;
        tags.appendChild(label);
      });
    } else {
      const label = document.createElement('span');
      label.className = 'grammar-no-topics';
      label.textContent = '無文法專項';
      tags.appendChild(label);
    }
    const open = document.createElement('a');
    open.className = 'grammar-open';
    open.href = previewUrl(entry);
    open.target = '_blank';
    open.rel = 'noopener noreferrer';
    open.textContent = '開啟教材 ↗';
    open.setAttribute('aria-label', `開啟 ${entry.student} ${entry.title} 教材（新分頁）`);
    row.append(heading, code, tags, open);
    return row;
  }

  function showMore() {
    const next = matches.slice(shown, shown + pageSize);
    const fragment = document.createDocumentFragment();
    next.forEach(entry => fragment.appendChild(makeResult(entry)));
    results.appendChild(fragment);
    shown += next.length;
    status.textContent = matches.length
      ? `找到 ${matches.length} 份教材${shown < matches.length ? `，目前顯示 ${shown} 份` : ''}。`
      : (entries.length ? '沒有符合的教材。試試較短的文法名稱，或按「瀏覽全部」查看所有教材。' : '目前沒有可搜尋的教材。');
    moreButton.hidden = shown >= matches.length;
    moreButton.textContent = `再顯示 ${Math.min(pageSize, matches.length - shown)} 份教材`;
  }

  function search(keepBrowsing = false) {
    if (!keepBrowsing) browsingAll = false;
    matches = findEntries(entries, queryInput.value, sourceSelect.value);
    shown = 0;
    results.replaceChildren();
    status.classList.remove('error');
    if (!queryInput.value.trim() && !sourceSelect.value && !browsingAll) {
      status.textContent = `已收錄 ${entries.length} 份教材。輸入關鍵字、選擇來源學生，或按「瀏覽全部」。`;
      moreButton.hidden = true;
      return;
    }
    showMore();
  }

  async function load() {
    queryInput.disabled = sourceSelect.disabled = clearButton.disabled = browseButton.disabled = true;
    retryButton.hidden = moreButton.hidden = true;
    status.classList.remove('error');
    status.textContent = '載入文法教材中…';
    results.replaceChildren();
    try {
      const response = await fetch('data/grammar-index.json', { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      entries = prepareEntries(await response.json());
      const previousSource = sourceSelect.value;
      sourceSelect.replaceChildren();
      const all = document.createElement('option');
      all.value = ''; all.textContent = '全部學生';
      sourceSelect.appendChild(all);
      [...new Set(entries.map(entry => entry.student))].forEach(student => {
        const option = document.createElement('option');
        option.value = student; option.textContent = student;
        sourceSelect.appendChild(option);
      });
      sourceSelect.value = entries.some(entry => entry.student === previousSource) ? previousSource : '';
      queryInput.disabled = sourceSelect.disabled = clearButton.disabled = browseButton.disabled = false;
      search();
    } catch {
      status.textContent = '暫時無法載入文法教材。請重新載入後再試一次。';
      status.classList.add('error');
      retryButton.hidden = false;
    }
  }

  panel.addEventListener('submit', event => { event.preventDefault(); if (!queryInput.disabled) search(); });
  queryInput.addEventListener('compositionstart', () => { composing = true; });
  queryInput.addEventListener('compositionend', () => { composing = false; search(); });
  queryInput.addEventListener('input', event => { if (!composing && !event.isComposing) search(); });
  sourceSelect.addEventListener('change', () => search());
  browseButton.addEventListener('click', () => {
    queryInput.value = ''; sourceSelect.value = ''; browsingAll = true; search(true);
  });
  clearButton.addEventListener('click', () => {
    queryInput.value = ''; sourceSelect.value = ''; search(); queryInput.focus();
  });
  moreButton.addEventListener('click', showMore);
  retryButton.addEventListener('click', load);
  load();
})();
