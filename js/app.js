/* ══════════════════════════════════════════════════════
   PromptCraft — Application Logic
   State, UI handlers, event bindings
   ══════════════════════════════════════════════════════ */

// ── State ──────────────────────────────────────────
let selectedCat  = 'auto';
let selectedMode = 'medium';
let improveMode  = false;
let resultText   = '';
let parsedQuestions = [];

// ── Init ───────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  const saved = localStorage.getItem('gemini_api_key');
  if (saved) { document.getElementById('apiKey').value = saved; setApiStatus(true); }
});

// ── Category ───────────────────────────────────────
function selectCat(btn) {
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  selectedCat = btn.dataset.cat;
}

// ── Mode ───────────────────────────────────────────
function selectMode(btn) {
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  selectedMode = btn.dataset.mode;
  document.getElementById('modeHint').textContent = modeHints[selectedMode];
}

// ── Improve Toggle ─────────────────────────────────
function toggleImprove() {
  improveMode = !improveMode;
  const tog   = document.getElementById('improveToggle');
  const lbl   = document.getElementById('improveLabel');
  const desc  = document.getElementById('improveDesc');
  const askBtn = document.getElementById('askBtn');
  const submitBtn = document.getElementById('submitBtn');
  tog.classList.toggle('on', improveMode);
  lbl.classList.toggle('on', improveMode);
  if (improveMode) {
    desc.textContent = 'Aktif — önce AI size sorular soracak, yanıtlarınıza göre daha güçlü prompt üretilecek.';
    askBtn.classList.add('visible');
    submitBtn.querySelector('.btn-text').textContent = 'Sorusuz Oluştur →';
  } else {
    desc.textContent = 'Devre dışı — prompt direkt oluşturulur.';
    askBtn.classList.remove('visible');
    submitBtn.querySelector('.btn-text').textContent = 'Prompt Oluştur →';
    hideQuestions();
  }
}

// ── Char Count ─────────────────────────────────────
function updateCharCount(ta) {
  const el = document.getElementById('charCount');
  el.textContent = `${ta.value.length} karakter`;
  el.style.color = ta.value.length > 1800 ? '#d06060' : '';
}

// ── Handle Submit ──────────────────────────────────
function handleSubmit() { generatePrompt(); }

// ── Ask Questions ──────────────────────────────────
async function askQuestions() {
  const v = getValidInput();
  if (!v) return;
  hideError();
  hideResult();
  hideQuestions();

  const askBtn = document.getElementById('askBtn');
  const askSpinner = document.getElementById('askSpinner');
  const askText = document.getElementById('askBtnText');
  askBtn.disabled = true;
  askSpinner.style.display = 'block';
  askText.style.display = 'none';

  try {
    const raw = await callGemini(v.apiKey, QUESTIONS_SYSTEM_PROMPT,
      `Kullanıcının ham isteği: "${v.userInput}"`, 400);

    parsedQuestions = raw.split('\n').map(l => l.trim()).filter(l => l.length > 4);
    renderQuestions(parsedQuestions);

  } catch (err) {
    showError(`Hata: ${err.message}`);
  } finally {
    askBtn.disabled = false;
    askSpinner.style.display = 'none';
    askText.style.display = 'inline';
  }
}

// ── Render Questions ───────────────────────────────
function renderQuestions(questions) {
  const list = document.getElementById('questionsList');
  list.innerHTML = questions.map((q, i) => `
    <div class="question-item">
      <div class="question-label">
        <span class="question-num">0${i + 1}</span>
        <span>${q}</span>
      </div>
      <textarea class="question-answer" id="answer_${i}" placeholder="Cevabınız... (boş bırakabilirsiniz)" rows="2"></textarea>
    </div>
  `).join('');
  document.getElementById('questionsSection').classList.add('visible');
  document.getElementById('questionsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ── Generate From Answers ──────────────────────────
async function generateFromAnswers() {
  const v = getValidInput();
  if (!v) return;
  hideError();
  hideResult();

  const finalBtn  = document.getElementById('generateFinalBtn');
  const finalSpinner = document.getElementById('finalSpinner');
  const finalText = document.getElementById('generateFinalText');
  finalBtn.disabled = true;
  finalSpinner.style.display = 'block';
  finalText.style.display = 'none';

  try {
    const qaPairs = parsedQuestions.map((q, i) => {
      const ans = document.getElementById(`answer_${i}`)?.value.trim() || '(yanıtlanmadı)';
      return `Soru: ${q}\nYanıt: ${ans}`;
    }).join('\n\n');

    const sysPrompt = buildSystemPrompt(selectedCat, selectedMode);
    const tokenMap  = { short: 512, medium: 1024, long: 3000 };
    const userMsg   = `Kullanıcının ham isteği:\n"${v.userInput}"\n\nKullanıcıya sorulan sorular ve yanıtları:\n${qaPairs}\n\nBu bilgilerin tamamını kullanarak profesyonel bir prompt oluştur.`;

    const text = await callGemini(v.apiKey, sysPrompt, userMsg, tokenMap[selectedMode] || 1024);
    resultText = text;
    renderResult(text);

  } catch (err) {
    showError(`Hata: ${err.message}`);
  } finally {
    finalBtn.disabled = false;
    finalSpinner.style.display = 'none';
    finalText.style.display = 'inline';
  }
}

// ── Generate (direct) ──────────────────────────────
async function generatePrompt() {
  const v = getValidInput();
  if (!v) return;
  hideError();
  hideResult();

  const btn = document.getElementById('submitBtn');
  btn.disabled = true;
  btn.classList.add('loading');

  try {
    const sysPrompt = buildSystemPrompt(selectedCat, selectedMode);
    const tokenMap  = { short: 512, medium: 1024, long: 3000 };
    const text = await callGemini(v.apiKey, sysPrompt,
      `Kullanıcının ham isteği:\n"${v.userInput}"\n\nBu isteği profesyonel bir prompta dönüştür.`,
      tokenMap[selectedMode] || 1024);
    resultText = text;
    renderResult(text);
  } catch (err) {
    showError(`Hata: ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.classList.remove('loading');
  }
}

// ── Render Result ──────────────────────────────────
function renderResult(raw) {
  document.getElementById('resultContent').textContent = raw;
  showResult();
}

// ── Copy ───────────────────────────────────────────
function copyResult() {
  if (!resultText) return;
  navigator.clipboard.writeText(resultText).then(() => {
    const btn = document.getElementById('copyBtn');
    btn.classList.add('copied');
    btn.innerHTML = '<span>✓</span> Kopyalandı';
    setTimeout(() => { btn.classList.remove('copied'); btn.innerHTML = '<span>⎘</span> Kopyala'; }, 2000);
  });
}

// ── UI Helpers ─────────────────────────────────────
function showError(msg) { const el = document.getElementById('errorBox'); el.textContent = msg; el.classList.add('visible'); }
function hideError()    { document.getElementById('errorBox').classList.remove('visible'); }
function showResult()   { const s = document.getElementById('resultSection'); s.classList.add('visible'); s.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
function hideResult()   { document.getElementById('resultSection').classList.remove('visible'); }
function hideQuestions(){ document.getElementById('questionsSection').classList.remove('visible'); document.getElementById('questionsList').innerHTML = ''; }

// ── Keyboard Shortcut ──────────────────────────────
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') handleSubmit(); });
