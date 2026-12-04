# 一个真实案例：Pulse 习惯追踪仪表盘

这不是一个"故意做坏"的样本。`before/` 是一个**普通的、agent 生成的 SaaS 界面**——每一处问题都是这类界面里最常见的那种，看起来完全合理。

```bash
cd <repo>
node scripts/loupe.mjs review --name "Pulse" --src examples/pulse/before --pairs examples/pulse/pairs.before.txt --md --pack web
```

## 修复前后，数字自己会说话

| | before | after |
| --- | --- | --- |
| 对比度 | **5/12 通过** | **12/12 通过** |
| 源码模式命中 | **17 处 / 10 条规则** | **2 处 / 1 条规则**（见下文） |

## 对比度：7 组失败，有两组只差一点点

| 前景 | 背景 | 字号 | 比值 | 要求 | 结果 |
| --- | --- | --- | --- | --- | --- |
| `#6b7280` | `#111827` | 11 | 3.67:1 | 4.5:1 | FAIL，差 0.83 |
| `#ffffff` | `#6366f1` | 12 | **4.47:1** | 4.5:1 | FAIL，**差 0.03** |
| `#ffffff` | `#a3e635` | 14 bold | **1.51:1** | 3:1 | FAIL，差 1.49 |
| `#9ca3af` | `#f3f4f6` | 11 | 2.31:1 | 4.5:1 | FAIL，差 2.19 |
| `#9ca3af` | `#f3f4f6` | 12 | 2.31:1 | 4.5:1 | FAIL，差 2.19 |
| `#6b7280` | `#f3f4f6` | 14 | **4.39:1** | 4.5:1 | FAIL，**差 0.11** |
| `#9ca3af` | `#ffffff` | 14 | 2.54:1 | 4.5:1 | FAIL，差 1.96 |

**这就是"测量"的价值。** 4.47 和 4.39 用肉眼是绝对看不出来的，但它们是失败——而且是最容易被交付出去的那种失败。

## 源码扫描：17 → 2

| 规则 | 权重 | before | after |
| --- | --- | --- | --- |
| `placeholder-as-label` | 3 | 3 | 0 |
| `focus-ring-removed` | 3 | 1 | 0 |
| `reduced-motion-missing` | 3 | 1 | 0 |
| `hero-gradient` | 2 | 3 | 0 |
| `palette-acid-accent` | 2 | 2 | **2** |
| `gradient-text` | 2 | 2 | 0 |
| `emoji-as-icon` | 2 | 1 | 0 |
| `fixed-width-layout` | 2 | 1 | 0 |
| `transition-all` | 1 | 1 | 0 |
| `shadow-border-radius` | 1 | 1 | 0 |

### 剩下那 2 条是故意的

`palette-acid-accent` 仍在命中，因为 `after/styles.css` 里保留了 `--brand: #a3e635`。

这是**正确的行为**：扫描器给的是一条**线索**，不是判决。酸绿在这里是一个被决定的、有理由的品牌色（品牌色本来就该出现在主操作上），所以它是规则命中、但不是缺陷。文档从头到尾都在说这件事：

> 一条命中只是线索，不是结论。打开文件确认它渲染出什么，再判定。

一个会把这种情况自动"修掉"的扫描器，会毁掉这个设计。

## 修复版做对了什么

不是把颜色调深一点点，而是**每一处都换成了有理由的决定**：

- **渐变 hero** → 为什么服务：真实的"本周 5/7 天"，带单位。原本那个 `10x faster` 是编的。
- **`#a3e635` 上的白字（1.51:1）** → 深绿 `#3f6212`（4.69:1）。同一个品牌色，可读的字。
- **placeholder 当标签** → 每个字段一个真标签，placeholder 变成示例值。
- **`outline: none`** → `:focus-visible` + 2px 可见轮廓。
- **01/02/03 编号** → 内容本来没有顺序，所以是三个平级条目。
- **三个裸 `<button><svg/></button>`** → `aria-label`。
- **`width: 390px`** → 流式布局 + `max-width`。
- **border + shadow + radius 三重分割** → 只留 border。
- **`transition: all`** → 只过渡真正变化的属性。
- **`Trusted by thousands. 99.9% uptime.`** → 换成应用真的知道的事实。
- **`prefers-reduced-motion` / `prefers-contrast` / `forced-colors`** → 三个分支都补上。

## 一个副产品：这次演示抓出了引擎自己的两个 bug

演示不是走过场。跑它的过程里发现了两个真问题，都已修：

1. **配对文件里写 `ui` 标志时，它被塞进了 `weight` 位置**，导致一个控件边界被当成 0pt 正文来评分。解析已改为顺序无关。
2. **`loupe_doc("specs/fluent")` 和 `loupe_doc("design-tokens")` 直接失败**，而文档明确承诺这些写法合法。`resolveReference()` 已重写。

这两个都进了回归测试（`node scripts/test.mjs`，48 项），所以不会再犯。
