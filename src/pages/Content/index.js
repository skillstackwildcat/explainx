// Inject Explainx floating action button and modal to show page text as-is

(function injectExplainx() {
  if (window.__explainxInjected) return;
  window.__explainxInjected = true;

  const styleId = 'explainx-styles';
  if (!document.getElementById(styleId)) {
    const linkEl = document.createElement('link');
    linkEl.id = styleId;
    linkEl.rel = 'stylesheet';
    linkEl.type = 'text/css';
    linkEl.href = chrome.runtime.getURL('content.styles.css');
    document.documentElement.appendChild(linkEl);
  }

  const button = document.createElement('button');
  button.className = 'explainx-fab';
  button.type = 'button';
  button.title = 'Explainx: Summarize this page';
  button.textContent = 'Explainx';

  const overlay = document.createElement('div');
  overlay.className = 'explainx-overlay hidden';

  const modal = document.createElement('div');
  modal.className = 'explainx-modal';

  const header = document.createElement('div');
  header.className = 'explainx-modal-header';
  const titleEl = document.createElement('div');
  titleEl.className = 'explainx-title';
  titleEl.textContent = document.title || 'Page';
  const closeBtn = document.createElement('button');
  closeBtn.className = 'explainx-close';
  closeBtn.type = 'button';
  closeBtn.textContent = '×';
  header.appendChild(titleEl);
  header.appendChild(closeBtn);

  const body = document.createElement('div');
  body.className = 'explainx-modal-body';
  const textarea = document.createElement('textarea');
  textarea.className = 'explainx-textarea';
  textarea.readOnly = true;
  body.appendChild(textarea);

  const footer = document.createElement('div');
  footer.className = 'explainx-modal-footer';
  const saveBtn = document.createElement('button');
  saveBtn.className = 'explainx-btn primary';
  saveBtn.textContent = 'Save';
  const regenBtn = document.createElement('button');
  regenBtn.className = 'explainx-btn';
  regenBtn.textContent = 'Re-generate';
  const discardBtn = document.createElement('button');
  discardBtn.className = 'explainx-btn ghost';
  discardBtn.textContent = 'Discard';
  footer.appendChild(saveBtn);
  footer.appendChild(regenBtn);
  footer.appendChild(discardBtn);

  modal.appendChild(header);
  modal.appendChild(body);
  modal.appendChild(footer);
  overlay.appendChild(modal);

  document.documentElement.appendChild(button);
  document.documentElement.appendChild(overlay);

  function extractPageText() {
    // Basic extraction for now: visible innerText
    const text = document.body ? document.body.innerText || '' : '';
    return text.trim();
  }

  function openModal() {
    textarea.value = '';
    overlay.classList.remove('hidden');
    document.documentElement.classList.add('explainx-no-scroll');
    textarea.scrollTop = 0;
  }

  function closeModal() {
    overlay.classList.add('hidden');
    document.documentElement.classList.remove('explainx-no-scroll');
  }

  async function saveSummary() {
    const summary = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      title: document.title || 'Untitled',
      url: location.href,
      createdAt: Date.now(),
      content: textarea.value,
    };
    try {
      const existing = await chrome.storage.local.get(['summaries']);
      const summaries = Array.isArray(existing.summaries)
        ? existing.summaries
        : [];
      summaries.unshift(summary);
      await chrome.storage.local.set({ summaries });
      closeModal();
    } catch (e) {
      // No-op
      closeModal();
    }
  }

  async function generateSummaryIntoTextarea() {
    regenBtn.disabled = true;
    regenBtn.textContent = 'Generating…';
    try {
      const text = extractPageText();
      const response = await chrome.runtime.sendMessage({
        type: 'EXPLAINX_GENERATE_SUMMARY',
        content: text,
      });
      if (response && response.ok && response.summary) {
        textarea.value = response.summary;
      } else if (response && response.error === 'NO_API_KEY') {
        textarea.value = text; // show raw text when no key
        alert('Please add your OpenAI API key in the extension popup to enable AI summaries.');
      } else {
        textarea.value = text; // fallback to raw text
      }
    } catch (e) {
      textarea.value = extractPageText();
    } finally {
      regenBtn.disabled = false;
      regenBtn.textContent = 'Re-generate';
    }
  }

  regenBtn.addEventListener('click', generateSummaryIntoTextarea);
  button.addEventListener('click', async () => {
    openModal();
    try {
      const { openai_api_key } = await chrome.storage.local.get(['openai_api_key']);
      if (typeof openai_api_key === 'string' && openai_api_key.trim().length > 0) {
        textarea.value = 'Generating summary…';
        await generateSummaryIntoTextarea();
      } else {
        textarea.value = extractPageText();
      }
    } catch (e) {
      textarea.value = extractPageText();
    }
  });
  saveBtn.addEventListener('click', saveSummary);
  discardBtn.addEventListener('click', closeModal);
  closeBtn.addEventListener('click', closeModal);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });
})();
