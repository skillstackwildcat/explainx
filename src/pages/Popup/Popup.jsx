import React from 'react';
import './Popup.css';

function useSummaries() {
  const [summaries, setSummaries] = React.useState([]);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    const result = await chrome.storage.local.get(['summaries']);
    setSummaries(Array.isArray(result.summaries) ? result.summaries : []);
    setLoading(false);
  }, []);

  const remove = React.useCallback(async (id) => {
    const result = await chrome.storage.local.get(['summaries']);
    const next = (Array.isArray(result.summaries) ? result.summaries : []).filter(
      (s) => s.id !== id
    );
    await chrome.storage.local.set({ summaries: next });
    setSummaries(next);
  }, []);

  const clearAll = React.useCallback(async () => {
    await chrome.storage.local.set({ summaries: [] });
    setSummaries([]);
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  React.useEffect(() => {
    const listener = (changes, area) => {
      if (area === 'local' && changes.summaries) {
        load();
      }
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, [load]);

  return { summaries, loading, remove, clearAll };
}

const formatDate = (ts) => {
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return '';
  }
};

function useApiKey() {
  const [apiKey, setApiKey] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const loadKey = React.useCallback(async () => {
    const { openai_api_key } = await chrome.storage.local.get(['openai_api_key']);
    setApiKey(typeof openai_api_key === 'string' ? openai_api_key : '');
  }, []);

  const saveKey = React.useCallback(async (value) => {
    setSaving(true);
    await chrome.storage.local.set({ openai_api_key: value.trim() });
    setApiKey(value.trim());
    setSaving(false);
  }, []);

  React.useEffect(() => {
    loadKey();
  }, [loadKey]);

  return { apiKey, setApiKey, saveKey, saving };
}

const Popup = () => {
  const { summaries, loading, remove, clearAll } = useSummaries();
  const { apiKey, setApiKey, saveKey, saving } = useApiKey();
  return (
    <div className="popup-root">
      <div className="popup-header">
        <div className="popup-title">Explainx</div>
        {summaries.length > 0 && (
          <button className="btn ghost" onClick={clearAll}>Clear all</button>
        )}
      </div>
      <div className="settings">
        <label className="label" htmlFor="apiKey">OpenAI API Key</label>
        <div className="row">
          <input
            id="apiKey"
            className="input"
            type="password"
            placeholder="sk-..."
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
          />
          <button className="btn" onClick={() => saveKey(apiKey)} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
        <div className="hint">Your key is stored locally and used only for summaries.</div>
      </div>
      {loading ? (
        <div className="empty">Loading…</div>
      ) : summaries.length === 0 ? (
        <div className="empty">No saved summaries yet. Open a page and click Explainx.</div>
      ) : (
        <ul className="list">
          {summaries.map((s) => (
            <li className="card" key={s.id}>
              <div className="card-head">
                <div className="card-title" title={s.title}>{s.title}</div>
                <button className="btn" onClick={() => remove(s.id)}>Delete</button>
              </div>
              <div className="meta">
                <span className="url" title={s.url}>{new URL(s.url).hostname}</span>
                <span className="dot">•</span>
                <span className="date">{formatDate(s.createdAt)}</span>
              </div>
              <pre className="snippet">{(s.content || '').slice(0, 400)}{(s.content || '').length > 400 ? '…' : ''}</pre>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default Popup;
