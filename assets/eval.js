export const PROHIBITED_TERMS = [
  '第一',
  '最好',
  '最强',
  '顶级',
  '绝无仅有',
  '绝对',
  '100%',
  '百分之百',
  '国家级',
  '世界级',
  '全网最低',
  '史无前例',
  '万能',
  '永久',
  '根治',
  '特效',
  '唯一',
  '完美无缺',
  '零缺陷',
  '销量第一',
  '保治'
];

const TARGET_LENGTHS = { short: 100, medium: 200, long: 400 };

export function extractFactUnits(features = '') {
  const lines = String(features)
    .split(/[\n；;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return lines.map((line) => {
    // Extract key tokens from each selling point line (numbers+units, concrete Chinese nouns/phrases)
    const anchors = [];
    const numMatches = line.match(/\d+(?:\.\d+)?\s*(?:ml|l|g|kg|db|mah|w|cm|mm|小时|天|袋|档|度|元|年|倍)?/gi) || [];
    numMatches.forEach((m) => anchors.push(m.replace(/\s+/g, '').toLowerCase()));

    const cleaned = line
      .replace(/[，,。！？!?\s、：:（）()“”"']/g, ' ')
      .split(/\s+/)
      .filter((seg) => seg.length >= 2);
    cleaned.forEach((seg) => {
      if (seg.length <= 6) anchors.push(seg.toLowerCase());
      else {
        anchors.push(seg.slice(0, 4).toLowerCase());
        anchors.push(seg.slice(-4).toLowerCase());
      }
    });

    return {
      raw: line,
      anchors: [...new Set(anchors)].filter((a) => a.length >= 2)
    };
  });
}

export function evaluateVariant(brief, variant) {
  const title = variant?.title || '';
  const content = variant?.content || '';
  const tags = Array.isArray(variant?.tags) ? variant.tags : [];
  const fullText = `${title}\n${content}\n${tags.join(' ')}`;
  const normalized = fullText.toLowerCase().replace(/\s+/g, '');

  // 1. Fact / Selling-point Coverage
  const facts = extractFactUnits(brief?.features || '');
  const matchedFacts = [];
  const missedFacts = [];
  for (const fact of facts) {
    const hit = fact.anchors.some((anchor) => normalized.includes(anchor)) ||
      (fact.raw.length >= 2 && normalized.includes(fact.raw.slice(0, 3).toLowerCase()));
    if (hit) matchedFacts.push(fact.raw);
    else missedFacts.push(fact.raw);
  }
  const coverage = facts.length
    ? Math.round((matchedFacts.length / facts.length) * 100)
    : 100;

  // 2. Advertising Law Compliance Guard
  const flaggedTerms = PROHIBITED_TERMS.filter((term) => fullText.includes(term));
  const compliance = Math.max(0, 100 - flaggedTerms.length * 25);

  // 3. Platform Adaptation Score
  let platformFit = 58;
  const paragraphs = content.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const platform = brief?.platform || '小红书';

  if (brief?.type === '商品标题') {
    const len = title.trim().length;
    if (len >= 12 && len <= 45) platformFit += 26;
    else if (len > 0) platformFit += 12;
    if (brief?.product && title.includes(brief.product.slice(0, 3))) platformFit += 12;
    if (content.trim() === '') platformFit += 4;
  } else {
    if (platform === '小红书') {
      if (paragraphs.length >= 3) platformFit += 18;
      else if (paragraphs.length >= 2) platformFit += 10;
      if (tags.length >= 2) platformFit += 12;
      if (/[？?]/.test(content)) platformFit += 12;
    } else if (platform === '淘宝') {
      if (/[¥￥]|\d/.test(fullText)) platformFit += 16;
      if (paragraphs.length >= 2 || /[·✓1-9\.]/.test(content)) platformFit += 14;
      if (title.length >= 10) platformFit += 12;
    } else if (platform === '抖音') {
      const sentences = content.split(/[。！？!?\n]+/).filter((s) => s.trim());
      const avgLen = sentences.length ? content.length / sentences.length : content.length;
      if (avgLen <= 28) platformFit += 18;
      else if (avgLen <= 42) platformFit += 10;
      if (/[？?！!]/.test(content.slice(0, 45))) platformFit += 14;
      if (tags.length >= 2) platformFit += 10;
    } else {
      // 微信朋友圈
      if (content.length >= 50 && content.length <= 220) platformFit += 22;
      else if (content.length > 0) platformFit += 10;
      if ((content.match(/!/g) || []).length + (content.match(/！/g) || []).length <= 2) platformFit += 12;
      if (paragraphs.length >= 2) platformFit += 8;
    }
  }
  platformFit = Math.min(100, platformFit);

  // 4. Structure & Length Fit
  let structure = 55;
  const targetLen = TARGET_LENGTHS[brief?.length] || 200;
  const actualLen = brief?.type === '商品标题' ? title.length : content.length;

  if (title.trim().length >= 4) structure += 15;
  if (brief?.type === '商品标题') {
    if (actualLen >= 12 && actualLen <= 48) structure += 22;
    if (tags.length >= 1) structure += 8;
  } else {
    const ratio = actualLen / targetLen;
    if (ratio >= 0.6 && ratio <= 1.5) structure += 20;
    else if (ratio >= 0.35 && ratio <= 2.0) structure += 10;
    if (tags.length >= 2) structure += 10;
    else if (tags.length === 1) structure += 5;
  }
  structure = Math.min(100, structure);

  const overall = Math.round(
    coverage * 0.35 + compliance * 0.25 + platformFit * 0.22 + structure * 0.18
  );

  const grade = overall >= 88 ? '优秀' : overall >= 75 ? '良好' : overall >= 60 ? '合格' : '待优化';

  return {
    overall,
    grade,
    metrics: { coverage, compliance, platformFit, structure },
    matchedFacts,
    missedFacts,
    flaggedTerms,
    wordCount: title.length + content.length,
    paragraphCount: paragraphs.length
  };
}

export function compareExperiment(brief, baselineVariant, oursVariant) {
  const baseline = evaluateVariant(brief, baselineVariant);
  const ours = evaluateVariant(brief, oursVariant);
  return {
    baseline,
    ours,
    delta: {
      overall: ours.overall - baseline.overall,
      coverage: ours.metrics.coverage - baseline.metrics.coverage,
      compliance: ours.metrics.compliance - baseline.metrics.compliance,
      platformFit: ours.metrics.platformFit - baseline.metrics.platformFit,
      structure: ours.metrics.structure - baseline.metrics.structure
    }
  };
}

export function exportExperimentMarkdown(runs) {
  const header = [
    '# HSTK 电商营销文案生成系统 · 消融对比实验记录',
    '',
    `导出时间：${new Date().toLocaleString('zh-CN')}`,
    '',
    '| 实验编号 | 商品名称 | 品类 | 平台 | 模式 | Baseline综合分 | HSTK综合分 | 提升(Δ) | 卖点覆盖(B→O) | 合规安全(B→O) | 平台适配(B→O) | 人工评分(B/O) |',
    '| :--- | :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |'
  ];

  const rows = runs.map((r, idx) => {
    const b = r.comparison.baseline;
    const o = r.comparison.ours;
    const d = r.comparison.delta.overall;
    const deltaStr = d >= 0 ? `+${d}` : `${d}`;
    const human = `${r.humanRating?.baseline || '-'}★ / ${r.humanRating?.ours || '-'}★`;
    return `| EXP-${String(idx + 1).padStart(2, '0')} | ${r.brief.product} | ${r.brief.category} | ${r.brief.platform} | ${r.mode === 'live' ? `DeepSeek (${r.model})` : '演示对照'} | ${b.overall} | ${o.overall} | ${deltaStr} | ${b.metrics.coverage}%→${o.metrics.coverage}% | ${b.metrics.compliance}→${o.metrics.compliance} | ${b.metrics.platformFit}→${o.metrics.platformFit} | ${human} |`;
  });

  if (runs.length) {
    const avg = (fn) => (runs.reduce((s, r) => s + fn(r), 0) / runs.length).toFixed(1);
    const avgB = avg((r) => r.comparison.baseline.overall);
    const avgO = avg((r) => r.comparison.ours.overall);
    const avgD = (Number(avgO) - Number(avgB)).toFixed(1);
    rows.push(`| **均值** | 共 ${runs.length} 组样本 | - | - | - | **${avgB}** | **${avgO}** | **${Number(avgD) >= 0 ? '+' : ''}${avgD}** | ${avg((r) => r.comparison.baseline.metrics.coverage)}%→${avg((r) => r.comparison.ours.metrics.coverage)}% | ${avg((r) => r.comparison.baseline.metrics.compliance)}→${avg((r) => r.comparison.ours.metrics.compliance)} | ${avg((r) => r.comparison.baseline.metrics.platformFit)}→${avg((r) => r.comparison.ours.metrics.platformFit)} | - |`);
  }

  return [...header, ...rows, ''].join('\n');
}

export function exportExperimentCSV(runs) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const cols = [
    '实验编号', '时间', '商品名称', '品类', '平台', '模式', '模型',
    'Baseline综合分', 'HSTK综合分', '综合提升',
    'Baseline卖点覆盖', 'HSTK卖点覆盖',
    'Baseline合规安全', 'HSTK合规安全',
    'Baseline平台适配', 'HSTK平台适配',
    'Baseline结构完整', 'HSTK结构完整',
    'Baseline人工评分', 'HSTK人工评分'
  ];
  const lines = [cols.map(esc).join(',')];
  runs.forEach((r, idx) => {
    const b = r.comparison.baseline;
    const o = r.comparison.ours;
    lines.push([
      `EXP-${String(idx + 1).padStart(2, '0')}`,
      new Date(r.createdAt).toLocaleString('zh-CN'),
      r.brief.product,
      r.brief.category,
      r.brief.platform,
      r.mode === 'live' ? 'DeepSeek AI' : '演示对照',
      r.model || '本地模板',
      b.overall,
      o.overall,
      r.comparison.delta.overall,
      b.metrics.coverage,
      o.metrics.coverage,
      b.metrics.compliance,
      o.metrics.compliance,
      b.metrics.platformFit,
      o.metrics.platformFit,
      b.metrics.structure,
      o.metrics.structure,
      r.humanRating?.baseline || '',
      r.humanRating?.ours || ''
    ].map(esc).join(','));
  });
  return '\uFEFF' + lines.join('\n');
}
