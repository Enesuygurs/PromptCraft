/* ══════════════════════════════════════════════════════
   PromptCraft — API Layer
   Gemini API communication & API key management
   ══════════════════════════════════════════════════════ */

function saveApiKey() {
  const key = document.getElementById('apiKey').value.trim();
  if (!key) { alert('Lütfen geçerli bir API anahtarı girin.'); return; }
  localStorage.setItem('gemini_api_key', key);
  setApiStatus(true);
}

function setApiStatus(ok) {
  const el = document.getElementById('apiStatus');
  el.className = ok ? 'api-status ok' : 'api-status missing';
  el.innerHTML  = ok ? '<span>✓ API anahtarı kaydedildi</span>' : '<span>— API anahtarı girilmedi</span>';
}

function getValidInput() {
  const apiKey = localStorage.getItem('gemini_api_key') || document.getElementById('apiKey').value.trim();
  const userInput = document.getElementById('userInput').value.trim();
  if (!apiKey) { showError('Lütfen önce Gemini API anahtarınızı girin ve kaydedin.'); return null; }
  if (!userInput || userInput.length < 5) { showError('Lütfen ne yapmak istediğinizi daha detaylı açıklayın.'); return null; }
  return { apiKey, userInput };
}

async function callGemini(apiKey, systemText, userText, maxTokens = 1024) {
  const payload = {
    system_instruction: { parts: [{ text: systemText }] },
    contents: [{ role: 'user', parts: [{ text: userText }] }],
    generationConfig: { temperature: 0.7, topK: 40, topP: 0.95, maxOutputTokens: maxTokens }
  };
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${apiKey}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `HTTP ${res.status}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Yapay zekadan geçerli bir yanıt alınamadı.');
  return text;
}
