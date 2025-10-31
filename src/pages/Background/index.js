console.log('Explainx background initialized');

async function callOpenAI({ apiKey, content }) {
  const body = {
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: 'You summarize webpage content concisely in bullet points.' },
      { role: 'user', content: `Summarize the following page content in 5-8 bullets, clear and scannable.\n\n${content}` },
    ],
    temperature: 0.3,
  };

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`OpenAI error ${res.status}: ${errText}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || '';
  return text.trim();
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'EXPLAINX_GENERATE_SUMMARY') {
    (async () => {
      try {
        const { openai_api_key } = await chrome.storage.local.get(['openai_api_key']);
        if (!openai_api_key) {
          sendResponse({ ok: false, error: 'NO_API_KEY' });
          return;
        }
        const summary = await callOpenAI({ apiKey: openai_api_key, content: message.content || '' });
        sendResponse({ ok: true, summary });
      } catch (e) {
        sendResponse({ ok: false, error: String(e && e.message ? e.message : e) });
      }
    })();
    return true; // keep the message channel open for async response
  }
});
