# 科研译镜（ResearchLens Translator）

[![Version](https://img.shields.io/badge/version-1.1.12-0f766e)](CHANGELOG.md)
[![Tests](https://github.com/wyh2501829039-maker/researchlens-translator/actions/workflows/test.yml/badge.svg)](https://github.com/wyh2501829039-maker/researchlens-translator/actions/workflows/test.yml)
[![GitHub Release](https://img.shields.io/github/v/release/wyh2501829039-maker/researchlens-translator?display_name=tag&sort=semver)](https://github.com/wyh2501829039-maker/researchlens-translator/releases/latest)
[![Manifest V3](https://img.shields.io/badge/Chrome%20Extension-Manifest%20V3-4285F4)](manifest.json)
[![Chrome / Edge](https://img.shields.io/badge/browser-Chrome%20%7C%20Edge-14b8a6)](#安装)
[![License: MIT](https://img.shields.io/badge/license-MIT-f59e0b)](LICENSE)

![科研译镜：面向科研文献的双语 PDF 阅读体验](docs/images/researchlens-hero.png)

一款面向科研阅读的 Chrome / Edge AI 翻译扩展。它使用你自己的 API，在网页中直接覆盖英文原文，并能随时切回原文；内置 PDF 阅读器支持原文、覆盖译文与双栏对照。

项目最初为锂/钠离子电池与能源材料文献阅读而设计，但翻译提示词和术语要求可以在设置中自由修改，因此也适用于其他研究方向。

> ResearchLens Translator is an open-source Chrome/Edge extension for translating scientific webpages and rebuilding figure-aware PDF translations with your own AI API.

[中文说明](#功能总览) · [English](#english) · [安装](#安装) · [配置 API](#配置-api) · [使用方法](#使用方法) · [权限与隐私](#权限与隐私) · [开发记录](docs/development-history.md) · [版本记录](CHANGELOG.md)

## 界面与工作方式

![覆盖译文、纯译文与对照阅读三种模式](docs/images/reader-modes.svg)

![科研译镜翻译与缓存流程](docs/images/translation-workflow.svg)

PDF 文件在浏览器本地解析；只有识别出的文字会发送到你所选择的翻译 API。每段成功译文都会即时保存在本机，某一段失败不会抹掉同批次中已经完成的其他段落，也不会阻断后面的页面。

## 功能总览

| 使用场景 | 主要能力 | 结果 |
| --- | --- | --- |
| 科研网页 | 全文覆盖翻译、划词翻译、`Alt+T` 原文切换 | 尽量保留网页结构，公式、代码与隐藏元素自动跳过 |
| 在线 / 本地 PDF | PDF.js 本地解析、双栏重建、章节与段落排序 | 支持原文、覆盖译文、纯译文、双栏对照四种阅读方式 |
| 图表密集论文 | Figure / Scheme / Table / SI 图表识别、原图裁取 | 纯译文保留图片与表格，中文图注失败时也先显示原图 |
| 长文翻译 | 分批编号协议、漏译检测、自动降级、失败段重试 | 已完成内容即时缓存，重试不会重复消耗成功段落 |
| 科研排版 | 化学式、离子价态、单位指数、参考文献列表恢复 | 正文、标题、图注、元数据与参考文献保持不同层级 |
| 个性化 | 自定义 Prompt、JSON/CSV 术语表、19 个服务商预设 | 可适配不同研究领域、目标语言和本地模型 |
| 阅读管理 | 目录、搜索、缩放、句子联动、高亮批注、PDF 导出 | 支持断点续译，并可把纯译文另存为带图 PDF |
| 隐私与缓存 | API 直连、IndexedDB、本地授权缓存目录 | PDF 二进制和图片不发送给模型，缓存可手动清理 |

整个扩展使用原生 JavaScript 与 Manifest V3，不需要构建步骤或中转服务器。PDF 在浏览器内完成解析、版面识别和图片裁取；只有用户主动翻译的文字会发送到所选 API。

## 功能亮点

- **覆盖式网页翻译**：保留网页排版，把译文直接放回原文位置。
- **网页划词翻译**：选中文字后点击浮动“译”按钮，或使用右键菜单，只翻译当前语句并可复制结果。
- **随时切换原文**：使用扩展按钮或 `Alt+T` 在原文和译文之间切换。
- **Prompt 完全可编辑**：在设置页维护自己的研究方向、术语表与翻译风格。
- **可视化术语表**：逐条添加、编辑或删除术语，支持 JSON/CSV 导入导出，并内置 30 条锂/钠电池常用预置。
- **保护科研符号**：要求模型保留化学式、价态、晶面、空间群、单位、图表编号和专业缩写。
- **自带 PDF 阅读器**：支持在线 PDF 和本地 PDF，并提供原文、覆盖译文、纯译文、双栏对照四种模式。
- **登录态 PDF 读取**：在线 PDF 优先携带浏览器现有登录状态读取；出版商仍拦截时可直接选择已下载文件。
- **PDF 阅读工具**：支持目录、上一页/下一页、页码跳转、50%–200% 缩放、适合宽度以及原文/译文统一搜索。
- **翻译任务控制**：翻译前估算字符、批次和 Token，翻译中显示页数/段落进度，并支持暂停、继续、取消和失败部分重试。
- **断点续译与缓存目录**：译文、黄色批注、阅读模式、缩放和左右滚动位置保存在浏览器本机；设置页还可选择或更换一个授权文件夹，同步保存可恢复的 JSON 缓存副本。稳定的正文内容指纹可识别重新下载或增加访问水印后的同一论文，缓存 30 天后自动清理，也可手动删除。
- **双栏版面重建**：分离左右栏、恢复段落并在固定矩形内自适应覆盖译文；图片和表格区域会作为覆盖层的硬边界，避免较长中文译文盖住原图。
- **分层自适应排版**：正文使用全篇统一基准字号并在各区域内有限自适应；论文题目、小标题、作者信息、正文、图注和脚注保留清晰的字号层级。
- **图注样式**：自动识别常见 Figure/Fig./Scheme/Table 图注，使用略小的加粗字体并在图片下方居中。
- **图文纯译文**：纯译文与对照阅读会保留论文图片，并按原页顺序插回正文。图片渲染不再依赖图注翻译是否成功；图注待补译时也会先显示原图，后续再自动替换中文图注。
- **整表搬移**：识别位于表题下方的表头、数据行和表格边框，从原 PDF 画布完整裁取到纯译文；表题单独翻译并置于表格上方，避免表格内容被拆成挤在一起的普通文字。
- **科研上下标**：自动恢复常见材料化学式、离子价态和单位指数的上下标，同时避免误改 NCM90、TOF-SIMS 和 H1/H2/H3 相标记。
- **纯译文 PDF 导出**：翻译完成后可直接打开 Edge 的打印窗口，将带图片、中文图注和科研上下标的纯译文另存为 A4 PDF。
- **SI 图表适配**：识别 Figure/Table/Scheme S1、S12a、图S8 等补充信息编号；XRD 坐标、晶体学表格和显微图面板保持为原图，只翻译完整图注。
- **语义小标题**：识别 `1.`、`2.1`、`3.2`、`S1` 等章节编号；标题和正文即使来自同一个 PDF 文本块，也会在纯译文中拆开并显示清晰层级。
- **双向句子联动**：对照阅读中可从任一侧选中文字；选中中文会高亮英文，选中英文也会高亮对应中文，不产生额外 API 请求。
- **译文复制与批注**：覆盖译文可直接拖选复制；纯译文和对照译文可添加或擦除黄色高亮，导出纯译文 PDF 时保留标记。
- **主流 API 预设**：内置 19 个云端/本地服务预设及一个自定义入口；切换服务商会自动填写接口类型、地址与推荐模型，并分别记住各自的密钥。
- **编号防错位**：每段文字通过唯一编号回填；多余结果会忽略，缺失项会缩小批次继续重试。
- **漏译自检与修复**：长段英文被模型原样返回时不会再计为“翻译完成”；插件会依次缩小批次、切换单段纯文本协议，并把长图注或正文优先按句拆成小块补译。一个可重试阶段抛错后会继续下一降级阶段，恢复旧缓存时会清除伪译文，同一批次中已经成功的内容继续保留。
- **临时错误重试**：API 遇到 429、408 或常见 5xx 错误时，会遵循 `Retry-After` 并自动退避重试。

## 安装

### 从 Release 安装

1. 从 [GitHub Releases](https://github.com/wyh2501829039-maker/researchlens-translator/releases/latest) 下载最新 ZIP 并解压。
2. Chrome 打开 `chrome://extensions`；Edge 打开 `edge://extensions`。
3. 开启“开发者模式”。
4. 点击“加载已解压的扩展程序”，选择解压后的文件夹。

### 从源码安装

克隆或下载本仓库后，直接把仓库根目录作为“已解压的扩展程序”加载即可。本项目不需要构建步骤。

### 查看和清除缓存

在「设置 → 文献缓存」中查看估算大小、文献记录数、临时 PDF 数和当前同步目录的副本数。不同翻译配置的记录分别计数。大小按记录内容和文件字节数估算，不含数据库开销。

点击「清除所有缓存」并确认，将永久删除扩展内的文献记录（含译文、批注和阅读位置）、临时 PDF 和当前已授权目录中的缓存副本。原始 PDF、API 密钥、术语表及设置会保留。已打开的文献仍可阅读，重新打开后才会继续保存。仅清理一篇时，可使用阅读器的「清除此文献缓存」。

如果当前目录缺少权限，页面会提示哪些内容未能清除。重新授权后可重试。曾经停用或换掉的目录不在清理范围内。

### 更新并保留已有缓存

若之前通过开发者模式安装，请把新版本文件覆盖到原来已经加载的扩展文件夹，再到扩展管理页点击“重新加载”。不要先删除旧扩展后再从另一个新文件夹安装；浏览器会把新路径视为另一个扩展，其本地 API 设置、译文缓存和批注不会自动转移。

## 配置 API

安装后点击扩展图标，进入“API 与术语设置”。先从“服务商”下拉框选择平台，扩展会自动填入接口类型、完整地址和推荐模型；填写该平台的 API Key 后点击“测试接口”。模型会持续更新，因此模型名始终允许手动修改。

默认配置为 DeepSeek：

```text
接口类型：Chat Completions
API 地址：https://api.deepseek.com/chat/completions
模型：deepseek-v4-flash
```

内置预设包括：

| 分类 | 服务商 |
| --- | --- |
| 国内云端 | DeepSeek、阿里云百炼/通义千问、Kimi、智谱 GLM、火山方舟/豆包、腾讯混元、百度千帆、MiniMax、硅基流动、302.AI |
| 国际云端 | OpenAI、Anthropic Claude、Google Gemini、OpenRouter、Mistral AI、Groq、xAI/Grok |
| 本地模型 | Ollama、LM Studio |
| 其他 | 任意 OpenAI Chat Completions 兼容接口 |

Anthropic 使用原生 Messages API；OpenAI 与火山方舟使用 Responses API；其余预设使用各平台官方提供的 Chat Completions 或 OpenAI 兼容地址。Ollama 和 LM Studio 不要求云端密钥，但需要先在电脑上启动本地服务并填写实际安装的模型名。

不同服务商的 API Key 会分开保存在浏览器扩展本地存储中。切换平台不会把上一家的密钥带给下一家，本地模型请求也不会附带云端密钥；所有密钥都不会写进项目文件。

## 自定义科研 Prompt

设置页中的“科研翻译提示词”可以自由编辑。你可以替换研究领域、补充术语、指定语言风格或要求保留特定符号。扩展会自动在 Prompt 末尾附加机器可读的编号协议，因此无需自行编写 JSON 输出格式。

更常用的固定译法建议放进下方“专业术语表”：点击“加入锂/钠电池预置”可载入内置词库，也可以手动添加，或从 JSON/CSV 文件导入。保存后，术语表会同时用于网页全文、网页划词和 PDF 翻译；导出功能可用于备份或在另一台电脑迁移。

例如可以补充：

```text
本研究方向为钠离子电池层状氧化物。
请将 slab gliding 译为“层板滑移”，将 cation mixing 译为“阳离子混排”。
O3、P2、P3 等堆垛类型保持原样，材料化学式不得改写。
```

## 使用方法

- 普通网页：点击扩展图标 → “翻译当前网页”。
- 网页划词：选中一段文字 → 点击旁边的小“译”按钮；也可右键选择“使用科研译镜翻译选中文字”。
- 切换原文：点击“显示原文/显示译文”，或按 `Alt+T`。
- 在线 PDF：在 PDF 标签页中点击扩展图标 → “在 PDF 翻译阅读器中打开” → “翻译 PDF”。
- 本地 PDF：用 Edge 打开 PDF 后点击扩展图标 → “在 PDF 翻译阅读器中打开”。首次使用需在 `edge://extensions` → 科研译镜 →“详细信息”中开启“允许访问文件 URL”；若未开启，也可进入阅读器后点击“本地 PDF”重新选择文件。
- PDF 导航：使用第二行工具栏浏览目录、跳页、缩放或按 `Ctrl+F` 搜索；搜索范围同时包含原文和已生成译文。
- 翻译任务：右上角任务面板显示预计用量和实时进度；“暂停”会在当前批次完成后停止发送，“取消”会保留已经完成的译文，之后点击“继续翻译 PDF”即可断点续译。
- 重新打开同一篇论文：阅读器会根据正文内容而不是只根据下载文件的原始字节识别缓存；若显示“已恢复”，可直接继续阅读或继续翻译。若 Prompt、模型或术语表已经变化，会提示为了避免混用而未恢复旧译文。
- PDF 翻译完成后默认进入“纯译文”；需要核对原文时选择“对照阅读”，在左右任一侧拖选文字即可联动高亮另一侧对应语句。
- 译文批注：在纯译文或对照阅读右侧选中文字，点击“标记高亮”；若不再需要，选中已有标记并点击“擦除高亮”。
- 导出纯译文：完成整篇翻译后点击“导出纯译文 PDF”，在 Edge 打印窗口中选择“另存为 PDF”；黄色批注会一并保留。

### 遇到少量段落未翻译

任务面板会直接显示待重试段落所在页码及原文开头；展开“查看失败原因”还能看到错误码、降级阶段和 HTTP 状态。点击“重试失败部分”即可只补译这些段落，不会重复消耗已经成功的内容。若同一段连续失败，可依次检查：

1. API 余额、速率限制以及当前模型是否可用；
2. 设置页中的目标语言是否为“简体中文”，Prompt 是否包含互相冲突的要求；
3. 模型名是否属于当前 API 账户；
4. 尝试换用更稳定的模型后再次重试失败部分。

DeepSeek 返回整段英文、遗漏编号或截断 JSON 时，1.1.7 会自动拆分批次并改用单段纯文本请求。两个以上拆分片段的长段会优先按约 420 字符逐块翻译；若某个可重试请求抛错，仍会继续最小强制翻译等后续降级阶段。合并译文中的 DFT、LUMO、化学式和溶剂缩写按科研保留词处理，不会再因英文术语较多而误判整段漏译。

### 增强型论文阅读器

Wiley、ScienceDirect 等网站打开的 `/epdf/` 页面有时是 HTML 阅读器外壳，并非 PDF 文件。科研译镜会先识别外壳，再从页面元数据和下载链接中寻找真实 PDF。目前内置 Wiley、ScienceDirect、SpringerLink、Nature、ACS、Taylor & Francis、RSC、AIP、IOP、Science、IEEE Xplore、MDPI、Frontiers 和 arXiv 的常见规则。

当弹窗检测到 `/epdf/` 增强阅读器时，“翻译当前网页”会自动禁用，请点击绿色的“解析 PDF 并在科研译镜中打开”。这样可以避免误翻译阅读器侧栏和按钮文字。

插件不会绕过付费墙、机构授权、人机验证或出版商下载限制。若自动读取失败，请先在论文网站正常登录/完成校园认证，或点击网站的下载按钮保存后选择本地 PDF。

对于 ACS 等“浏览器阅读器能显示、扩展后台却返回 403”的情况，科研译镜会先按原始完整地址只读复用 Edge 刚刚加载成功的同站 PDF 缓存，再依次尝试同 DOI 文章页、ePDF 和 PDF 官方入口。检测到 Cloudflare 人机验证时，失败页会显示“打开论文页完成验证”；在新标签页完成验证或校园登录后，返回阅读器点击“重试已打开的 PDF”。该过程仍只使用你当前拥有的访问权限；站点明确拒绝二次读取时，保存后选择本地 PDF 仍是最稳定的方式。

## 权限与隐私

扩展申请 `<all_urls>` 权限，是为了读取用户主动翻译的网页正文、访问用户指定的在线或本地 PDF，并向用户填写的 API 地址发送请求。Edge 默认不会把本地文件访问权自动交给扩展，只有用户在扩展详情中主动开启“允许访问文件 URL”后，科研译镜才能从当前 `file://` PDF 标签页读取文件；PDF 仍只在本机解析，不会上传给翻译 API。扩展不会自动翻译或上传页面。

只有在用户主动点击翻译时，识别出的网页文字或 PDF 文字层才会发送到所配置的 API。PDF 文件本身不会发送给模型；纯译文中的图片由浏览器在本机从已渲染页面裁取。完整说明见 [PRIVACY.md](PRIVACY.md)。

## 已知限制

- 扫描版 PDF 没有文字层，当前版本不支持 OCR。
- 某些出版商禁止跨域读取 PDF；遇到这种情况，可先下载 PDF，再从阅读器打开本地文件。
- 网页公式、代码、输入框和隐藏元素会跳过，以降低误改页面结构的风险。
- SPA 网站在重新加载正文后，可能需要再次点击翻译。
- 当前通过开发者模式安装，尚未发布到 Chrome Web Store 或 Edge Add-ons。
- 若遇到可公开复现的问题，请通过 [GitHub Issues](https://github.com/wyh2501829039-maker/researchlens-translator/issues) 提交；不要上传真实 API Key、私人论文或未公开科研数据。

## 开发与贡献

项目使用原生 JavaScript、Manifest V3 和 PDF.js，无需打包器。安装 Node.js 20 或更高版本后，可运行 `node scripts/run-tests.mjs` 执行全部自动化测试。GitHub Actions 会对每次 Push 和 Pull Request 运行同一套测试。

欢迎贡献新的科研术语、语言预设、网站适配和 OCR 方案。项目从需求原型到当前版本的反馈与修复脉络见 [开发记录](docs/development-history.md)。提交前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)；安全问题请按 [SECURITY.md](SECURITY.md) 私下报告。

## 开源许可

本项目使用 [MIT License](LICENSE)。内置 PDF.js 的许可文本保存在 `vendor/LICENSE-PDFJS`。

---

<a id="english"></a>

# English

ResearchLens Translator is an open-source Chrome/Edge extension for reading and translating scientific literature with your own AI API. It can translate webpages in place, switch back to the source text at any time, and rebuild online or local PDFs into a figure-aware reading view.

The project was originally designed for lithium-ion batteries, sodium-ion batteries, electrochemistry, and energy-materials papers. Its prompt, glossary, provider, model, and target language are fully editable, so it can also be adapted to other research fields.

[Overview](#overview) · [Key features](#key-features) · [Installation](#installation) · [API setup](#api-setup) · [Usage](#usage) · [Permissions and privacy](#permissions-and-privacy) · [Limitations](#limitations) · [Development](#development)

## Overview

| Scenario | Main capabilities | Result |
| --- | --- | --- |
| Scientific webpages | In-place full-page translation, selection translation, `Alt+T` source toggle | Preserves page structure while skipping formulas, code, inputs, and hidden elements |
| Online and local PDFs | Local PDF.js parsing, two-column reconstruction, section and paragraph ordering | Original, overlay, translation-only, and bilingual reading modes |
| Figure-heavy papers | Figure, Scheme, Table, and Supporting Information detection | Keeps original figures and tables in the translated reading view |
| Long documents | Numbered batches, untranslated-output detection, fallbacks, and targeted retries | Saves completed blocks immediately without retranslating successful content |
| Scientific typography | Formula subscripts, ion charges, unit exponents, headings, captions, and references | Maintains distinct semantic and visual levels |
| Customization | Editable prompt, JSON/CSV glossary, 19 provider presets, custom provider support | Works with multiple fields, target languages, cloud APIs, and local models |
| Reading workflow | Outline, page navigation, zoom, search, linked sentence highlighting, annotations, PDF export | Supports resumable translation and image-preserving translated PDF output |
| Privacy and cache | Direct API access, IndexedDB, optional authorized cache directory | PDF binaries and images stay local; only extracted text selected for translation is sent to the configured API |

The extension uses native JavaScript, Manifest V3, and PDF.js. It has no build step and does not require a relay server.

## Key features

- Translate a scientific webpage directly in its original layout and switch between source and translation.
- Translate selected webpage text from a floating action or the context menu.
- Use a built-in PDF reader for online URLs and local `file://` PDFs.
- Reconstruct two-column papers and preserve titles, body text, captions, metadata, references, figures, and tables.
- Read in original, overlay, translation-only, or side-by-side bilingual mode.
- Link source and translated sentences in both directions without extra API calls.
- Pause, resume, cancel, or retry only failed PDF blocks while retaining completed translations.
- Restore translations, annotations, reading mode, zoom, and scroll position from a local cache.
- Search source and translated text, navigate by outline/page, and export an A4 translation-only PDF with figures and highlights.
- Protect chemical formulas, oxidation states, Miller indices, space groups, units, figure numbers, and scientific abbreviations.
- Import or export a visual JSON/CSV glossary and edit the full research translation prompt.
- Use presets for mainstream Chinese and international APIs, OpenAI-compatible services, Ollama, LM Studio, or a custom endpoint.

## Installation

### Install from a GitHub Release

1. Download the latest ZIP from [GitHub Releases](https://github.com/wyh2501829039-maker/researchlens-translator/releases/latest) and extract it.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
3. Enable **Developer mode**.
4. Select **Load unpacked** and choose the extracted folder.

### Install from source

Clone or download this repository, then load the repository root as an unpacked extension. No compilation or packaging step is required.

When updating an existing development-mode installation, overwrite the files in the folder already loaded by the browser and click **Reload** on the extensions page. Keeping the same extension path preserves local API settings, translations, and annotations.

## API setup

Open the extension popup and select **API and terminology settings**. Choose a provider preset, enter its API key when required, verify the editable endpoint and model, and run the connection test.

The default preset targets DeepSeek. ResearchLens also includes presets for Alibaba Cloud Model Studio/Qwen, Kimi, Zhipu GLM, Volcano Engine/Doubao, Tencent Hunyuan, Baidu Qianfan, MiniMax, SiliconFlow, 302.AI, OpenAI, Anthropic Claude, Google Gemini, xAI Grok, Mistral, OpenRouter, Ollama, and LM Studio, plus a custom provider.

API services and model names change over time. Endpoint and model fields therefore remain editable. The user is responsible for the selected provider's availability, pricing, data policy, and account permissions.

## Usage

- **Webpage:** open the extension popup and select **Translate current webpage**.
- **Selected text:** select text and use the nearby translate action or the **Translate selected text with ResearchLens** context-menu item.
- **Toggle source:** use the popup buttons or press `Alt+T`.
- **Online PDF:** open the PDF tab, select **Open in PDF translation reader**, then select **Translate PDF**.
- **Local PDF in Edge:** open the local PDF, open the ResearchLens popup, and select **Open in PDF translation reader**. On first use, open `edge://extensions` → ResearchLens Translator → **Details** and enable **Allow access to file URLs**.
- **Local PDF fallback:** if file-URL access is disabled, open the reader and select **Local PDF** to choose the file manually.
- **Bilingual review:** select text on either side to highlight and center the corresponding sentence on the other side.
- **Annotations and export:** highlight translated text, then use **Export translation-only PDF** and save through the browser print dialog.

PDFs are parsed in the browser. Only extracted text blocks selected for translation are sent to the configured API. The PDF binary, rendered pages, figures, and tables are not sent to the translation model.

## Permissions and privacy

The extension requests `<all_urls>` so it can read webpages explicitly selected by the user, retrieve user-selected online or local PDFs, and contact the API endpoint configured by the user. It does not translate pages automatically.

Edge requires users to opt in separately before an extension can read `file://` URLs. Without that permission, ResearchLens offers the browser's normal local file picker instead. Local PDF parsing and figure extraction remain on the user's device.

Translation sessions and annotations are stored locally. An optional user-authorized directory can hold restorable JSON cache copies. API keys remain in extension storage. See [PRIVACY.md](PRIVACY.md) for the complete policy.

Under Settings → Document cache, review estimated usage and select **Clear all caches** to remove saved translations, annotations, reading positions, temporary PDFs and cache copies in the currently authorized directory. Reopen active documents to resume saving. Original PDFs, API keys, glossary entries, settings and previously disconnected folders are preserved.

## Limitations

- Scanned PDFs without a text layer are not supported because this version does not include OCR.
- Some publishers block cross-origin PDF retrieval or require institutional login/human verification. Downloading the PDF and opening it locally is the most reliable fallback.
- Dynamic single-page applications may require translation to be started again after replacing their main content.
- Installation currently uses browser developer mode; the extension is not yet distributed through the Chrome Web Store or Microsoft Edge Add-ons.
- Never include real API keys, private papers, or unpublished research data in public GitHub issues.

## Development

Install Node.js 20 or newer and run:

```bash
node scripts/run-tests.mjs
```

The same test suite runs in GitHub Actions for pushes and pull requests. Contributions for scientific terminology, languages, publisher compatibility, accessibility, and OCR are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before contributing and use the private process in [SECURITY.md](SECURITY.md) for security reports.

ResearchLens Translator is released under the [MIT License](LICENSE). The bundled PDF.js license is available at `vendor/LICENSE-PDFJS`.
