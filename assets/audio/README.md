# 晨间口播音频目录（assets/audio）

本目录存放各期「雨梦 · 朝间读物」的口播音频文件。

## 命名规范

- 按三位数期号命名：`001.mp3`、`002.mp3`、……、`009.mp3`、`010.mp3`……
- 也支持 `.m4a`、`.ogg`、`.opus` 等浏览器原生 `<audio>` 格式，只需在 `data/audio-manifest.json` 中填写对应相对路径即可。

## 新增一期口播（两步完成，无需改 JS/CSS/HTML）

1. 将音频文件放入本目录，例如 `assets/audio/010.mp3`。
2. 在 `data/audio-manifest.json` 的 `episodes` 中追加一行（`date` 与 `title` 可省略，构建时会自动从 `build-meta/extract-manifest.json` 补齐）：

```json
"010": { "src": "assets/audio/010.mp3" }
```

3. 运行 `node scripts/build.mjs` 重新构建即可自动生效（对应期次页启用完整播放器，往期藏卷自动显示「口播」标签，无音频期次的引导范围也会自动更新）。
