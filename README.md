# HSTK 灵感文案

**基于大语言模型与轻量向量检索增强（RAG）的电商营销文案生成系统设计与实现**

2026（秋季）《生成式 AI 与大模型技术》课程设计（任课教师：金日泽）  
组名：**HSTK** ｜ 登记组员：孙涛、刘一行（本项目全部设计、开发、测试、部署与实验汇报工作均由 **孙涛 100% 独立完成**，刘一行参与度 0%）

## 核心功能模块

1. **文案工作台（Studio）**
   - 商品名称、品类、价格、真实卖点与目标人群结构化输入；内置 4 类多品类基准商品一键填入。
   - 小红书、淘宝、抖音、微信朋友圈四大平台适配，4 种文案类型、4 种表达风格、3 种篇幅、1—3 版本同步生成。
   - **轻量向量 RAG 增强开关**：实时预览 Top-3 召回范例及余弦相似度分值。
   - **Prompt 工程透视器**：展开即可查看实际发送给 DeepSeek 的 System Prompt、RAG 注入上下文与 JSON Mode 载荷。
   - **四维实时自动质检**：每张卡片实时计算卖点覆盖率、广告法合规安全分、平台适配度、结构完整度；支持直接编辑实时重评、一键 AI 改写、收藏、复制与 TXT 导出。
2. **消融对比实验台（Experiment Lab）**
   - 固定相同商品事实，对比 **Baseline（简单提示词）** 与 **HSTK（结构化提示词 + 事实约束 + 向量 RAG）**。
   - 支持单组对比与「一键跑完 4 品类基准实验」，渲染 SVG 分组柱状图与消融增益 KPI，支持人工 1—5 星评估。
   - 支持一键导出 **Markdown 表格** 与 **CSV 数据**，直接用于课程设计项目报告书。
3. **RAG 向量知识库（Knowledge Base）**
   - 浏览器端零依赖 TF-IDF + 中文 Character N-gram 稀疏向量索引与余弦相似度实时检索测试。
   - 支持按平台浏览内置电商范例、添加自定义品牌范例并实时更新向量索引，内置 21 类《广告法》高频违禁词拦截库展示。
4. **项目汇报总览（Project Overview）**
   - 对照课程设计评分细则，内置项目背景与任务、组员实际分工明细（孙涛 100% / 刘一行 0%）、系统总体技术架构 SVG 图、开发难题与解决方案、未来演进路线。
5. **创作记录与我的收藏（History & Favorites）**
   - 浏览器 localStorage 持久化（上限 60 组），支持关键词检索、历史质检分展示、回填继续编辑与收藏管理。

## 使用说明

打开网站，点击「连接 DeepSeek」：选择真实 AI 模式，填写自己的 API Token 与账户可用模型（默认 `deepseek-flash`，官方接口 `https://api.deepseek.com/chat/completions`）。

- **密钥安全**：API Token 仅保留在当前页面 JavaScript 内存中，不写入仓库、localStorage、sessionStorage、URL 或导出文件，刷新即清除。
- **演示兜底**：未填写 API Token 时可使用明确标注的本地演示模式体验全流程与消融对比界面。

## 本地运行与测试

无需安装任何第三方依赖，使用 Node.js 22+ 与 Python 3：

```sh
npm test
python3 -m http.server 4173
```

浏览器打开 `http://localhost:4173`。

## 项目文件结构

- `index.html`：六大视图（工作台、实验台、RAG 知识库、项目汇报、历史、收藏）与设置弹窗
- `assets/rag.js`：多品类基准集、默认电商风格知识库、N-gram 分词与 TF-IDF 余弦相似度向量检索引擎
- `assets/eval.js`：卖点提取、四维自动化质量与广告法合规核查引擎、消融对比汇总与 Markdown/CSV 导出
- `assets/core.js`：结构化/RAG Prompt 构造、Baseline 对照提示词、DeepSeek API 接入、JSON Schema 校验与演示模板
- `assets/app.js`：全站状态管理、交互改写、SVG 实验图表绘制、本地持久化与知识库管理
- `assets/style.css`：响应式视觉样式系统
- `tests/core.test.js`：核心 Prompt、API 容错、RAG 向量检索与自动质检自动化测试
- `DEMO_SCRIPT.md`：课程设计录屏演示逐字稿与分镜操作指南

## 部署

仓库 `Settings → Pages → Source` 选择 `GitHub Actions`。推送 `main` 分支后，工作流会自动运行 `npm test`，通过后仅打包 `index.html`、`.nojekyll` 与 `assets/` 发布到 GitHub Pages。
