import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAMPLE,
  validateBrief,
  buildMessages,
  buildBaselineMessages,
  parseVariants,
  generateAI,
  generateBaselineAI,
  generateBaselineDemo,
  generateDemo,
  exportText,
  API_URL
} from '../assets/core.js';
import {
  BENCHMARK_PRODUCTS,
  DEFAULT_KNOWLEDGE_BASE,
  tokenize,
  retrieveKnowledge
} from '../assets/rag.js';
import {
  evaluateVariant,
  compareExperiment,
  exportExperimentMarkdown,
  exportExperimentCSV
} from '../assets/eval.js';

test('required product and selling points are validated', () => {
  assert.throws(() => validateBrief({ ...SAMPLE, product: '' }));
  assert.throws(() => validateBrief({ ...SAMPLE, features: ' ' }));
  assert.throws(() => validateBrief({ ...SAMPLE, versions: '9' }));
});

test('prompt preserves user facts as structured data and forbids invented claims', () => {
  const m = buildMessages(SAMPLE);
  assert.match(m[0].content, /不能编造/);
  const data = JSON.parse(m[1].content);
  assert.equal(data.商品资料.price, '129');
  assert.equal(data.要求.版本数, 2);
  assert.equal(data.要求.正文参考字数, 200);
});

test('RAG context is injected cleanly into prompt payload without altering core schema', () => {
  const ragHits = retrieveKnowledge(SAMPLE, DEFAULT_KNOWLEDGE_BASE, { topK: 2 });
  const m = buildMessages(SAMPLE, null, '', ragHits);
  assert.match(m[0].content, /风格知识库/);
  const data = JSON.parse(m[1].content);
  assert.equal(data.RAG检索参考.length, 2);
  assert.ok(data.RAG检索参考[0].写作规范.length > 0);
});

test('baseline prompt is intentionally minimal for ablation study', () => {
  const m = buildBaselineMessages(SAMPLE);
  assert.equal(m.length, 1);
  assert.equal(m[0].role, 'user');
  assert.match(m[0].content, /轻行随身保温杯/);
});

test('rewrite supplies original and specific instruction and requests one variant', () => {
  const m = buildMessages(SAMPLE, { title: '旧标题', content: '旧正文' }, '缩短');
  const data = JSON.parse(m[1].content);
  assert.equal(data.修改要求, '缩短');
  assert.equal(data.要求.版本数, 1);
  assert.equal(data.原稿.content, '旧正文');
});

test('model JSON is validated; empty, malformed and wrong counts are rejected', () => {
  assert.throws(() => parseVariants('', 1));
  assert.throws(() => parseVariants('oops', 1));
  assert.throws(() => parseVariants('{"variants":[]}', 1));
  assert.throws(() => parseVariants('{"variants":[{"title":"A"}]}', 1));
  const valid = parseVariants(
    '```json\n{"variants":[{"title":"A","content":"B","tags":["#通勤",23]}]}\n```',
    1
  );
  assert.deepEqual(valid[0].tags, ['通勤']);
});

test('API request goes only to DeepSeek and parses real usage', async () => {
  let request;
  const r = await generateAI({
    brief: { ...SAMPLE, versions: 1 },
    key: 'test-only-token',
    model: 'deepseek-flash',
    fetcher: async (url, options) => {
      request = { url, ...options };
      return {
        ok: true,
        json: async () => ({
          choices: [
            {
              finish_reason: 'stop',
              message: { content: '{"variants":[{"title":"标题","content":"正文","tags":[]}]}' }
            }
          ],
          usage: { total_tokens: 123 },
          model: 'deepseek-flash'
        })
      };
    }
  });
  assert.equal(request.url, API_URL);
  assert.equal(request.headers.Authorization, 'Bearer test-only-token');
  assert.equal(JSON.parse(request.body).response_format.type, 'json_object');
  assert.equal(r.tokens, 123);
  assert.equal(r.variants[0].title, '标题');
});

test('baseline API parses plain text output into comparable variant', async () => {
  const r = await generateBaselineAI({
    brief: SAMPLE,
    key: 'test-only-token',
    model: 'deepseek-flash',
    fetcher: async () => ({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: '标题：通勤保温杯推荐\n正文：350ml容量很方便。#好物' } }],
        usage: { total_tokens: 66 },
        model: 'deepseek-flash'
      })
    })
  });
  assert.equal(r.variant.title, '通勤保温杯推荐');
  assert.match(r.variant.content, /350ml/);
  assert.equal(r.tokens, 66);
});

test('invalid key, exhausted balance, rate limit and truncation have actionable errors', async () => {
  for (const code of [401, 402, 429]) {
    await assert.rejects(
      generateAI({ brief: SAMPLE, key: 'test', fetcher: async () => ({ ok: false, status: code }) }),
      code === 401 ? /无效/ : code === 402 ? /余额不足/ : /频繁/
    );
  }
  await assert.rejects(
    generateAI({
      brief: SAMPLE,
      key: 'test',
      fetcher: async () => ({ ok: true, json: async () => ({ choices: [{ finish_reason: 'length' }] }) })
    }),
    /超出长度/
  );
});

test('abort signal is passed through to fetch', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    generateAI({
      brief: SAMPLE,
      key: 'test',
      signal: controller.signal,
      fetcher: async (_, o) => {
        assert.equal(o.signal, controller.signal);
        o.signal.throwIfAborted();
      }
    }),
    { name: 'AbortError' }
  );
});

test('demo uses provided features, title-only works and exports disclose provenance', () => {
  const variants = generateDemo(SAMPLE);
  assert.equal(variants.length, 2);
  assert.match(variants[0].content, /316/);
  assert.equal(generateDemo({ ...SAMPLE, type: '商品标题' })[0].content, '');
  const text = exportText({
    brief: SAMPLE,
    variants,
    mode: 'demo',
    ragEnabled: true,
    createdAt: new Date().toISOString()
  });
  assert.match(text, /本地模板演示/);
  assert.match(text, /¥129/);
});

test('RAG tokenizer and vector retrieval rank matching platform and category highest', () => {
  assert.ok(tokenize('350ml 轻巧保温杯').includes('350ml'));
  const cupHits = retrieveKnowledge(BENCHMARK_PRODUCTS[0], DEFAULT_KNOWLEDGE_BASE, { topK: 3 });
  assert.equal(cupHits.length, 3);
  assert.equal(cupHits[0].entry.id, 'kb-xhs-daily');
  assert.ok(cupHits[0].score >= cupHits[1].score);

  const fanHits = retrieveKnowledge(BENCHMARK_PRODUCTS[1], DEFAULT_KNOWLEDGE_BASE, { topK: 3 });
  assert.equal(fanHits[0].entry.id, 'kb-tb-digital');
});

test('automated evaluator detects selling point coverage and advertising-law prohibited words', () => {
  const baseline = generateBaselineDemo(SAMPLE);
  const ours = generateDemo(SAMPLE)[0];
  const cmp = compareExperiment(SAMPLE, baseline, ours);

  assert.ok(cmp.baseline.flaggedTerms.length >= 2);
  assert.equal(cmp.ours.flaggedTerms.length, 0);
  assert.equal(cmp.ours.metrics.coverage, 100);
  assert.ok(cmp.delta.overall > 0);

  const run = {
    createdAt: new Date().toISOString(),
    mode: 'demo',
    model: '本地模板',
    brief: SAMPLE,
    comparison: cmp,
    humanRating: { baseline: 2, ours: 5 }
  };
  const md = exportExperimentMarkdown([run]);
  assert.match(md, /轻行随身保温杯/);
  assert.match(md, /均值/);
  const csv = exportExperimentCSV([run]);
  assert.match(csv, /EXP-01/);
});
