// The release workflow updates the verification sections once per edition.
(() => {
  const zh = document.documentElement.lang.startsWith('zh');
  for (const link of document.querySelectorAll('.edition-links a[data-checksum]')) {
    const id = link.getAttribute('href').slice(1);
    const source = document.querySelector('#' + id + ' code:last-of-type');
    const digest = source && source.textContent.trim();
    if (!/^[a-f0-9]{64}$/i.test(digest)) continue;

    const panel = document.createElement('div');
    panel.className = 'digest-panel';
    panel.id = id + '-preview';
    panel.hidden = true;
    const code = document.createElement('code');
    code.textContent = digest;
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.textContent = zh ? '复制' : 'Copy';
    const status = document.createElement('span');
    status.setAttribute('role','status');
    panel.append(code, copy, status);

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.textContent = 'SHA-256';
    toggle.setAttribute('aria-label', link.getAttribute('aria-label'));
    toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-controls', panel.id);
    toggle.addEventListener('click', () => {
      panel.hidden = !panel.hidden;
      toggle.setAttribute('aria-expanded', String(!panel.hidden));
      status.textContent = '';
    });
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(digest);
        status.textContent = zh ? '已复制' : 'Copied';
      } catch {
        status.textContent = zh ? '请手动复制上方校验值' : 'Please copy the checksum above manually.';
        const selection = window.getSelection();
        if (selection) {
          const range = document.createRange();
          range.selectNodeContents(code);
          selection.removeAllRanges();
          selection.addRange(range);
        }
      }
    });
    link.parentElement.after(panel);
    link.replaceWith(toggle);
  }
})();
