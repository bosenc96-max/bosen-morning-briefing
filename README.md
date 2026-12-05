# bosen-morning-briefing

雨梦 · 朝间读物：五城（鞍山 · 卡尔加里 · 沈阳 · 京都 · 海斯）晨间简报。
数据截至当日 11:00（北京时间），审校后于午后发布，并非 11:00 上线。

线上：https://bosenc96-max.github.io/bosen-morning-briefing/

## 结构

- `src/index.template.html` — 首页模板（`index.html` 为构建产物，勿手改）
- `assets/css/main.css`、`assets/js/parts/part-*.js` — 样式与脚本源文件（`assets/js/app.js`、`search.js` 为构建产物）
- `data/` — 期次、合集、搜索索引与更新清单（多为构建派生）
- `specials.html` / `buffett.html` / `nvidia.html` / `tutorial-antigravity.html` / `anime-archive.html` — 独立页
- `briefing-memory/` — 检查表与工作流文档

## 构建与检查

```sh
node scripts/build.mjs            # 构建 index/feed/sitemap/索引等产物
python3 -m unittest discover -s tests   # 站点质量检查器测试
python3 scripts/site_quality.py   # 静态结构检查
```

构建产物与源文件须同批提交；推送前逐文件核对线上版本，`index.html` 最后推。
回滚：以 GitHub 上一个已知良好提交为准整批恢复，勿只回滚单个产物文件（版本参数会不一致）。
