import {
  SAMPLE,
  buildMessages,
  generateAI,
  generateBaselineAI,
  generateBaselineDemo,
  generateDemo,
  variantText,
  exportText
} from './core.js?v=20261211';
import {
  BENCHMARK_PRODUCTS,
  DEFAULT_KNOWLEDGE_BASE,
  retrieveKnowledge
} from './rag.js?v=20261211';
import {
  PROHIBITED_TERMS,
  evaluateVariant,
  compareExperiment,
  exportExperimentMarkdown,
  exportExperimentCSV
} from './eval.js?v=20261211';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const STORAGE_HISTORY = 'hstk-copy-history-v1';
const STORAGE_LAB = 'hstk-copy-lab-v1';
const STORAGE_KB = 'hstk-copy-kb-v1';
const STORAGE_PREF = 'hstk-copy-preferences';

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

let records = loadJSON(STORAGE_HISTORY, []);
if (!Array.isArray(records)) records = [];
records = records
  .filter(
    (r) =>
      r &&
      typeof r.id === 'string' &&
      r.brief &&
      typeof r.brief.product === 'string' &&
      Array.isArray(r.variants) &&
      r.variants.every(
        (v) => typeof v.title === 'string' && typeof v.content === 'string' && Array.isArray(v.tags)
      )
  )
  .slice(0, 60);

let labRuns = loadJSON(STORAGE_LAB, []);
if (!Array.isArray(labRuns)) labRuns = [];
labRuns = labRuns.slice(0, 40);

let customKB = loadJSON(STORAGE_KB, []);
if (!Array.isArray(customKB)) customKB = [];

let active = null;
let activeLabRun = labRuns[0] || null;
let platform = '小红书';
let kbFilter = '全部';
let key = '';
let config = { mode: 'demo', model: 'deepseek-flash' };
let busy = false;
let labBusy = false;
let controller = null;
let toastTimer;

const pref = loadJSON(STORAGE_PREF, {});
if (typeof pref?.model === 'string' && pref.model.trim()) config.model = pref.model.trim();

function getCorpus() {
  return [...customKB, ...DEFAULT_KNOWLEDGE_BASE];
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function toast(message) {
  $('#toast').textContent = message;
  $('#toast').classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 3000);
}

function persistHistory() {
  try {
    localStorage.setItem(STORAGE_HISTORY, JSON.stringify(records));
  } catch {
    toast('浏览器存储不可用或已满，当前记录暂未持久保存');
  }
  updateCounts();
}

function persistLab() {
  try {
    localStorage.setItem(STORAGE_LAB, JSON.stringify(labRuns.slice(0, 40)));
  } catch {
    toast('实验记录保存失败（存储空间不足）');
  }
}

function persistKB() {
  try {
    localStorage.setItem(STORAGE_KB, JSON.stringify(customKB));
  } catch {
    toast('自定义知识库保存失败');
  }
  updateCounts();
}

function updateCounts() {
  $('#history-count').textContent = records.length;
  let favTotal = 0;
  records.forEach((r) => r.variants.forEach((v) => { if (v.favorite) favTotal++; }));
  $('#fav-count').textContent = favTotal;
  $('#kb-count').textContent = getCorpus().length;
}

function saveActive() {
  if (!active) return;
  const index = records.findIndex((r) => r.id === active.id);
  if (index < 0) records.unshift(active);
  else records[index] = active;
  records = records.slice(0, 60);
  persistHistory();
}

function brief() {
  return { ...Object.fromEntries(new FormData($('#brief-form'))), platform };
}

function fillBrief(b) {
  for (const [name, value] of Object.entries(b)) {
    const input = $(`#brief-form [name="${name}"]`);
    if (input) input.value = value;
  }
  platform = b.platform || '小红书';
  $$('[data-platform]').forEach((btn) => {
    const selected = btn.dataset.platform === platform;
    btn.classList.toggle('selected', selected);
    btn.setAttribute('aria-pressed', String(selected));
  });
  refreshRagAndPrompt();
}

const VIEW_LABELS = {
  studio: '文案工作台',
  history: '创作记录',
  favorites: '我的收藏',
  lab: '对比实验台',
  knowledge: 'RAG 知识库',
  overview: '项目汇报总览'
};

function view(name) {
  if (!VIEW_LABELS[name]) name = 'studio';
  $$('.view').forEach((v) => (v.hidden = v.id !== `${name}-view`));
  $$('.sidebar [data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === name));
  $('#page-label').textContent = VIEW_LABELS[name];
  if (name === 'history') renderHistory();
  if (name === 'favorites') renderFavorites();
  if (name === 'lab') {
    refreshLabPresets();
    renderLabActive();
    renderLabTable();
  }
  if (name === 'knowledge') {
    renderKBList();
    runKBSearch();
  }
  history.replaceState(null, '', `#${name}`);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function status(message, error = false) {
  $('#status').replaceChildren();
  if (!message) return;
  const box = el('div', 'status-box' + (error ? ' error' : ''));
  if (busy && !error) box.append(el('span', 'spinner'));
  box.append(el('span', '', message));
  $('#status').append(box);
}

function labStatus(message, error = false) {
  $('#lab-status').replaceChildren();
  if (!message) return;
  const box = el('div', 'status-box' + (error ? ' error' : ''));
  box.style.marginTop = '12px';
  box.style.marginBottom = '0';
  if (labBusy && !error) box.append(el('span', 'spinner'));
  box.append(el('span', '', message));
  $('#lab-status').append(box);
}

function setBusy(value) {
  busy = value;
  $('#generate').disabled = value;
  $('#generate').innerHTML = value
    ? '<span>✦</span> 正在酝酿灵感… <span>···</span>'
    : '<span>✦</span> 生成我的文案 <span>↗</span>';
  $('#cancel').hidden = !value;
  $$('.refine-button,.refine-chip').forEach((b) => (b.disabled = value));
}

function fit(textarea) {
  textarea.style.height = 'auto';
  textarea.style.height =
    Math.max(textarea.scrollHeight, textarea.classList.contains('copy-title') ? 36 : 84) + 'px';
}

async function copy(text, okMsg = '文案已复制') {
  try {
    await navigator.clipboard.writeText(text);
    toast(okMsg);
  } catch {
    toast('复制未成功，请手动选择文字复制');
  }
}

function downloadFile(filename, text, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = el('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ==================== RAG PREVIEW & PROMPT INSPECTOR ==================== */
function getStudioRagChunks(b) {
  if (!$('#rag-toggle')?.checked) return [];
  return retrieveKnowledge(b, getCorpus(), { topK: 3 });
}

function refreshRagAndPrompt() {
  const b = brief();
  const ragOn = $('#rag-toggle')?.checked;
  const previewEl = $('#rag-preview');
  previewEl.replaceChildren();

  let chunks = [];
  if (ragOn) {
    chunks = retrieveKnowledge(b, getCorpus(), { topK: 3 });
    chunks.forEach((hit, idx) => {
      const row = el('div', 'rag-chip-row');
      row.append(
        el('span', 'rag-chip-title', `Top ${idx + 1} · [${hit.entry.platform}] ${hit.entry.title}`),
        el('span', 'rag-score-badge', `相似度 ${(hit.score * 100).toFixed(1)}%`)
      );
      previewEl.append(row);
    });
  } else {
    previewEl.append(el('div', 'rag-chip-row', '已关闭 RAG 检索增强（仅使用结构化商品参数与基础平台规则）'));
  }

  const promptPre = $('#prompt-preview');
  if (!b.product?.trim() || !b.features?.trim()) {
    promptPre.textContent = '请先填写商品名称与核心卖点（或点击上方快捷基准示例），即可实时查看发送给大模型的 System Prompt 与 JSON 载荷。';
    return;
  }
  try {
    const msgs = buildMessages(b, null, '', chunks);
    const payload = {
      model: config.model || 'deepseek-flash',
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: msgs[0].content },
        { role: 'user', content: JSON.parse(msgs[1].content) }
      ]
    };
    promptPre.textContent = JSON.stringify(payload, null, 2);
  } catch (err) {
    promptPre.textContent = err.message;
  }
}

/* ==================== EVAL STRIP BUILDER ==================== */
function buildEvalStrip(briefData, variant) {
  const report = evaluateVariant(briefData, variant);
  const wrap = el('div', 'eval-strip');
  const row = el('div', 'eval-metrics-row');

  const items = [
    ['卖点覆盖率', `${report.metrics.coverage}%`, report.metrics.coverage < 60],
    ['广告法合规', `${report.metrics.compliance} 分`, report.flaggedTerms.length > 0],
    ['平台适配度', `${report.metrics.platformFit} 分`, report.metrics.platformFit < 70],
    ['结构完整度', `${report.metrics.structure} 分`, report.metrics.structure < 70]
  ];
  items.forEach(([label, val, risk]) => {
    const box = el('div', 'eval-metric' + (risk ? ' risk' : ''));
    box.append(el('small', '', label), el('strong', '', val));
    row.append(box);
  });

  const detail = el('div', 'eval-detail-row');
  if (report.flaggedTerms.length) {
    detail.append(el('span', 'eval-flag', `⚠ 检测到广告法高风险词：${report.flaggedTerms.join('、')}`));
  } else {
    detail.append(el('span', 'eval-ok', '✓ 广告法违禁词扫描通过'));
  }
  if (report.missedFacts.length) {
    detail.append(
      el(
        'span',
        '',
        `已覆盖 ${report.matchedFacts.length}/${report.matchedFacts.length + report.missedFacts.length} 项卖点 · 待补充：${report.missedFacts.slice(0, 2).join('；')}`
      )
    );
  } else if (report.matchedFacts.length) {
    detail.append(el('span', 'eval-ok', `✓ 全部 ${report.matchedFacts.length} 项核心卖点均已覆盖`));
  }

  wrap.append(row, detail);
  return { strip: wrap, report };
}

/* ==================== STUDIO RESULTS ==================== */
function renderResults() {
  if (!active) return;
  $('#results').replaceChildren();
  $('#export').disabled = false;
  $('#send-to-lab').disabled = false;
  $('#result-count').textContent = `${active.variants.length} 个灵感版本`;
  const ragLabel = active.ragEnabled ? `RAG Top-${active.ragCount || 3}` : '未启用 RAG';
  const modeInfo =
    active.mode === 'live'
      ? `${active.model} · ${active.tokens || 0} tokens${active.latencyMs ? ` · ${(active.latencyMs / 1000).toFixed(1)}s` : ''}`
      : '本地模板演示，非 AI 生成';
  $('#output-meta').textContent = `${active.brief.platform} · ${active.brief.tone} · ${ragLabel} · ${modeInfo}`;
  active.variants.forEach((v, i) => $('#results').append(makeCard(v, i, active)));
}

function makeCard(v, i, record, favoriteView = false) {
  const card = el('article', 'result-card');
  const initialEval = buildEvalStrip(record.brief, v);

  const header = el('div', 'card-header');
  const heading = el('div');
  heading.append(el('span', 'version-number', `V${String(i + 1).padStart(2, '0')}`), el('span', 'angle', v.angle));

  const badges = el('div', 'header-badges');
  const scorePill = el(
    'span',
    'score-pill' + (initialEval.report.overall < 75 ? ' warn' : ''),
    `质检 ${initialEval.report.overall} · ${initialEval.report.grade}`
  );
  const modeLabel = el(
    'span',
    'mode-label' + (record.mode === 'live' ? ' live' : ''),
    record.mode === 'live' ? 'AI 生成' : '模板演示'
  );
  badges.append(scorePill, modeLabel);
  header.append(heading, badges);
  card.append(header);

  const body = el('div', 'card-body');
  const title = el('textarea', 'copy-title');
  title.value = v.title;
  title.rows = 1;
  title.maxLength = 500;
  title.setAttribute('aria-label', `版本 ${i + 1} 标题`);

  const content = el('textarea', 'copy-content');
  content.value = v.content;
  content.maxLength = 12000;
  content.setAttribute('aria-label', `版本 ${i + 1} 正文`);

  body.append(title);
  if (record.brief.type !== '商品标题') body.append(content);
  const tags = el('div', 'tag-list');
  v.tags.forEach((t) => tags.append(el('span', '', `#${t}`)));
  body.append(tags);
  card.append(body);

  let evalHost = el('div');
  evalHost.append(initialEval.strip);
  card.append(evalHost);

  const footer = el('div', 'card-footer');
  const count = el('span', 'word-count', `${v.title.length + v.content.length} 字 · 可直接编辑并实时重评`);
  const fav = el('button', 'icon-button' + (v.favorite ? ' saved' : ''), v.favorite ? '♥' : '♡');
  fav.type = 'button';
  fav.setAttribute('aria-label', v.favorite ? '取消收藏' : '收藏文案');
  fav.setAttribute('aria-pressed', String(!!v.favorite));
  fav.onclick = () => {
    v.favorite = !v.favorite;
    persistHistory();
    fav.textContent = v.favorite ? '♥' : '♡';
    fav.classList.toggle('saved', v.favorite);
    fav.setAttribute('aria-label', v.favorite ? '取消收藏' : '收藏文案');
    fav.setAttribute('aria-pressed', String(!!v.favorite));
    toast(v.favorite ? '已加入收藏' : '已取消收藏');
    if (favoriteView) renderFavorites();
  };

  const copyButton = el('button', 'button copy-button', '▢ 复制文案');
  copyButton.type = 'button';
  copyButton.onclick = () => copy(variantText(v));
  footer.append(count, fav, copyButton);
  card.append(footer);

  const onEdit = () => {
    v.title = title.value;
    v.content = content.value;
    count.textContent = `${v.title.length + v.content.length} 字 · 已保存并更新质检`;
    const nextEval = buildEvalStrip(record.brief, v);
    evalHost.replaceChildren(nextEval.strip);
    scorePill.textContent = `质检 ${nextEval.report.overall} · ${nextEval.report.grade}`;
    scorePill.classList.toggle('warn', nextEval.report.overall < 75);
    persistHistory();
    fit(title);
    fit(content);
  };
  title.oninput = onEdit;
  content.oninput = onEdit;

  if (!favoriteView) {
    const refine = el('div', 'refine-area');
    const chips = el('div', 'refine-chips');
    ['缩短一点', '补齐全部卖点', '语气更自然', '增强开头吸引力'].forEach((text) => {
      const b = el('button', 'refine-chip', text);
      b.type = 'button';
      b.disabled = busy;
      b.onclick = () => rewrite(i, text);
      chips.append(b);
    });
    const row = el('div', 'refine-input');
    const input = el('input');
    input.placeholder = '想怎么改？例如：突出 316 不锈钢内胆，增加通勤场景感';
    input.maxLength = 500;
    input.setAttribute('aria-label', `版本 ${i + 1} 修改要求`);
    const submit = el('button', 'button refine-button', '✧ AI 改写');
    submit.type = 'button';
    submit.disabled = busy;
    submit.onclick = () => {
      if (!input.value.trim()) {
        toast('请输入修改要求');
        input.focus();
        return;
      }
      rewrite(i, input.value.trim());
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submit.click();
      }
    });
    row.append(input, submit);
    refine.append(chips, row);
    card.append(refine);
  }

  requestAnimationFrame(() => {
    fit(title);
    fit(content);
  });
  return card;
}

async function generate(event) {
  event?.preventDefault();
  if (busy || !$('#brief-form').reportValidity()) return;
  if (config.mode === 'live' && !key) {
    openSettings();
    return;
  }

  const b = brief();
  const ragEnabled = $('#rag-toggle').checked;
  const ragChunks = ragEnabled ? retrieveKnowledge(b, getCorpus(), { topK: 3 }) : [];

  setBusy(true);
  status(
    config.mode === 'live'
      ? `DeepSeek 正在结合${ragEnabled ? ' RAG 召回范例与' : ''}真实商品卖点创作，请稍候…`
      : '正在构建演示文案（本地模板，不调用大模型）…'
  );
  controller = new AbortController();
  const timer = setTimeout(() => controller?.abort('timeout'), 120000);

  try {
    const result =
      config.mode === 'live'
        ? await generateAI({ brief: b, key, model: config.model, signal: controller.signal, ragChunks })
        : { variants: generateDemo(b, ragChunks), tokens: 0, model: '本地模板', latencyMs: 18 };
    active = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      brief: b,
      mode: config.mode,
      ragEnabled,
      ragCount: ragChunks.length,
      ...result
    };
    saveActive();
    renderResults();
    status('');
    toast(config.mode === 'live' ? 'AI 文案已生成并完成自动质检' : '演示文案已生成；连接 DeepSeek 可体验真实 AI');
    if (window.innerWidth < 961) $('#results').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    status(
      controller?.signal.aborted
        ? controller.signal.reason === 'timeout'
          ? '请求超时，请稍后重试或缩短篇幅'
          : '已停止本次生成'
        : error instanceof TypeError
          ? '网络请求失败，请检查网络或服务是否允许浏览器访问；可先使用演示模式'
          : error.message,
      true
    );
  } finally {
    clearTimeout(timer);
    controller = null;
    setBusy(false);
  }
}

async function rewrite(index, instruction) {
  if (busy || !active) return;
  if (config.mode !== 'live' || !key) {
    toast('AI 改写需要连接 DeepSeek，也可直接在文案框内编辑');
    openSettings();
    return;
  }
  const record = active;
  const old = record.variants[index];
  if (record.mode !== 'live') {
    toast('请先使用 DeepSeek 重新生成整组文案，再进行 AI 改写');
    return;
  }
  const ragChunks = record.ragEnabled ? retrieveKnowledge(record.brief, getCorpus(), { topK: 2 }) : [];
  setBusy(true);
  status(`正在按“${instruction}”改写版本 ${index + 1}…`);
  controller = new AbortController();
  const timer = setTimeout(() => controller?.abort('timeout'), 120000);

  try {
    const result = await generateAI({
      brief: record.brief,
      key,
      model: config.model,
      signal: controller.signal,
      previous: old,
      instruction,
      ragChunks
    });
    const next = result.variants[0];
    next.favorite = old.favorite;
    record.variants[index] = next;
    record.tokens = (record.tokens || 0) + result.tokens;
    record.model = result.model;
    record.mode = 'live';
    saveActive();
    renderResults();
    status('');
    toast('改写完成，已实时刷新质检评分');
  } catch (error) {
    status(
      controller?.signal.aborted
        ? '改写已停止，请重试'
        : error instanceof TypeError
          ? '网络请求失败，请检查网络后重试'
          : error.message,
      true
    );
  } finally {
    clearTimeout(timer);
    controller = null;
    setBusy(false);
  }
}

/* ==================== EXPERIMENT LAB ==================== */
function getSelectedLabBrief() {
  const val = $('#lab-preset').value;
  let base;
  if (val === '__studio__') {
    base = brief();
    if (!base.product?.trim() || !base.features?.trim()) base = { ...SAMPLE };
  } else {
    base = { ...(BENCHMARK_PRODUCTS.find((p) => p.id === val) || BENCHMARK_PRODUCTS[0]) };
  }
  base.platform = $('#lab-platform').value || base.platform || '小红书';
  base.versions = '1';
  return base;
}

function refreshLabPresets() {
  const sel = $('#lab-preset');
  const prev = sel.value;
  sel.replaceChildren();
  BENCHMARK_PRODUCTS.forEach((p) => {
    const opt = el('option', '', `${p.label}（${p.product}）`);
    opt.value = p.id;
    sel.append(opt);
  });
  const currentBrief = brief();
  if (currentBrief.product?.trim() && currentBrief.features?.trim()) {
    const opt = el('option', '', `当前工作台商品：${currentBrief.product}`);
    opt.value = '__studio__';
    sel.append(opt);
  }
  if (prev && [...sel.options].some((o) => o.value === prev)) sel.value = prev;
  updateLabBriefPreview();
}

function updateLabBriefPreview() {
  const b = getSelectedLabBrief();
  $('#lab-platform').value = b.platform;
  const featList = b.features.split(/[\n；;]+/).filter(Boolean).join(' ｜ ');
  $('#lab-brief-strip').innerHTML = `<strong>固定商品事实：</strong>${b.product}（${b.category} · 参考价 ¥${b.price || '未填'}）<br><strong>核查卖点：</strong>${featList}`;
  const hint = $('#lab-mode-hint');
  if (hint) hint.textContent = config.mode === 'live' ? `DeepSeek 真实推理（${config.model}）` : '本地模板演示对照';
}

async function runSingleExperiment(testBrief) {
  const b = { ...testBrief, versions: '1' };
  const ragChunks = retrieveKnowledge(b, getCorpus(), { topK: 3 });

  let baselineRes;
  let oursRes;
  if (config.mode === 'live' && key) {
    baselineRes = await generateBaselineAI({ brief: b, key, model: config.model });
    const ai = await generateAI({ brief: b, key, model: config.model, ragChunks });
    oursRes = {
      variant: ai.variants[0],
      tokens: ai.tokens,
      model: ai.model,
      latencyMs: ai.latencyMs
    };
  } else {
    baselineRes = {
      variant: generateBaselineDemo(b),
      tokens: 0,
      model: '本地对照组模板',
      latencyMs: 12
    };
    oursRes = {
      variant: generateDemo(b, ragChunks)[0],
      tokens: 0,
      model: '本地结构化+RAG模板',
      latencyMs: 18
    };
  }

  const comparison = compareExperiment(b, baselineRes.variant, oursRes.variant);
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    mode: config.mode === 'live' && key ? 'live' : 'demo',
    model: oursRes.model,
    brief: b,
    ragTitles: ragChunks.map((c) => `${c.entry.title} (${(c.score * 100).toFixed(0)}%)`),
    baseline: baselineRes,
    ours: oursRes,
    comparison,
    humanRating: { baseline: 0, ours: 0 }
  };
}

function buildGroupedBarChartSVG(comparison) {
  const dims = [
    { label: '卖点覆盖', b: comparison.baseline.metrics.coverage, o: comparison.ours.metrics.coverage },
    { label: '合规安全', b: comparison.baseline.metrics.compliance, o: comparison.ours.metrics.compliance },
    { label: '平台适配', b: comparison.baseline.metrics.platformFit, o: comparison.ours.metrics.platformFit },
    { label: '结构完整', b: comparison.baseline.metrics.structure, o: comparison.ours.metrics.structure },
    { label: '综合评分', b: comparison.baseline.overall, o: comparison.ours.overall }
  ];

  const width = 520;
  const height = 248;
  const padL = 36;
  const padB = 34;
  const padT = 44;
  const plotH = height - padT - padB;
  const groupW = (width - padL - 16) / dims.length;

  let gridLines = '';
  [0, 25, 50, 75, 100].forEach((val) => {
    const y = padT + plotH - (val / 100) * plotH;
    gridLines += `<line x1="${padL}" y1="${y}" x2="${width - 10}" y2="${y}" stroke="#ebefe3" stroke-width="1"/>`;
    gridLines += `<text x="${padL - 8}" y="${y + 3}" text-anchor="end" font-size="9" fill="#929e88">${val}</text>`;
  });

  let bars = '';
  dims.forEach((d, idx) => {
    const cx = padL + idx * groupW + groupW / 2;
    const bh = (d.b / 100) * plotH;
    const oh = (d.o / 100) * plotH;
    const by = padT + plotH - bh;
    const oy = padT + plotH - oh;
    bars += `
      <rect x="${cx - 24}" y="${by}" width="20" height="${bh}" rx="4" fill="#d8a87c"/>
      <text x="${cx - 14}" y="${by - 5}" text-anchor="middle" font-size="9" font-weight="600" fill="#a26839">${d.b}</text>
      <rect x="${cx + 4}" y="${oy}" width="20" height="${oh}" rx="4" fill="#173f35"/>
      <text x="${cx + 14}" y="${oy - 5}" text-anchor="middle" font-size="9" font-weight="650" fill="#173f35">${d.o}</text>
      <text x="${cx}" y="${height - 12}" text-anchor="middle" font-size="10.5" fill="#4f5f52">${d.label}</text>
    `;
  });

  return `
    <svg class="lab-chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Baseline 与 HSTK 指标对比柱状图">
      <g>
        <rect x="${padL}" y="4" width="10" height="10" rx="2" fill="#d8a87c"/>
        <text x="${padL + 15}" y="13" font-size="10" fill="#7c6d5a">对照组 Baseline（简单提示词）</text>
        <rect x="${padL + 185}" y="4" width="10" height="10" rx="2" fill="#173f35"/>
        <text x="${padL + 200}" y="13" font-size="10" fill="#173f35" font-weight="600">实验组 HSTK（结构化 + RAG）</text>
      </g>
      ${gridLines}
      ${bars}
    </svg>
  `;
}

function buildStarWidget(run, side) {
  const wrap = el('div', 'star-rating');
  wrap.append(el('span', '', '人工评估打分：'));
  const current = run.humanRating?.[side] || 0;
  for (let s = 1; s <= 5; s++) {
    const btn = el('button', 'star-btn' + (s <= current ? ' on' : ''), '★');
    btn.type = 'button';
    btn.setAttribute('aria-label', `打 ${s} 星`);
    btn.onclick = () => {
      if (!run.humanRating) run.humanRating = { baseline: 0, ours: 0 };
      run.humanRating[side] = s;
      persistLab();
      renderLabActive();
      renderLabTable();
      toast(`已记录人工评分：${s} 星`);
    };
    wrap.append(btn);
  }
  wrap.append(el('span', '', current ? `${current}.0 / 5.0` : '点击评星'));
  return wrap;
}

function renderLabActive() {
  const host = $('#lab-active-result');
  if (!activeLabRun) {
    $('#lab-export-md').disabled = !labRuns.length;
    $('#lab-export-csv').disabled = !labRuns.length;
    return;
  }
  $('#lab-export-md').disabled = false;
  $('#lab-export-csv').disabled = false;

  const run = activeLabRun;
  const cmp = run.comparison;
  host.replaceChildren();

  // Top summary grid: SVG Chart + KPI Delta cards
  const summaryGrid = el('div', 'lab-summary-grid');
  const chartPanel = el('section', 'panel lab-chart-panel');
  chartPanel.innerHTML = `
    <div class="panel-title">
      <span class="step">图</span>
      <h3>四维指标定量对比（${run.brief.product} · ${run.brief.platform}）</h3>
      <span class="muted">${run.mode === 'live' ? 'LIVE DEEPSEEK' : 'DEMO BENCHMARK'}</span>
    </div>
    ${buildGroupedBarChartSVG(cmp)}
  `;

  const kpiPanel = el('section', 'panel lab-kpi-panel');
  const kpiHead = el('div', 'panel-title');
  kpiHead.append(el('span', 'step', 'Δ'), el('h3', '', '相对 Baseline 的消融增益'));
  const kpiCards = el('div', 'kpi-cards');

  const kpiDefs = [
    ['综合评分', cmp.ours.overall, cmp.delta.overall],
    ['卖点覆盖率', `${cmp.ours.metrics.coverage}%`, cmp.delta.coverage],
    ['广告法合规分', cmp.ours.metrics.compliance, cmp.delta.compliance],
    ['平台适配度', cmp.ours.metrics.platformFit, cmp.delta.platformFit]
  ];
  kpiDefs.forEach(([name, val, delta]) => {
    const box = el('div', 'kpi-box');
    const valRow = el('div', 'kpi-val');
    valRow.append(
      document.createTextNode(String(val)),
      el('span', 'delta-chip' + (delta < 0 ? ' neg' : ''), `${delta >= 0 ? '+' : ''}${delta}`)
    );
    box.append(el('small', '', name), valRow);
    kpiCards.append(box);
  });

  const ragNote = el(
    'div',
    'output-meta',
    `本轮 RAG 召回参考：${(run.ragTitles || []).join(' ｜ ') || '无'}`
  );
  kpiPanel.append(kpiHead, kpiCards, ragNote);
  summaryGrid.append(chartPanel, kpiPanel);

  // Side-by-side comparison cards
  const compareGrid = el('div', 'lab-compare-grid');

  const makeCompareCard = (isOurs) => {
    const side = isOurs ? 'ours' : 'baseline';
    const data = isOurs ? run.ours : run.baseline;
    const ev = isOurs ? cmp.ours : cmp.baseline;
    const card = el('article', 'panel compare-card' + (isOurs ? ' ours' : ''));
    const head = el('div', 'compare-head');
    head.append(
      el(
        'span',
        'compare-badge' + (isOurs ? ' ours' : ''),
        isOurs ? '实验组 · HSTK（结构化 Prompt + RAG）' : '对照组 · Baseline（简单提示词）'
      ),
      el(
        'span',
        'score-pill' + (ev.overall < 75 ? ' warn' : ''),
        `综合分 ${ev.overall} · ${ev.grade}`
      )
    );

    const titleEl = el('div', 'compare-title', data.variant.title || '（无独立标题）');
    const bodyEl = el('div', 'compare-body', data.variant.content || '（仅标题输出）');
    const meta = el('div', 'compare-meta');
    meta.append(
      el('span', '', `字数：${ev.wordCount}`),
      el('span', '', `卖点覆盖：${ev.matchedFacts.length}/${ev.matchedFacts.length + ev.missedFacts.length}`),
      el(
        'span',
        ev.flaggedTerms.length ? 'eval-flag' : 'eval-ok',
        ev.flaggedTerms.length ? `违禁词：${ev.flaggedTerms.join('、')}` : '合规扫描：0 风险词'
      )
    );
    if (run.mode === 'live') {
      meta.append(el('span', '', `Token：${data.tokens || 0} · 耗时 ${((data.latencyMs || 0) / 1000).toFixed(1)}s`));
    }

    card.append(head, titleEl, bodyEl, meta, buildStarWidget(run, side));
    return card;
  };

  compareGrid.append(makeCompareCard(false), makeCompareCard(true));
  host.append(summaryGrid, compareGrid);
}

function renderLabTable() {
  const wrap = $('#lab-table-wrap');
  wrap.replaceChildren();
  $('#lab-export-md').disabled = !labRuns.length;
  $('#lab-export-csv').disabled = !labRuns.length;

  if (!labRuns.length) {
    wrap.append(el('p', 'empty-table-note', '暂无累计实验记录，运行一次对比实验后将自动汇总至此。'));
    return;
  }

  const table = el('table', 'data-table');
  table.innerHTML = `
    <thead>
      <tr>
        <th>编号</th><th>商品名称</th><th>品类 · 平台</th><th>模式</th>
        <th>Baseline</th><th>HSTK</th><th>提升 Δ</th>
        <th>卖点覆盖(B→O)</th><th>合规安全(B→O)</th><th>人工评分</th><th>操作</th>
      </tr>
    </thead>
    <tbody></tbody>
  `;
  const tbody = table.querySelector('tbody');

  labRuns.forEach((r, idx) => {
    const tr = el('tr');
    const b = r.comparison.baseline;
    const o = r.comparison.ours;
    const d = r.comparison.delta.overall;
    const human = `${r.humanRating?.baseline || '-'}★ / ${r.humanRating?.ours || '-'}★`;
    tr.innerHTML = `
      <td>EXP-${String(idx + 1).padStart(2, '0')}</td>
      <td><strong>${r.brief.product}</strong></td>
      <td>${r.brief.category} · ${r.brief.platform}</td>
      <td>${r.mode === 'live' ? 'DeepSeek AI' : '演示对照'}</td>
      <td>${b.overall}</td>
      <td><strong>${o.overall}</strong></td>
      <td><span class="delta-chip ${d < 0 ? 'neg' : ''}">${d >= 0 ? '+' : ''}${d}</span></td>
      <td>${b.metrics.coverage}% → ${o.metrics.coverage}%</td>
      <td>${b.metrics.compliance} → ${o.metrics.compliance}</td>
      <td>${human}</td>
      <td></td>
    `;
    const btn = el('button', 'text-button', '查看图表');
    btn.onclick = () => {
      activeLabRun = r;
      renderLabActive();
      window.scrollTo({ top: 140, behavior: 'smooth' });
    };
    tr.lastElementChild.append(btn);
    tbody.append(tr);
  });

  // Mean summary row
  const avg = (fn) => (labRuns.reduce((s, r) => s + fn(r), 0) / labRuns.length).toFixed(1);
  const avgB = avg((r) => r.comparison.baseline.overall);
  const avgO = avg((r) => r.comparison.ours.overall);
  const avgD = (Number(avgO) - Number(avgB)).toFixed(1);
  const avgRow = el('tr', 'avg-row');
  avgRow.innerHTML = `
    <td>均值</td>
    <td colspan="3">共 ${labRuns.length} 组消融样本统计</td>
    <td>${avgB}</td>
    <td>${avgO}</td>
    <td>${Number(avgD) >= 0 ? '+' : ''}${avgD}</td>
    <td>${avg((r) => r.comparison.baseline.metrics.coverage)}% → ${avg((r) => r.comparison.ours.metrics.coverage)}%</td>
    <td>${avg((r) => r.comparison.baseline.metrics.compliance)} → ${avg((r) => r.comparison.ours.metrics.compliance)}</td>
    <td colspan="2">可直接导出用于报告书</td>
  `;
  tbody.append(avgRow);
  wrap.append(table);
}

/* ==================== RAG KNOWLEDGE BASE VIEW ==================== */
function runKBSearch() {
  const q = $('#kb-query').value.trim();
  const host = $('#kb-search-results');
  host.replaceChildren();
  if (!q) {
    host.append(el('div', 'blank-list', '请输入测试商品或平台关键词以计算余弦相似度。'));
    return;
  }
  const hits = retrieveKnowledge(q, getCorpus(), { topK: 3 });
  hits.forEach((hit, idx) => {
    const pct = Math.min(100, Math.round(hit.score * 100));
    const card = el('article', 'kb-hit-card');
    const head = el('div', 'kb-hit-head');
    head.append(
      el('span', 'kb-rank', `TOP ${idx + 1}`),
      el('span', 'rag-score-badge', `综合分 ${pct}%（Cosine ${hit.cosine.toFixed(3)}）`)
    );
    const bar = el('div', 'sim-bar-track');
    const fill = el('div', 'sim-bar-fill');
    fill.style.width = `${Math.max(8, pct)}%`;
    bar.append(fill);

    const terms = el('div', 'kb-terms');
    terms.append(el('span', '', hit.entry.platform), el('span', '', hit.entry.category));
    hit.matchedTerms.forEach((t) => terms.append(el('span', '', `命中:${t}`)));

    card.append(head, bar, el('h4', '', hit.entry.title), el('p', '', hit.entry.guideline), terms);
    host.append(card);
  });
}

function renderKBList() {
  const corpus = getCorpus();
  $('#kb-total-label').textContent = corpus.length;
  const filterHost = $('#kb-filter-chips');
  filterHost.replaceChildren();
  ['全部', '小红书', '淘宝', '抖音', '微信朋友圈', '全平台'].forEach((plat) => {
    const btn = el('button', 'sample-pill' + (kbFilter === plat ? ' active' : ''), plat);
    btn.type = 'button';
    btn.onclick = () => {
      kbFilter = plat;
      renderKBList();
    };
    filterHost.append(btn);
  });

  const list = $('#kb-list');
  list.replaceChildren();
  const shown = kbFilter === '全部' ? corpus : corpus.filter((c) => c.platform === kbFilter);
  shown.forEach((entry) => {
    const isCustom = customKB.some((c) => c.id === entry.id);
    const card = el('article', 'panel kb-entry-card');
    const top = el('div', 'kb-entry-top');
    top.append(
      el('span', 'kb-pill', entry.platform),
      el('span', 'kb-pill', entry.category),
      el('span', 'kb-pill', entry.type)
    );
    if (isCustom) {
      top.append(el('span', 'kb-pill custom', '自定义入库'));
      const del = el('button', 'text-button', '删除');
      del.style.marginLeft = 'auto';
      del.onclick = () => {
        customKB = customKB.filter((c) => c.id !== entry.id);
        persistKB();
        renderKBList();
        runKBSearch();
        refreshRagAndPrompt();
        toast('已移除自定义范例');
      };
      top.append(del);
    }
    card.append(
      top,
      el('h4', '', entry.title),
      el('p', 'kb-guide', entry.guideline),
      el('div', 'kb-exemplar-box', `范例：${entry.exemplar}`)
    );
    list.append(card);
  });

  const bank = $('#prohibited-tags');
  if (!bank.children.length) {
    PROHIBITED_TERMS.forEach((term) => bank.append(el('span', '', term)));
  }
}

/* ==================== HISTORY & FAVORITES ==================== */
const emptyMarkup = $('#results').innerHTML;

function resetResults() {
  $('#results').innerHTML = emptyMarkup;
  $('#try-sample').onclick = () => applySample(BENCHMARK_PRODUCTS[0]);
  $('#export').disabled = true;
  $('#send-to-lab').disabled = true;
  $('#result-count').textContent = '等待创作';
  $('#output-meta').textContent = '每一版表达，均附带实时卖点覆盖与广告法合规自动核查。';
  status('');
}

function renderHistory() {
  const query = $('#history-search').value.trim().toLowerCase();
  const filtered = records.filter((r) =>
    JSON.stringify({ brief: r.brief, variants: r.variants }).toLowerCase().includes(query)
  );
  $('#history-summary').textContent = `${filtered.length} 条创作记录`;
  const container = $('#history-list');
  container.replaceChildren();
  if (!filtered.length) {
    container.append(
      el('div', 'blank-list', query ? '没有找到相关记录，试试其他关键词。' : '还没有创作记录。去工作台开启第一份灵感吧。')
    );
    return;
  }
  filtered.forEach((r) => {
    const bestScore = Math.max(...r.variants.map((v) => evaluateVariant(r.brief, v).overall));
    const item = el('article', 'panel history-item');
    const top = el('div', 'history-top');
    top.append(
      el('span', '', `${r.mode === 'live' ? 'DeepSeek AI' : '模板演示'}${r.ragEnabled ? ' · RAG' : ''} · 最高质检 ${bestScore}`),
      el('span', '', new Date(r.createdAt).toLocaleString('zh-CN'))
    );
    item.append(
      top,
      el('h3', '', r.brief.product),
      el('p', '', `${r.brief.category} · ${r.brief.platform} · ${r.brief.type} · ${r.variants.length} 个版本`)
    );
    const actions = el('div', 'history-actions');
    const load = el('button', 'button', '继续编辑 ↗');
    load.onclick = () => {
      if (busy) {
        toast('请先等待生成完成或停止生成');
        return;
      }
      active = r;
      fillBrief(r.brief);
      view('studio');
      renderResults();
    };
    const remove = el('button', 'text-button', '删除');
    remove.onclick = () => {
      if (busy) {
        toast('请先等待生成完成');
        return;
      }
      if (!confirm('删除这条创作记录？其中的收藏也会一起删除。')) return;
      records = records.filter((x) => x.id !== r.id);
      if (active?.id === r.id) {
        active = null;
        resetResults();
      }
      persistHistory();
      renderHistory();
    };
    actions.append(load, remove);
    item.append(actions);
    container.append(item);
  });
}

function renderFavorites() {
  const container = $('#favorites-list');
  container.replaceChildren();
  let count = 0;
  records.forEach((r) =>
    r.variants.forEach((v, i) => {
      if (v.favorite) {
        count++;
        container.append(makeCard(v, i, r, true));
      }
    })
  );
  if (!count) {
    container.append(el('div', 'blank-list', '还没有收藏。在文案卡片上点击 ♡，留下高分且契合品牌的表达。'));
  }
}

/* ==================== SETTINGS & INIT ==================== */
function openSettings() {
  $('#api-key').value = key;
  $('#mode').value = config.mode;
  $('#model').value = config.model;
  $('#settings-error').textContent = '';
  $('#settings-dialog').showModal();
}

function refreshMode() {
  const live = config.mode === 'live';
  $('#mode-badge').replaceChildren(el('i'), document.createTextNode(live ? `DeepSeek · ${config.model}` : '演示模式'));
  $('#mode-badge').classList.toggle('live', live);
  $('.connection-dot').classList.toggle('live', live);
  $('.top-actions .settings-trigger').innerHTML = live ? '模型设置 <span>↗</span>' : '连接 DeepSeek <span>↗</span>';
  $('#form-note').textContent = live
    ? `已连接 DeepSeek 官方 API（${config.model}）· 密钥仅驻留当前页面内存`
    : '当前为演示模式 · 连接 DeepSeek 后开启真实大模型推理与实时 A/B 实验';
  updateLabBriefPreview();
  refreshRagAndPrompt();
}

function applySample(preset) {
  fillBrief(preset);
  $$('#studio-sample-pills .sample-pill').forEach((btn) =>
    btn.classList.toggle('active', btn.dataset.sampleId === preset.id)
  );
  toast(`已填入「${preset.product}」，点击“生成我的文案”即可体验`);
}

function initSamplePills() {
  const host = $('#studio-sample-pills');
  BENCHMARK_PRODUCTS.forEach((preset) => {
    const btn = el('button', 'sample-pill', `${preset.label}`);
    btn.type = 'button';
    btn.dataset.sampleId = preset.id;
    btn.onclick = () => applySample(preset);
    host.append(btn);
  });
}

// Event bindings
$$('[data-view]').forEach((b) => (b.onclick = () => view(b.dataset.view)));

$$('[data-platform]').forEach((b) => {
  b.setAttribute('aria-pressed', String(b.classList.contains('selected')));
  b.onclick = () => {
    platform = b.dataset.platform;
    $$('[data-platform]').forEach((x) => {
      x.classList.toggle('selected', x === b);
      x.setAttribute('aria-pressed', String(x === b));
    });
    refreshRagAndPrompt();
  };
});

$('#brief-form').addEventListener('input', refreshRagAndPrompt);
$('#brief-form').addEventListener('change', refreshRagAndPrompt);
$('#rag-toggle').addEventListener('change', refreshRagAndPrompt);
$('#copy-prompt').onclick = () => copy($('#prompt-preview').textContent, '已复制完整 Prompt JSON');

$$('.settings-trigger').forEach((b) => (b.onclick = openSettings));
$('#close-settings').onclick = () => $('#settings-dialog').close();
$('#settings-dialog').addEventListener('click', (e) => {
  if (e.target === $('#settings-dialog')) {
    const r = e.target.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
      e.target.close();
    }
  }
});

$('#settings-form').onsubmit = (e) => {
  e.preventDefault();
  if (busy || labBusy) {
    $('#settings-error').textContent = '请先等待当前推理完成，再修改模型设置。';
    return;
  }
  const mode = $('#mode').value;
  const nextKey = $('#api-key').value.trim();
  if (mode === 'live' && !nextKey) {
    $('#settings-error').textContent = '真实 AI 模式需要填写 DeepSeek API Token。';
    return;
  }
  key = nextKey;
  config = { mode, model: $('#model').value.trim() || 'deepseek-flash' };
  try {
    localStorage.setItem(STORAGE_PREF, JSON.stringify({ model: config.model }));
  } catch {}
  refreshMode();
  $('#settings-dialog').close();
  $('#api-key').value = '';
  toast(mode === 'live' ? `已启用 DeepSeek (${config.model})` : '已切换到演示模式');
};

$('#forget-key').onclick = () => {
  if (busy || labBusy) {
    toast('请先等待当前请求完成');
    return;
  }
  key = '';
  $('#api-key').value = '';
  config.mode = 'demo';
  $('#mode').value = 'demo';
  refreshMode();
  toast('已清除当前会话内存密钥');
};

$('#try-sample').onclick = () => applySample(BENCHMARK_PRODUCTS[0]);
$('#brief-form').onsubmit = generate;
$('#cancel').onclick = () => controller?.abort();
$('#history-search').oninput = renderHistory;

$('#send-to-lab').onclick = () => {
  if (!active) return;
  fillBrief(active.brief);
  view('lab');
  refreshLabPresets();
  $('#lab-preset').value = '__studio__';
  $('#lab-platform').value = active.brief.platform;
  updateLabBriefPreview();
  toast('已将当前商品同步至对比实验台');
};

$('#export').onclick = () => {
  if (!active) return;
  downloadFile(
    `${active.brief.product.replace(/[\\/:*?"<>|]/g, '_')}-营销文案.txt`,
    exportText(active)
  );
};

$('#clear-history').onclick = () => {
  if (busy) {
    toast('请先停止生成');
    return;
  }
  if (!records.length) {
    toast('暂无记录');
    return;
  }
  if (!confirm('清空所有创作记录与收藏？此操作无法撤销。')) return;
  records = [];
  active = null;
  persistHistory();
  resetResults();
  renderHistory();
  toast('已清空记录');
};

// Lab events
$('#lab-preset').onchange = () => {
  const val = $('#lab-preset').value;
  const preset = BENCHMARK_PRODUCTS.find((p) => p.id === val);
  if (preset) $('#lab-platform').value = preset.platform;
  updateLabBriefPreview();
};
$('#lab-platform').onchange = updateLabBriefPreview;

$('#lab-run-one').onclick = async () => {
  if (labBusy) return;
  labBusy = true;
  $('#lab-run-one').disabled = true;
  $('#lab-run-batch').disabled = true;
  const testBrief = getSelectedLabBrief();
  labStatus(
    config.mode === 'live' && key
      ? `正在通过 DeepSeek 顺序执行「Baseline 简单提示词」与「HSTK 结构化+RAG」双路推理（${testBrief.product}）…`
      : `正在运行演示消融对比（${testBrief.product}）…`
  );
  try {
    const run = await runSingleExperiment(testBrief);
    labRuns.unshift(run);
    activeLabRun = run;
    persistLab();
    renderLabActive();
    renderLabTable();
    labStatus('');
    toast(`对比完成：HSTK 相对 Baseline 综合提升 ${run.comparison.delta.overall >= 0 ? '+' : ''}${run.comparison.delta.overall} 分`);
  } catch (err) {
    labStatus(err.message || '实验运行失败，请重试', true);
  } finally {
    labBusy = false;
    $('#lab-run-one').disabled = false;
    $('#lab-run-batch').disabled = false;
  }
};

$('#lab-run-batch').onclick = async () => {
  if (labBusy) return;
  labBusy = true;
  $('#lab-run-one').disabled = true;
  $('#lab-run-batch').disabled = true;
  try {
    for (let i = 0; i < BENCHMARK_PRODUCTS.length; i++) {
      const item = BENCHMARK_PRODUCTS[i];
      labStatus(
        `批量基准实验进度 ${i + 1}/${BENCHMARK_PRODUCTS.length}：正在对比「${item.product}」（${item.category} · ${item.platform}）…`
      );
      const run = await runSingleExperiment(item);
      labRuns.unshift(run);
      activeLabRun = run;
    }
    persistLab();
    renderLabActive();
    renderLabTable();
    labStatus('');
    toast(`4 品类基准消融实验全部完成，共累计 ${labRuns.length} 组记录`);
  } catch (err) {
    labStatus(err.message || '批量实验中断，请检查网络或切换演示模式', true);
  } finally {
    labBusy = false;
    $('#lab-run-one').disabled = false;
    $('#lab-run-batch').disabled = false;
  }
};

$('#lab-clear').onclick = () => {
  if (!labRuns.length) return;
  if (!confirm('清空全部消融对比实验记录？')) return;
  labRuns = [];
  activeLabRun = null;
  persistLab();
  $('#lab-active-result').innerHTML =
    '<div class="blank-list">实验记录已清空。点击上方按钮重新运行 A/B 对比实验。</div>';
  renderLabTable();
  toast('已清空实验记录');
};

$('#lab-export-md').onclick = () => {
  if (!labRuns.length) return;
  downloadFile('HSTK-消融对比实验数据.md', exportExperimentMarkdown(labRuns), 'text/markdown;charset=utf-8');
  toast('已导出 Markdown 实验表格');
};

$('#lab-export-csv').onclick = () => {
  if (!labRuns.length) return;
  downloadFile('HSTK-消融对比实验数据.csv', exportExperimentCSV(labRuns), 'text/csv;charset=utf-8');
  toast('已导出 CSV 实验数据');
};

// Knowledge Base events
$('#kb-run-search').onclick = runKBSearch;
$('#kb-query').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    runKBSearch();
  }
});

$('#kb-add-form').onsubmit = (e) => {
  e.preventDefault();
  const entry = {
    id: `custom-${crypto.randomUUID().slice(0, 8)}`,
    title: $('#kb-title').value.trim(),
    platform: $('#kb-platform').value,
    category: $('#kb-category').value,
    type: $('#kb-type').value,
    guideline: $('#kb-guideline').value.trim(),
    exemplar: $('#kb-exemplar').value.trim(),
    tags: [$('#kb-platform').value, $('#kb-category').value, '自定义']
  };
  customKB.unshift(entry);
  persistKB();
  e.target.reset();
  renderKBList();
  runKBSearch();
  refreshRagAndPrompt();
  toast('已入库并更新向量索引');
};

$('#kb-reset').onclick = () => {
  if (!customKB.length) {
    toast('当前已是默认知识库');
    return;
  }
  if (!confirm('移除所有自定义知识条目，恢复内置 10 条知识库？')) return;
  customKB = [];
  persistKB();
  renderKBList();
  runKBSearch();
  refreshRagAndPrompt();
  toast('已恢复默认知识库');
};

// Boot
initSamplePills();
updateCounts();
refreshLabPresets();
refreshMode();
fillBrief(BENCHMARK_PRODUCTS[0]);

const initial = location.hash.slice(1);
if (VIEW_LABELS[initial]) view(initial);
