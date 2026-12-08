---
version: alpha
name: 雨梦 · 朝间读物
description: MUJI 克制纸面晨报。温纸白底、墨色正文、朱砂深红唯一焦点；细线分隔、大留白、无玻璃无发光无装饰渐变。令牌源自 97 版现站 assets/css/main.css 的 :root 与深色变量（2026-12-08 本地提取）。
colors:
  primary: "#a63223"
  light:
    bg: "#f6f4ee"
    surface: "#ffffff"
    surface-2: "#eeebe2"
    ink: "#1c1e21"
    ink-2: "#484b52"
    ink-3: "#5d616a"
    line: "#e2ddd2"
    line-strong: "#cdc7b9"
    accent: "#a63223"
    accent-soft: "#f7eae7"
    link: "#4c4942"
    link-underline: "#b5ae9f"
    link-inline-underline: "#877a66"
    mint: "#2c6b5b"
    mint-soft: "#e7f2ef"
    gold: "#8a640f"
    gold-soft: "#f5edd7"
    blue: "#224f77"
    blue-soft: "#e9eff5"
    green: "#2c693f"
    wx-track: "#ebe6db"
    wx-zero: "#9c9586"
    wx-cold: "#4a6f8f"
    wx-cool: "#4d8076"
    wx-mild: "#b38334"
    wx-warm: "#b5543c"
  dark:
    bg: "#131417"
    surface: "#1b1d21"
    surface-2: "#23262c"
    ink: "#eae6de"
    ink-2: "#b8bbc3"
    ink-3: "#989da8"
    line: "#2c2f37"
    line-strong: "#3d414c"
    accent: "#df6c55"
    accent-soft: "#33221e"
    link: "#c2beb5"
    link-underline: "#5e626e"
    link-inline-underline: "#8f96a6"
    mint: "#68a895"
    mint-soft: "#1c2c28"
    gold: "#d4ad4e"
    gold-soft: "#2d281a"
    blue: "#7fa9cf"
    blue-soft: "#1c2633"
    green: "#79b889"
    seal: "#b93b2a"
    wx-track: "#262930"
    wx-zero: "#6e7380"
    wx-cold: "#6b95b8"
    wx-cool: "#68a895"
    wx-mild: "#cfa255"
    wx-warm: "#d9775f"
typography:
  masthead:
    fontFamily: "Yumeng Serif, Noto Serif SC, Songti SC, serif"
    fontSize: 34px
    fontWeight: 900
    lineHeight: 1.2
    letterSpacing: 0.08em
  headline:
    fontFamily: "Yumeng Serif, Noto Serif SC, Songti SC, serif"
    fontSize: 24px
    fontWeight: 900
    lineHeight: 1.35
    letterSpacing: 0.04em
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, PingFang SC, Hiragino Sans GB, Microsoft YaHei, sans-serif"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.85
  body-serif:
    fontFamily: "Yumeng Serif, Noto Serif SC, Songti SC, serif"
    fontSize: 16.5px
    fontWeight: 400
    lineHeight: 1.85
  caption:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, PingFang SC, Microsoft YaHei, sans-serif"
    fontSize: 12.5px
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, PingFang SC, Microsoft YaHei, sans-serif"
    fontSize: 11px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.12em
  mono:
    fontFamily: "ui-monospace, SF Mono, Menlo, Consolas, monospace"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.55
rounded:
  sm: 6px
  md: 10px
  pill: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  xxl: 28px
  section: 40px
  touch: 44px
  tabs-h: 59px
  rail-w: 224px
  read-w: 820px
  shell-w: 1160px
components:
  page:
    backgroundColor: "{colors.light.bg}"
    textColor: "{colors.light.ink}"
    typography: "{typography.body}"
  page-dark:
    backgroundColor: "{colors.dark.bg}"
    textColor: "{colors.dark.ink}"
    typography: "{typography.body}"
  card:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.ink}"
    rounded: "{rounded.md}"
    padding: 16px
  card-dark:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.ink}"
    rounded: "{rounded.md}"
    padding: 16px
  card-muted:
    backgroundColor: "{colors.light.surface-2}"
    textColor: "{colors.light.ink-2}"
    rounded: "{rounded.sm}"
    padding: 12px
  meta-text:
    backgroundColor: "{colors.light.bg}"
    textColor: "{colors.light.ink-3}"
    typography: "{typography.caption}"
  meta-text-dark:
    backgroundColor: "{colors.dark.bg}"
    textColor: "{colors.dark.ink-3}"
    typography: "{typography.caption}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#ffffff"
    rounded: "{rounded.sm}"
    padding: 12px
    height: 44px
  seal-dark:
    backgroundColor: "{colors.dark.seal}"
    textColor: "#ffffff"
    rounded: "{rounded.sm}"
    padding: 8px
  badge-accent:
    backgroundColor: "{colors.light.accent-soft}"
    textColor: "{colors.light.accent}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 8px
  badge-accent-dark:
    backgroundColor: "{colors.dark.accent-soft}"
    textColor: "{colors.dark.accent}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: 8px
  nav-focus:
    backgroundColor: "{colors.light.mint-soft}"
    textColor: "{colors.light.mint}"
    rounded: "{rounded.pill}"
    padding: 8px
  nav-focus-dark:
    backgroundColor: "{colors.dark.mint-soft}"
    textColor: "{colors.dark.mint}"
    rounded: "{rounded.pill}"
    padding: 8px
  callout-gold:
    backgroundColor: "{colors.light.gold-soft}"
    textColor: "{colors.light.ink}"
    rounded: "{rounded.sm}"
    padding: 12px
  callout-blue:
    backgroundColor: "{colors.light.blue-soft}"
    textColor: "{colors.light.blue}"
    rounded: "{rounded.sm}"
    padding: 12px
  callout-green:
    backgroundColor: "{colors.light.bg}"
    textColor: "{colors.light.green}"
    rounded: "{rounded.sm}"
    padding: 12px
  link-text:
    backgroundColor: "{colors.light.bg}"
    textColor: "{colors.light.link}"
    typography: "{typography.body}"
  link-text-dark:
    backgroundColor: "{colors.dark.bg}"
    textColor: "{colors.dark.link}"
    typography: "{typography.body}"
---

## Overview

一本晨间纸刊，不是科技产品页。读者第一眼要分清栏目、卡片、段落：界限靠细线和留白，不靠色块堆叠。布局不紧凑，宁可长一点也不能挤。所有新组件先问：它帮读者读得更快、更清吗？不能就不要。

## Colors

浅色是温纸白 `#f6f4ee` 配墨 `#1c1e21`（15.19:1），深色是深炭 `#131417` 配暖白 `#eae6de`（14.80:1），两套同名令牌一一对应，改一处必须两套一起核对。朱砂深红是唯一主焦点，只给栏号徽章、导语左竖线、站内互引、号外与精选特刊入口；正文链接用暖中性墨色加下划线（括号来源 1px 淡下划线、正文外链 1.5px 清晰下划线），绝不把链接刷红。`mint` 只管导航聚焦、进度与交互态；`gold`、`blue`、`green` 是语义辅助色（金句/天文、信息、涨跌与成功态），面积必须小。五城温差带 `wx-*` 是数据填充色，永不作文字色。CSS 里的 `--up/--down`（同 accent/green）、`--link-hover/--link-hover-underline`（同 ink/accent）是别名，不重复进令牌；深色 `seal #b93b2a` 是印章底色硬编码值。浅色 `gold`（`#8a640f`）在纸面底 `#f6f4ee` 对比度 4.88:1、浅金底 `#f5edd7` 对比度 4.60:1，均已达 WCAG AA 4.5:1，仍仅作小面积语义点缀使用。

## Typography

标题与文学性正文用本地子集衬线 Yumeng Serif（零 CDN、font-display swap，400 与 700–900 两档），界面与数据正文用系统无衬线，等宽只给数字、日期、代码感元信息。正文 15px/1.85 是阅读基线，不得为了塞内容缩小字号或压行高；元信息最小 11px 且只给标签类短文本。字重对比做层级，不靠颜色和字号爆炸。

## Layout

桌面壳宽 1160px、阅读栏 820px、目录轨 224px；断点以 860px（单栏切换）与 640px（手机表格堆叠卡）为主，1280px 以上宽屏布局。手机 360/390/412px 零横滚是硬线：表格堆叠成卡、目录横滑带双侧渐隐、触控热区不小于 44px。间距只用 4/8/12/16/24/28/40 阶梯，栏目之间留足呼吸，禁止把卡片贴满。

## Elevation & Depth

纸面没有悬浮感：阴影只用极淡两档（静止与 hover），靠 1px `--line` 分隔线和底色差分层。禁止玻璃拟态、发光、霓虹、装饰渐变；`linear-gradient` 只许作目录边缘渐隐遮罩这类功能性用途。

## Shapes

圆角只有三档：6px 小件、10px 卡片、999px 胶囊（仅短标签，胶囊包多行长文会漏字，长文高亮改块级 6px 圆角加内边距）。边框 1px 细线，强调边框用 line-strong，不用粗描边抢焦点。

## Motion

动效只服务定位与反馈：140–180ms ease，进度条、目录居中、折叠展开。必须尊重 `prefers-reduced-motion`；禁止视差、弹跳、入场表演。滚动行为不得劫持页面竖向滚动。

## Components

组件令牌见上方 YAML。新增组件必须先复用现有令牌，确需新色先说明语义并给出浅/深两套值与对比度，再进本文件。数据图形必须带真实数据（如五城温差带同尺绘制、只标两端、查不到不画带不拼区间），装饰性图形一律不要；版画每期一张、三色木版画风（纸白/墨/朱砂）。

## Do's and Don'ts

Do：细线分隔、大留白、单焦点朱砂、链接去红、深浅双套同改、手机零横滚、热区 44px、对比度过 AA（正文目标 AAA）。Don't：玻璃/发光/渐变底、满屏红链接、紧凑堆叠、外部字体 CDN、装饰图表、把温差带色用作文字色、大面积使用金色、凭感觉新造色值。改版前先跑 design.md lint 与 diff，报错摘要回传，不让执行者自己试错。
