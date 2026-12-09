# 灰姑娘：夾腳拖事件 — 網頁短片

單一檔案 `index.html`（HTML／CSS／JS 全部內嵌），16:9 舞台，會自己演出來。
線上：<https://augus1217.github.io/cinderella-wrong-set-film/>

全片 4:34 ＝ 劇本 2:34 ＋ 兩支舞各 60 秒。

## 怎麼看

- 打開 `index.html`（或線上網址）→ 點「播放」。
- 控制列：播放／暫停（空白鍵）、重新播放、時間軸拖曳、字幕開關、0.5x／1x／1.5x。
- 網址加 `#t=75` 直接跳到第 75 秒；加 `&shot=1` 隱藏開場畫面（截圖用）。

## 聲音

`audio/` 內 50 個 MP3（24 kHz 單聲道，64 kbps），由 Gemini 3.8 Flash TTS 生成。
原始 WAV 保留在 `audio_wav_backup/`（要重新剪輯或壓縮時用）。
全部存在時不需要瀏覽器語音引擎（Linux 上的 Brave 沒有）。

| 角色 | 音色 | 角色 | 音色 |
|---|---|---|---|
| 旁白 | Neno | 王子 | Kira |
| 繼爸 | Cruz | 侍衛甲 | Daro |
| 大姊 | Mako | 侍衛乙 | Gero |
| 二姊 | Cleo | 小紅帽 | Nika |
| 仙女教母 | Enzo | 大野狼 | Riko |
| 跟班 | Daro | 灰姑娘 | Lumi |

`V12`「舞會開始！」是王子＋灰姑娘雙層混音，分軌在 `audio/_parts/`。

## 我要改東西的時候

### 換／補音檔

1. 檔案丟進 `audio/`，檔名 `<ID>.mp3`（N01…N22、V01…V28）。
   副檔名在 `index.html` 的 `AUDIO_EXT` 設定。
2. 確認 ID 在 `index.html` 的 `AUDIO_FILES` 清單裡。
3. 跑 `python3 tools/measure_audio.py`，把印出的 `AUDIO_DUR` 表貼回去（對齊要用實測長度）。

### 放跳舞影片

```js
const CONFIG = {
  dance: {
    D1: { video: "dance/group.mp4", dur: 60 },   // 填路徑就播影片，dur 改成實際秒數
    D2: { video: "dance/all.mp4",   dur: 60 }
  }
}
```

留 `null` 就是預設的彩色燈光＋音符。

### 調整某一幕的節奏

只改 `TIMELINE` 陣列，不用碰動畫程式：

| 欄位 | 意思 |
|---|---|
| `t` | 劇本時間 `"mm:ss"`，可寫小數 `"0:07.6"` |
| `mv` | 這次位移走多久（秒） |
| `loopDur` | 這個循環動作持續多久 |
| `blend` | 姿勢轉換的過渡時間 |
| `allowOverlap` | 台詞允許疊在前一句上（預設 false，會等前面講完） |

### 音訊對齊

`alignAudio()` 依 `AUDIO_DUR` 的實測長度自動排程：講話期間後面的台詞一律等它講完，
所以動畫會等聲音，不會相衝。`ALIGN.gap` 是兩句之間至少留的秒數（預設 0.12）。

目前 49 句、0 重疊、26 句被順延。

### 加角色／造型

- `CAST`：名稱、字幕顏色、縮放。
- `STYLE`：造型（`body` / `head` / `back` / `arm` 四段 SVG 字串）。
- `POSES`：姿勢（手臂、腿、傾斜、表情）。
- `LOOPS`：循環動作（睡覺、掃地、扭腰、跳舞…）。

## 專案結構

```
index.html            整部片（唯一需要的檔案）
audio/                50 個 WAV 語音
audio/_parts/         V12 混音分軌
tools/measure_audio.py  量音檔長度，產生 AUDIO_DUR 表
```

## 待辦

- **V28 缺「石」字**：目前 `audio/V28.mp3` 唸成「蔣介」，少了一個字。
  劇本是諧音梗「講解時 → 蔣介石」，少這個字梗就成立不了。
  修法：AI Studio 用完整寫法「啊？蔣？」重新生成（音色 Daro），
  轉 MP3 後覆蓋 `audio/V28.mp3`，再跑 `python3 tools/measure_audio.py` 更新 `AUDIO_DUR`。
  註：linaugus499 帳號每日額度已用盡，需切到 imdorami 帳號。
- 音效 S01–S22 仍是 Web Audio 合成音，可換成真錄音（`AUDIO` 表填 `src`）。
