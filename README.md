# Loupe

**一面给设计用的放大镜。** 珠宝匠用 loupe 看清每一颗宝石的切工；这个 skill 用同样的方式看清一个界面。

Loupe 是一个给 AI agent 用的设计审查工具。它不靠"感觉好看"，而是**先确定以哪个规范为准**，再**用数字说话**，最后给每条结论标注**出处**。

它同时提供两种形态，共用同一个引擎：

| 形态 | 入口 | 适合 |
| --- | --- | --- |
| **DSH 原生插件** | `dsh/` | DeepSeek Harness 里直接用，5 个 tool 挂在对话中 |
| **通用 skill** | `SKILL.md` | Claude Code / Codex / Cursor / Antigravity 等任何读 skills 的 agent |

---

## 它在判断之前，先决定三件事

### 一、哪个规范说了算

底部标签栏在 iOS 上是对的，在桌面网页上是错的。把 Material 的导航栏搬到 iOS 上是**缺陷，不是合规**。

Loupe 先做这个判断，再写任何结论：

| 你的构建 | 生效的规范 | 参考文件 |
| --- | --- | --- |
| iPhone / iPad / Mac，或要发布到这些平台 | Apple HIG | `references/hig/` 124 页 |
| Android / Compose / 遵循 Material 的 Flutter | Material 3 | `references/specs/material-3.md` |
| Windows 桌面：WinUI / WPF / Electron on Windows | Microsoft Fluent | `references/specs/fluent.md` |
| 网页，或没有厂商规范的技术栈 | WCAG 2.2 底线 | `references/specs/web-baseline.md` |
| 一套代码同时上多平台 | 每个平台各自的规范，逐组件判断 | 两套都读，并说明分歧处 |

**这是整个生态里最大的空白。** Apple HIG 有十几个 skill，Material 3 有好几个，WCAG 有专门的审计 skill，而 **Fluent 几乎没有**——所以 agent 给出的 Windows 建议，通常是穿了 Windows 外衣的 Apple 规范，或者忽略系统 shell 的网页习惯。

### 二、用数字，不用形容词

```bash
node scripts/loupe.mjs contrast "#999999" "#ffffff" --size 17
#   #999999 on #ffffff  ->  2.85:1  FAIL  (needs 4.5:1; 17 pt is body text)
#   short by 1.65 - darken the text or move the surface

node scripts/loupe.mjs contrast "#595959" "#ffffff"
#   #595959 on #ffffff  ->  7.0:1  PASS  (needs 4.5:1)

node scripts/loupe.mjs contrast --palette "#111827,#ffffff,#6b7280,#f3f4f6"
#   6/12 pairs pass
```

默认使用 Apple HIG 的对比度指导：17 pt 及以下 4.5:1，18 pt 及以上或粗体 3:1；这不等于 WCAG 网页合规。网页使用 `node scripts/loupe.mjs contrast "#868c96" "#fff" --pack web --size 12 --weight bold`（或 `review --pack web`），按 WCAG 2.2 SC 1.4.3：大字至少 18 pt 或 14 pt 粗体，否则 4.5:1。非文字元素（控件边界、焦点环、有含义的图标）按 WCAG SC 1.4.11 的 3:1。半透明颜色会先合成到背景上再计算，假设会被明确写出来——不会悄悄给出一个没有意义的比值。 如果计算使用小数 RGB 通道，呈现后的颜色证据保留为可解析的 `rgb(...)`，不舍入成不同的十六进制颜色。

批量 `--pairs <file>` 与综合 `review --pairs <file>` 共用同一解析器：每行 `fg bg [size] [weight] [ui]`，选项顺序不限；粗细必须是 `regular`、`normal`、`medium`、`semibold`、`bold`、`heavy` 或 `black`（不区分大小写）。支持含空格的 `rgb()` / `rgba()`。独立注释用 `# ` 开头，行尾可加 `# 注释`。输入错误会返回状态 2 并注明行号，不会静默丢掉错误行而生成通过报告。

### 三、标注出处，杜绝编造

| 标签 | 含义 | 能不能据此判定缺陷 |
| --- | --- | --- |
| `apple-hig` | Apple 在指定页面发布的 | 能 |
| `wcag` | WCAG 2.2 成功准则 | 能 |
| `platform` | Material / Fluent 发布的 | 在该平台内能 |
| `community` | 业界通用，但没有厂商发布 | **不能**，只能作为提示 |
| `judgment` | Loupe 自己的意见 | **不能**，只能作为提示 |

`community` 和 `judgment` 的结论永远不可能是 Critical。

同时，Loupe 明确列出**Apple 故意不发布的东西**，这样 agent 就不会瞎编：

- 系统颜色的 hex 值（`color.md` 明说这些值会随版本变化）
- 动效的时长与曲线
- 间距栅格、边距常数
- 圆角半径
- 阴影与层级数值
- SF Symbols 之外图标的视觉尺寸
- 任何"可访问性评分"

想要这些数字时，答案是：**Apple 没发布，所以去测量构建产物，而不是引用一个数字。**

---

## 五种形态，一个引擎

```
data/            机器可读的真值层（唯一事实源）
  tokens.json      字号下限、对比度、触点、字阶、动效、未发布清单
  rules.json       19 条 lint 规则，4 大族
  specs.json       4 套规范包、识别信号、加载预算

lib/             引擎（零依赖 ES module）
  contrast.js      WCAG 对比度
  slop.js          规则编译与扫描
  report.js        报告构建与三种渲染
  repo.js          语料解析与加载计划
  data.js          数据加载与规范识别

scripts/         两种形态共用的 CLI
  loupe.mjs        统一入口（spec / contrast / scan / doc / about / review）
  contrast.mjs     独立对比度 CLI
  slop-scan.mjs    独立扫描 CLI
  validate.mjs     自检：数据、交叉引用、插件清单、prose 一致性

dsh/             DSH 原生插件
  index.js         5 个 tool + 1 个 prompt section
  locale/en.json   显示元数据
  locale/zh.json
  icon.svg         珠宝放大镜

references/      124 页 Apple HIG + 3 套规范包 + 7 份手写指南
```

**关键设计：终端和插件不可能给出不同的答案。** 两者都 `import` 同一个 `lib/`，规则来自同一份 `data/rules.json`，对比度来自同一个 `contrastRatio()`。

---

## DSH 原生版

装好后在 DeepSeek Harness 里直接可用，五个 tool：

| Tool | 回答什么 |
| --- | --- |
| `loupe_spec` | 哪个规范生效，以及写结论前该读哪些文件 |
| `loupe_contrast` | 这对颜色的真实比值，按字号取正确阈值 |
| `loupe_scan` | 源码里哪些地方"没被决定过"，给 `path:line` |
| `loupe_doc` | 读一页指南——引用之前必须先读 |
| `loupe_about` | 它能查什么，以及它拒绝编造什么 |

安装：把 `dsh/` 拷到工作区，用 **Plugins → Add plugin** 指向该目录，或在 profile 里 `install_bundle`。

```yaml
# dsh/cordis.patch.yml
- insert:
    - id: loupe
      name: '@loupe/dsh-plugin'
      config: {}
```

插件是**只读**的：扫描和读文件都不会改动工作区。

---

## 通用版

```bash
# 任意 skills 系 agent
npx skills add cndoin/loupe

# Claude Code
git clone https://github.com/cndoin/loupe.git ~/.claude/skills/loupe

# Codex / Cursor / Antigravity：把 .cursorrules 或 GEMINI.md 放在你项目规则旁边
```

通用版触发后按 `SKILL.md` 走：先用 `references/routing-index.md` 选层级（第一层永远加载的 9 个文件 → 一套规范包 → 屏幕上出现的东西 → 按需），再测量，再写带出处的报告。

**加载预算**：典型一次审查读 14–18 个文件。超过 20 个就说明在读语料而不是在读设计，`loupe_spec` 会直接告诉你超了。

---

## 扫描器：把"看起来很模板"变成证据

19 条规则，4 大族：

| 族 | 含义 | 修法 |
| --- | --- | --- |
| **undecided default** 没被决定 | 某个值来自模板、框架默认值或模型先验 | 决定它，写下来，处处应用 |
| **borrowed personality** 借来的人格 | 属于别的产品或别的媒介的风格 | 从产品自己的世界取素材 |
| **structural dishonesty** 结构不诚实 | 装饰在暗示内容并不具备的含义 | 删掉，或者让它说真话 |
| **unfinished craft** 手艺没做完 | 最后 5% 没做 | 修那个具体的、可测的细节 |

```bash
node scripts/loupe.mjs scan src/ --min-weight 2
```

它**会跳过压缩产物和生成文件**。这条规则不是洁癖：在一个 8711 文件的真实生产代码库上，没有这条规则时报告 280 条，有了之后 107 条，正例零丢失——这是"审查者可信任的报告"和"被无视的报告"之间的区别。

一条命中只是**线索**，不是结论。打开文件确认它渲染出什么，再判定。

---

## 实测过的数字

写在 README 里的数字如果没验证过，就是另一种不做决定。这些是真实跑出来的：

| 检查 | 结果 |
| --- | --- |
| `#999` on white | 2.85:1，FAIL（4.5:1）——与 WCAG 标准值一致 |
| `#595959` on white | 7.0:1，PASS |
| `#767676` on white | 4.54:1——刚好通过 AA 的那个灰 |
| `#6b7280` on `#f3f4f6` | **4.39:1，FAIL**——最容易被忽略的那类失败 |
| 扫描器在真实代码库 | 8711 文件 / 107 条命中 / 714 个生成文件被跳过 |
| 规范识别 | swiftui→apple，compose→material，winui→fluent，tailwind→web 全对 |
| 自检 | `validate --strict` 全绿，124/124 页可达 |

---

## 自检

```bash
node scripts/test.mjs                        # 58 项回归测试
node scripts/validate.mjs --strict --routes  # 数据、交叉引用、插件清单
```

`test.mjs` 钉住的是**数字**：WCAG 的参考值（2.85 / 7.0 / 4.54 / 4.39）、四套规范各自的阈值、
固定样例的命中数（16 处 / 10 条规则）、四平台的识别结果、以及插件的五个工具契约。
任何一项漂移都会让测试失败，而不是让能力悄悄变弱。

`validate.mjs` 管的是**一致性**：文档点名了不存在的文件；某条规则在 `data/rules.json` 里有但
`slop-patterns.md` 里没写；`design-tokens.md` 缺了数据里的某个关键数字；`data/tokens.json` 引用了
不存在的页面；DSH 插件缺 icon、locale 或 detail；某个正则编译不了。

**这是这个项目能自我维持的原因。** 数据与散文之间的漂移会变成一条失败，而不是一个用户发现的 bug。

## 看效果

`examples/pulse/` 有一个完整的真实案例：一个普通的 agent 生成仪表盘，审查、修复、再测。

修复前后是对照的，数字都实测过：

| | before | after |
| --- | --- | --- |
| 对比度 | 5/12 通过 | 12/12 通过 |
| 源码命中 | 17 处 / 10 条规则 | 2 处 / 1 条规则 |

详见 [examples/pulse/README.md](examples/pulse/README.md)。

## 许可

skill 文本、手写指南、脚本：[MIT](LICENSE)。

`references/hig/` 里的指南原文版权归 Apple Inc.，从公开的 [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines) 转载用于 AI 辅助设计审查，每页顶部都有来源链接。本项目与 Apple 无关联，也未获其背书。MIT 许可不适用于该部分文本。

`references/specs/` 用自己的话概括 Material Design 与 Microsoft Fluent。Material Design 是 Google LLC 的商标，Fluent 与 Windows 是 Microsoft Corporation 的商标，均与本项目无关联。

本项目最初 fork 自 [dickwu/apple-design-skill](https://github.com/dickwu/apple-design-skill)（MIT），保留其结构：拉取管线、每页一文件的语料、五镜头、工作室立场。改动清单见 [LICENSE](LICENSE)。
