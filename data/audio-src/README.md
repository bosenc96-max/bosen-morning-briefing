# 口播源文本归档（data/audio-src）

每期口播音频 `assets/audio/NNN.mp3` 的源文本存这里，一期一文件：`NNN.txt`
（三位数期号，与 mp3 同号）。2026-12-22 建档，此前源文本散落在工作区各处。

## 源文本规矩（生成前必读）

- 源文本只能含要读出口的字。锁读音只许同音字替换（如刊名「朝」写「昭」锁
  zhāo），绝不加注解句——注解会被整句读出口（043 教训）。
- 单人主持、语速 92、约 2 分钟；数字与专名写成要读的样子。
- 生成后逐字听核：开头刊名读音 + 全部数字、专名，不对重做、不推。
- 新期流程：源文本先落 `data/audio-src/NNN.txt`，再生成 mp3 进
  `assets/audio/NNN.mp3`，再在 `data/audio-manifest.json` 补条目
  （`duration` 为 build 与播放器消费字段，`durationSec` 与之等值，
  `bytes` 为 mp3 实测字节；时长用 ffprobe 实测后四舍五入到 0.1 秒）。

## 听核记录格式

听核结论记在本文件下方「听核记录」一节，一期一行：

```
- NNN（YYYY-MM-DD）：听核人；刊名读音 OK/重做；数字专名逐项核对结果；语速；结论（通过/重做 vN）
```

转写稿（如有）不进本目录，听核记录里注明存放位置即可。

## 溯源与缺口（2026-12-22 建档时核对）

- 001–038：取 backfill 的 `issue-NNN-source-v2.txt`（v2 为补录定版源；
  其中 001–009、011–018、027、028 的上线 mp3 与 backfill 的
  `issue-NNN-small.mp3` md5 一致，其余各期 small 版缺失、无法逐字比对，
  按 v2 归档）。
- 039：`issue-039-lemon-script.txt`（上线 mp3 时长与 lemon-tts 版一致，
  字节为重编码版）。
- 040：`issue-040-voiceover-source-v3.txt`（上线 mp3 与 v3-small md5 一致；
  工作区根的 `040-kou-bo-source.txt` 是更早的稿，未采用）。
- 041：缺。上线 mp3 与 backfill 的 `issue-041-lemon-tts-v3.mp3` md5 一致，
  但对应源文本未找到，待补。
- 042：取与上线 mp3 同目录的 `042-voiceover-source.txt`。注意：上线版
  160.7 秒，与重做目录里 v2/v3/v4（146.2/125.9/125.7 秒）都对不上，
  且此源文本含「朝，读作朝阳的朝」注解句——上线版到底读的哪一稿，
  建档时无转写证据，待听核/转写确认后更正本条。
- 043：`043-voiceover-source-v3.txt`（上线 mp3 与 043-voiceover-v3.mp3
  md5 一致）。
- 044：check044 的 `044-voiceover-v2-source.txt`（上线 mp3 与
  044-voiceover-v2.mp3 md5 一致；v1 源在 hidden_files，未采用）。
- 045–052：hidden_files 的 `NNN-voiceover-source.txt`（048 与
  proactivity 的 v2 副本 md5 一致）。

## 听核记录

- 044：转写稿在工作区 check044/transcript044v2/（建档时查到，未逐字复核）。
- 049、051：转写稿在 goals hidden_files（049/051-voiceover-transcript.txt）。
- 其余各期听核记录待补；新期起按上格式逐期记。
