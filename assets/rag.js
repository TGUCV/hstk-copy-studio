export const BENCHMARK_PRODUCTS = [
  {
    id: 'cup',
    label: '生活日用 · 保温杯',
    product: '轻行随身保温杯',
    category: '生活日用',
    price: '129',
    features: '350ml 轻巧容量，适合放进通勤包\n316 不锈钢内胆\n一键开盖，单手操作方便\n奶油白与鼠尾草绿两种配色',
    audience: '注重生活品质的都市通勤人群',
    platform: '小红书',
    type: '种草推广文案',
    tone: '自然种草',
    length: 'medium',
    versions: '2',
    extra: '不要夸张用词，结尾加一个互动提问'
  },
  {
    id: 'fan',
    label: '数码家电 · 循环扇',
    product: '静风桌面空气循环扇',
    category: '数码家电',
    price: '199',
    features: '直流无刷电机，低档运行噪音 26dB\n三档风速调节，支持上下 90 度手动俯仰\nType-C 供电接口，内置 4000mAh 电池\n前网罩可拆卸清洗，机身重 620g',
    audience: '在宿舍、办公室或书房长时间伏案学习的年轻人',
    platform: '淘宝',
    type: '商品详情介绍',
    tone: '专业可信',
    length: 'medium',
    versions: '2',
    extra: '突出安静与便携参数，避免虚标续航时长'
  },
  {
    id: 'tea',
    label: '食品饮料 · 冷萃茶',
    product: '山野冷萃凤凰单丛茶包',
    category: '食品饮料',
    price: '59',
    features: '潮州凤凰单丛原叶裁切，非茶粉填充\n玉米纤维三角茶包，冷泡热水两用\n一盒 15 袋，单袋 4g 独立铝箔封口\n零糖零香精，蜜兰香型回甘清爽',
    audience: '想戒掉高糖奶茶、日常在工位喝茶提神的上班族',
    platform: '抖音',
    type: '短视频带货口播',
    tone: '活泼有趣',
    length: 'short',
    versions: '2',
    extra: '开头 3 秒抓住注意力，节奏轻快适合口播'
  },
  {
    id: 'cream',
    label: '美妆个护 · 保湿霜',
    product: '植萃舒缓修护保湿霜',
    category: '美妆个护',
    price: '168',
    features: '含神经酰胺 NP 与积雪草提取物\n无香精、无酒精温和配方\n50g 真空按压瓶设计，减少膏体氧化\n凝霜质地易推开，适合换季干敏肌日常保湿',
    audience: '换季容易泛红干燥、偏好精简成分的敏感肌用户',
    platform: '微信朋友圈',
    type: '种草推广文案',
    tone: '简洁实用',
    length: 'short',
    versions: '2',
    extra: '严格避免医疗疗效承诺，口吻像熟人真实分享'
  }
];

export const DEFAULT_KNOWLEDGE_BASE = [
  {
    id: 'kb-xhs-daily',
    platform: '小红书',
    category: '生活日用',
    type: '种草推广文案',
    title: '小红书日用好物「场景切入 + 清单感」结构',
    guideline: '首句用具体生活场景（如早高峰通勤、工位补水）建立共鸣；中段用 3-4 条短句分段列出核心参数与体验细节；结尾以轻量互动提问引导评论，避免硬广口吻。',
    exemplar: '通勤包已经够重了，挑随身杯我只看轻量和顺手。350ml 放进帆布包不占地方，316 不锈钢内胆装咖啡也安心，单手一键开盖在地铁口很省心。你们通勤更偏爱奶油白还是鼠尾草绿？',
    tags: ['小红书', '生活日用', '场景共鸣', '分段清单', '互动结尾']
  },
  {
    id: 'kb-xhs-beauty',
    platform: '小红书',
    category: '美妆个护',
    type: '种草推广文案',
    title: '小红书个护「成分透明 + 质地体感」范式',
    guideline: '聚焦已提供的成分名称、肤感质地和包装卫生设计，严禁宣称医疗级修护或夸大见效时间；多用亲身使用感受型短句，清晰说明适用肤质。',
    exemplar: '换季脸颊容易发干，最近精简护肤只留了这一瓶。看中无香精无酒精配方，神经酰胺搭配积雪草用着安心，真空按压瓶也干净。凝霜推开不黏腻，早晚薄涂都挺舒服。',
    tags: ['小红书', '美妆个护', '成分党', '合规表达', '温和护肤']
  },
  {
    id: 'kb-tb-digital',
    platform: '淘宝',
    category: '数码家电',
    type: '商品详情介绍',
    title: '淘宝数码家电「核心参数前置 + 场景分层」规范',
    guideline: '开篇直接点明核心规格参数（电机、分贝、接口、重量），方便搜索与对比决策；采用小标题或序号结构拆解卖点，最后补充适用场景与购买清单信息。',
    exemplar: '【低噪便携桌面循环扇】直流无刷电机带来 26dB 低档轻音，书房学习不易分心。支持三档风速与 90 度俯仰调节，Type-C 供电搭配 4000mAh 电池，620g 轻巧机身移动方便，前网可拆易打理。',
    tags: ['淘宝', '数码家电', '参数前置', '决策信息', '结构化']
  },
  {
    id: 'kb-tb-title',
    platform: '淘宝',
    category: '全品类',
    type: '商品标题',
    title: '淘宝高转化商品标题「人群 + 核心属性 + 品类词」公式',
    guideline: '标题控制在 22–30 个汉字左右，优先组合高搜索价值词（品类核心词 + 关键材质/容量/规格 + 典型场景），不堆砌无意义形容词和违禁词。',
    exemplar: '轻行350ml随身保温杯316不锈钢内胆一键开盖便携通勤水杯',
    tags: ['淘宝', '商品标题', '搜索词', '高信息密度']
  },
  {
    id: 'kb-dy-food',
    platform: '抖音',
    category: '食品饮料',
    type: '短视频带货口播',
    title: '抖音食品带货「3 秒痛点钩子 + 感官画面」口播结构',
    guideline: '前 3 秒用反问或日常痛点留人（如“下午三点又想点奶茶？”）；中间用短口语句快速交代原料形态、冲泡方式和口感；结尾给明确引导，每句不超过 18 字方便顺畅念白。',
    exemplar: '下午犯困总想点奶茶？试试工位直接冷泡这包单丛！打开看得到完整原叶，不是碎茶粉。扔进矿泉水晃一晃就能喝，零糖零香精，入口清爽带点蜜兰香。一盒 15 袋独立封口，爱喝茶的可以看看详情。',
    tags: ['抖音', '食品饮料', '短视频口播', '黄金3秒', '口语短句']
  },
  {
    id: 'kb-dy-general',
    platform: '抖音',
    category: '生活日用',
    type: '短视频带货口播',
    title: '抖音日用好物「演示动作词 + 节奏切片」模板',
    guideline: '配合镜头演示设计动作词（“你看这个盖子”“单手一按就开”），把抽象卖点翻译成看得见的动作，保持口播节奏紧凑、停顿清晰。',
    exemplar: '挑随身杯先看顺不顺手！你看它只有 350 毫升，随手塞进通勤包没负担。重点是 316 不锈钢内胆，单手一按直接开盖喝水，奶油白和鼠尾草绿都耐看。平时爱带杯出门的，不妨点进详情对比看看。',
    tags: ['抖音', '生活日用', '镜头感', '动作化描述']
  },
  {
    id: 'kb-wx-circle',
    platform: '微信朋友圈',
    category: '全品类',
    type: '种草推广文案',
    title: '微信朋友圈「熟人低打扰 + 真实分享」原则',
    guideline: '总字数宜精炼（80–160 字），避免感叹号轰炸和推销话术；像向朋友随口安利一样，先说自己选它的理由，再带出 2–3 个最打动人的真实规格。',
    exemplar: '最近工位和通勤都换了这只轻行保温杯，350ml 刚好够半天喝，放包里不沉。316 内胆加一键开盖，单手操作挺省心，参考价 129，喜欢的可以去看看。',
    tags: ['微信朋友圈', '去广告感', '熟人口吻', '精炼分享']
  },
  {
    id: 'kb-fashion',
    platform: '小红书',
    category: '服饰鞋包',
    type: '种草推广文案',
    title: '服饰鞋包「版型细节 + 搭配延展」写法',
    guideline: '聚焦面料成分、剪裁版型、重量与真实穿搭场景（通勤、周末出游），不夸大显瘦比例或材质稀有度，帮助用户直观想象上身效果。',
    exemplar: '选日常通勤包我最在意自重和分区。这款包身轻盈挺括，内部隔层刚好收纳雨伞和水杯，米白配色搭风衣或针织衫都很协调，日常背出门省心不少。',
    tags: ['小红书', '服饰鞋包', '版型面料', '穿搭场景']
  },
  {
    id: 'kb-outdoor',
    platform: '抖音',
    category: '运动户外',
    type: '短视频带货口播',
    title: '运动户外「实测场景 + 轻量化卖点」表达',
    guideline: '强调真实户外场景下的便利性（收纳尺寸、重量、防护细节），严格依据用户提供的客观数据描述，不虚构防水等级或极端环境承重。',
    exemplar: '周末轻徒步，装备能轻一点是一点！这款主打轻巧好收纳，放进背包侧袋不占地方，细节做工扎实，日常公园露营或者短途出游都很顺手。',
    tags: ['抖音', '运动户外', '轻量化', '场景实感']
  },
  {
    id: 'kb-compliance-law',
    platform: '全平台',
    category: '合规规范',
    type: '合规校验',
    title: '《中华人民共和国广告法》电商营销合规红线',
    guideline: '禁止使用“国家级、最高级、最佳、第一、全网最低、绝对、100%有效、根治、永久”等绝对化用语；禁止编造未提供的销量数字、质检认证、折扣活动与保温/续航时长。',
    exemplar: '将“全网第一保温杯、24小时绝对锁温”改为“316不锈钢内胆，350ml便携设计，满足日常通勤饮水需求”。',
    tags: ['广告法合规', '防幻觉', '去绝对化', '事实边界']
  }
];

const STOP_CHARS = new Set(['的', '了', '和', '是', '在', '就', '都', '而', '及', '与', '着', '或', '一个', '我们', '你们', '他们', '自己', '什么', '怎么', '可以', '非常', '以及', '如果', '这个', '那个']);

export function tokenize(text) {
  if (!text || typeof text !== 'string') return [];
  const clean = text.toLowerCase().replace(/[^\u4e00-\u9fa5a-z0-9]+/g, ' ').trim();
  if (!clean) return [];
  const tokens = [];
  const parts = clean.split(/\s+/);
  for (const part of parts) {
    if (!part) continue;
    if (/^[a-z0-9]+$/.test(part)) {
      if (part.length >= 2) tokens.push(part);
      continue;
    }
    // Extract Chinese bigrams & trigrams plus standalone meaningful 2-char sequences
    const chars = [...part];
    if (chars.length === 1) {
      if (!STOP_CHARS.has(part)) tokens.push(part);
      continue;
    }
    for (let i = 0; i < chars.length; i++) {
      if (i + 1 < chars.length) {
        const bi = chars[i] + chars[i + 1];
        if (!STOP_CHARS.has(bi)) tokens.push(bi);
      }
      if (i + 2 < chars.length) {
        tokens.push(chars[i] + chars[i + 1] + chars[i + 2]);
      }
    }
  }
  return tokens;
}

function termFrequency(tokens) {
  const tf = new Map();
  if (!tokens.length) return tf;
  for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
  for (const [k, v] of tf.entries()) tf.set(k, v / tokens.length);
  return tf;
}

export function buildVectorIndex(corpus = DEFAULT_KNOWLEDGE_BASE) {
  const docs = corpus.map((entry) => {
    const raw = [
      entry.platform,
      entry.platform,
      entry.category,
      entry.category,
      entry.type,
      entry.title,
      entry.guideline,
      entry.exemplar,
      ...(entry.tags || [])
    ].filter(Boolean).join(' ');
    const tokens = tokenize(raw);
    return { entry, tokens, tf: termFrequency(tokens) };
  });

  const df = new Map();
  for (const doc of docs) {
    for (const term of doc.tf.keys()) {
      df.set(term, (df.get(term) || 0) + 1);
    }
  }

  const N = Math.max(docs.length, 1);
  const idf = new Map();
  for (const [term, count] of df.entries()) {
    idf.set(term, Math.log((N + 1) / (count + 1)) + 1);
  }

  const indexedDocs = docs.map((doc) => {
    const vec = new Map();
    let normSq = 0;
    for (const [term, tfVal] of doc.tf.entries()) {
      const weight = tfVal * (idf.get(term) || 1);
      vec.set(term, weight);
      normSq += weight * weight;
    }
    return { entry: doc.entry, vec, norm: Math.sqrt(normSq) || 1 };
  });

  return { docs: indexedDocs, idf };
}

export function retrieveKnowledge(queryOrBrief, corpus = DEFAULT_KNOWLEDGE_BASE, options = {}) {
  const topK = options.topK || 3;
  const index = buildVectorIndex(corpus);

  let queryText = '';
  let targetPlatform = '';
  let targetCategory = '';
  let targetType = '';

  if (typeof queryOrBrief === 'string') {
    queryText = queryOrBrief;
    const platforms = ['小红书', '淘宝', '抖音', '微信朋友圈'];
    const categories = ['生活日用', '数码家电', '美妆个护', '服饰鞋包', '食品饮料', '运动户外'];
    targetPlatform = platforms.find((p) => queryText.includes(p)) || (queryText.includes('朋友圈') ? '微信朋友圈' : '');
    targetCategory = categories.find((c) => queryText.includes(c)) || '';
  } else if (queryOrBrief && typeof queryOrBrief === 'object') {
    targetPlatform = queryOrBrief.platform || '';
    targetCategory = queryOrBrief.category || '';
    targetType = queryOrBrief.type || '';
    queryText = [
      targetPlatform,
      targetPlatform,
      targetCategory,
      targetCategory,
      targetType,
      queryOrBrief.tone,
      queryOrBrief.product,
      queryOrBrief.features,
      queryOrBrief.audience,
      queryOrBrief.extra
    ].filter(Boolean).join(' ');
  }

  const qTokens = tokenize(queryText);
  const qTf = termFrequency(qTokens);
  const qVec = new Map();
  let qNormSq = 0;
  for (const [term, tfVal] of qTf.entries()) {
    const weight = tfVal * (index.idf.get(term) || 1.2);
    qVec.set(term, weight);
    qNormSq += weight * weight;
  }
  const qNorm = Math.sqrt(qNormSq) || 1;

  const scored = index.docs.map(({ entry, vec, norm }) => {
    let dot = 0;
    const matchedTerms = [];
    for (const [term, qWeight] of qVec.entries()) {
      const dWeight = vec.get(term);
      if (dWeight) {
        dot += qWeight * dWeight;
        if (matchedTerms.length < 6 && term.length >= 2) matchedTerms.push(term);
      }
    }
    const cosine = dot / (qNorm * norm);
    // Transparent metadata alignment boost for exact platform / category / type match
    let metaBoost = 0;
    const reasons = [];
    if (targetPlatform && entry.platform === targetPlatform) {
      metaBoost += 0.16;
      reasons.push(`平台一致(${targetPlatform})`);
    } else if (entry.platform === '全平台') {
      metaBoost += 0.05;
      reasons.push('全平台通用规范');
    }
    if (targetCategory && entry.category === targetCategory) {
      metaBoost += 0.12;
      reasons.push(`品类一致(${targetCategory})`);
    }
    if (targetType && entry.type === targetType) {
      metaBoost += 0.08;
      reasons.push(`文案类型一致(${targetType})`);
    }
    const score = Math.min(0.99, Number((cosine + metaBoost).toFixed(4)));
    return {
      entry,
      cosine: Number(cosine.toFixed(4)),
      score,
      matchedTerms: [...new Set(matchedTerms)].slice(0, 5),
      reasons
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}
