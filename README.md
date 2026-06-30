# WolfBoard 狼人殺推理板

WolfBoard 是一個輕量、手機優先的**狼人殺推理板**：快速記錄場上資訊，本地推理引擎即時算出**該投誰、怎麼說**，並給出 20 秒發言腳本。

> 它不是語音助手、不是自動代打、也不是自由畫圖工具。
> 核心互動是：**選發言者 → 把玩家點進動作區 → 引擎推理 → 看建議**。一筆重要紀錄 3 秒內完成。

---

## 產品摘要

- **9 人標準局**（3 狼 / 預言家・女巫・獵人 / 3 民）。
- **區域式記錄**：指控、懷疑、想投、保護、跳身份、報金水、報查殺、投票、出局、死亡、狼刀、女巫毒、獵人開槍。
- **本地規則推理引擎**：身份約束、發言關係、投票模式、夜晚死亡邏輯、多維度評分，全部是規則推理，**不靠隨機分數、不靠 LLM 生成**。
- **策略面板**：建議行動＋目標＋信心、三條白話理由、主要風險、不要說什麼、20 秒發言腳本。
- **手機 / iPad / 桌機**三種版型，關鍵建議永遠可見。
- **PWA**：可離線、可安裝；自動存檔、重整不丟資料。

---

## 技術棧

| 項目 | 用途 |
| --- | --- |
| React 18 + TypeScript | UI 與型別安全 |
| Vite 5 | 開發 / 打包 |
| Zustand 4 | 狀態管理（事件日誌為單一真相來源） |
| Tailwind CSS 3 | 樣式 / 響應式版型 |
| GSAP 3 + @gsap/react | 動畫（`useGSAP`、scoped refs、自動清理） |
| vite-plugin-pwa | Service Worker / manifest |
| tsx + jsdom | 引擎 / 整合 / 渲染測試 |

---

## 安裝與執行

```bash
cd /d D:\Desktop\App\WolfBoard
npm install
npm run dev      # 開發伺服器 (預設 http://localhost:5173)
npm run build    # 產出正式版到 dist/
npm run preview  # 預覽正式版
```

其他指令：

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npm test            # 引擎 + 狀態流程 + 渲染煙霧測試（含關鍵情境）
npm run bench       # 引擎基準：320 場隨機局 + 7 黃金情境 + 硬門檻
```

---

## 部署（純前端，免後端）

WolfBoard 是 **100% 前端靜態 SPA**：推理引擎在瀏覽器本地運算、狀態存在 localStorage、PWA 只是 Service Worker。**不需要任何後端 / 資料庫**，可直接放在任何靜態托管（GitHub Pages / Netlify / Vercel / Cloudflare Pages）。

### GitHub Pages（已內建自動部署）

1. 建一個**名為 `WolfBoard`** 的 GitHub repo（名稱要和 `vite.config.ts` 的 `base: '/WolfBoard/'` 一致；若用別的 repo 名，改這個 base 即可）。
2. 推上去：
   ```bash
   cd /d D:\Desktop\App\WolfBoard
   git init && git add -A && git commit -m "WolfBoard MVP"
   git branch -M main
   git remote add origin https://github.com/<你的帳號>/WolfBoard.git
   git push -u origin main
   ```
3. 在 GitHub repo → **Settings → Pages → Build and deployment → Source** 選 **GitHub Actions**。
4. `.github/workflows/deploy-pages.yml` 會自動 typecheck / lint / test / build（用 `GITHUB_PAGES=true` 套上子路徑）並發布。
5. 網址：`https://<你的帳號>.github.io/WolfBoard/`

> 本機預覽子路徑版本：`GITHUB_PAGES=true npm run build && npm run preview`

### 根網域托管（Netlify / Vercel / Cloudflare Pages）

直接 `npm run build`（base = `/`），把 `dist/` 當輸出目錄即可，不需 `GITHUB_PAGES`。SPA 只有單一路由，無需 404 fallback。

---

## 專案結構

```
D:\Desktop\App\WolfBoard
├─ public/                 # icon.svg / favicon.svg（PWA 資產）
├─ src/
│  ├─ animations/          # GSAP 設定、useGSAP hooks、Reveal、動畫開關
│  ├─ components/          # PlayerCard、ActionPanel、Timeline、StrategyPanel…
│  │  └─ views/            # VotingView、NightView、ReviewView
│  ├─ data/                # 場板設定、角色 / 動作 / 介面中文標籤
│  ├─ engine/              # 推理引擎（derive → score → recommend）+ 測試
│  ├─ pages/               # SetupPage、GamePage（響應式外殼）
│  ├─ store/               # Zustand store、記錄 hook、整合測試
│  ├─ styles/              # Tailwind 入口 + 全域樣式
│  ├─ types/               # 全部 TypeScript 型別
│  └─ __smoke__/           # 客戶端渲染煙霧測試（jsdom）
├─ docs/                   # 引擎 / 情境 / 版型說明
├─ index.html
└─ package.json
```

---

## 功能列表

**準備頁（Setup）**：固定 9 人、選場板、我的座號、我的身份、狼隊友（僅狼人顯示）、規則開關、開始遊戲。

**主遊戲頁（Game）**：當前天數 / 階段、我的座號與身份、即時建議、3×3 玩家格、發言者選擇、區域式動作面板、事件時間軸、策略面板、撤銷、自動存檔 / 開新局。

**投票頁**：記錄誰投誰、棄票、票數統計、出局結算、推薦投票目標。

**夜晚頁**：狼（建議刀口、標記狼刀、誰不能刀、誰留作踩點）、女巫（救 / 毒紀錄、毒人風險警告）、獵人（開槍紀錄、被毒不能開槍規則提示）。

**覆盤頁**：完整時間軸、玩家狀態、關鍵時刻、最終分析摘要。

**規則開關**：暗牌、平安夜、單死 / 雙死、女巫救 / 毒、獵人開槍、預言家金水 / 查殺、對跳預言家 / 對跳神、放逐投票、狼自刀、女巫首夜自救、獵人被毒能否開槍。

---

## 推理引擎概觀（Level 2.5 — 約束 + 假設世界 + 行動評估 + 證據綁定）

引擎不是分數加權表，而是**約束感知的假設世界引擎**，純函式、不含隨機數、**資訊不足時保守不亂帶票、且每句發言都對應事件**。

```
GameState
  ─ deriveFacts() ───────▶ DerivedFacts（純由事件得出的結構化事實）
  ─ computePosterior() ──▶ Posterior（枚舉所有與「我已知 + 場板組成」一致的可能世界，
                             以硬約束過濾、軟機率加權 → 每位玩家的疑狼/角色機率）
  ─ evaluateActions() ───▶ ActionEval[] + Decision（保守的行動評估，沒料就 WAIT）
  ─ buildSpeech() ───────▶ GroundedLine[]（每句 fact 都綁定一個 GameEvent，否則刪掉）
  ─ buildCards() ────────▶ CardView[]（一眼可讀的玩家卡）
                          ▶ AnalysisResult
```

- **Layer 1 約束**（`derive.ts` + `constraints.ts`）：跳身份 / 對跳、查驗一致性、太多神、自相矛盾的查驗、票型與存活一致性 → 列出矛盾與「還缺什麼資訊」。
- **Layer 2 假設世界**（`worlds.ts`）：枚舉與我已知一致的角色分配；**硬約束**＝真預言家自己報的查驗必須成立；**軟機率**＝好人幾乎不會假跳神（重罰）、狼假跳神正常、狼刀的人多半是好人。正規化後得到每位玩家的疑狼機率（信心值即由此校準）。
- **Layer 3 行動評估**（`actions.ts`）：對每個候選行動算「益處 / 風險 / 假設 / 什麼會改變判斷 / 是否太早」；**沒有可行動證據時一律 WAIT**，不會只因為某人沒跳身份就把他推出去。
- **Layer 4 證據綁定發言**（`speech.ts`）：每句 `fact` 都附上對應事件，`auditSpeech()` 會獨立稽核；找不到事件的句子直接不產生 → **幻覺率 0%**。

主畫面只給一行建議與白話理由；可能世界、行動評估、發言依據（每句對應哪筆紀錄）收在「展開進階分析」。

詳見 [`docs/ENGINE.md`](docs/ENGINE.md)。

### 引擎基準（`npm run bench`，320 場隨機局 + 7 個黃金情境）

| 指標 | 結果 | 門檻 |
| --- | --- | --- |
| 發言幻覺率（無證據的事實句） | **0.0%**（0 / 3638 快照） | 0% |
| 低資訊強迫投票率 | **0.0%**（762 個低資訊狀態，0 次硬投） | 0% |
| 無效建議（投死人 / 自己 / 狼隊友 / 金水） | **0.0%**（1292 次投票建議） | 0% |
| 矛盾偵測率 | **100%** | 100% |
| 終局三人關鍵情境 | **100%** | 100% |
| 黃金情境 | **7 / 7** | 100% |
| 建議穩定度（加無關事件不翻盤） | **100%** | — |
| 好人投票校準 | 信心 0.73 vs 命中 62.7%（隨機基線 ≈ 37.5%） | — |
| 一輪 9 人投票 / 單筆紀錄 | **10 點 / 2 點** | ≤18 / ≤2 |

---

## GSAP 動畫概觀

所有動畫透過 `@gsap/react` 的 `useGSAP` 實作，使用 scoped refs，**自動在卸載時清理**；只動 `transform` / `opacity`（含 `autoAlpha`），避免動 width/height/top/left。

| 動畫 | 位置 | 說明 |
| --- | --- | --- |
| 卡片選取脈衝 | `PlayerCard` | 輕微放大回彈 + 高亮邊框 |
| 動作區放置回饋 | `ActionPanel` | 區域發光、token 收進區域 |
| 分析面板更新 | `StrategyPanel` | 舊建議淡出、新建議滑入、目標數字暖色高亮 |
| 風險警告 | `StrategyPanel` | 單次輕微震動 + 紅色風險條（不循環） |
| 時間軸新事件 | `Timeline` / `Reveal` | 淡入滑入，撤銷鍵就在面板上 |

**省電模式 / 減少動態**：`useMotionEnabled()` 同時尊重使用者的「省電模式」開關與系統 `prefers-reduced-motion`；關閉時所有 GSAP tween 直接略過，CSS 也以 `.perf-mode` 與媒體查詢停用過場。動畫不會阻擋互動。

詳見 [`docs/UX.md`](docs/UX.md)。

---

## 本地儲存行為

- 使用 Zustand `persist`（localStorage，key：`wolfboard:game`）。
- **自動存檔**：每次操作後立即寫入。
- **重整還原**：重新整理後從 localStorage 還原整局並重算分析。
- **單一真相來源**：玩家存活 / 跳身份等狀態都由**事件日誌重播**得出，所以撤銷、刪除單筆事件都能正確復原（例如刪掉死亡事件 → 該玩家復活）。
- **開新局**：清除目前這局並回到準備頁（破壞性操作會先確認）。

---

## 已知限制

- 僅支援 9 人標準局（型別與引擎已為擴充預留，但 UI 尚未開放其他場板）。
- 引擎是約束感知的假設世界推理（Level 2.5）：保守、不造假、機率校準，但仍非完美自我對弈（Level 4）；複雜多對跳/深層心理戰只給方向與機率，不保證最優。
- 行為先驗（誰踩誰）刻意給很低權重，避免單一指控帶風向；因此「靠站隊抓狼」較慢、較依賴查驗與對跳等硬資訊。
- 投票為單輪計票；平票時提示需 PK / 加票，但不自動跑 PK 流程。
- 夜晚死亡需手動標記（狼刀 / 毒 / 槍），引擎不自動結算當晚死亡。
- 中文介面（繁體）；未做多語系。
- PWA 圖示使用 SVG（部分舊裝置偏好 PNG，但不影響安裝 / 執行）。

---

## 測試清單

自動化（`npm test`）：

- ✅ 引擎 25 項：**關鍵終局情境（投 9）**、查殺帶票、對跳偵測、**假預言家不採信**、**死人發言不算數**、**低資訊不亂投**、開局不定票。
- ✅ 狀態流程 14 項：開局、推進到終局三人、終局建議投 9、撤銷、刪除事件復活、發言者死亡自動清除、原子化投票、重置、存檔。
- ✅ 客戶端渲染煙霧：Setup / 白天板 / 投票 / 夜晚 / 時間軸皆渲染，建議「建議投 9」與玩家卡（跳獵 / 踩我 / 被踩）實際出現在畫面。

引擎基準（`npm run bench`）：320 場隨機局 + 7 個黃金情境，硬門檻全過（見上表）。

手動 UX 驗證（建議在瀏覽器 DevTools 切換尺寸）：

| 視窗 | 檢查 |
| --- | --- |
| 390×844（手機） | 單手可用、觸控目標大、文字不溢出、建議列永遠可見、3 秒內記一筆 |
| 768×1024（iPad） | 三欄：左玩家 / 發言序 / 時間軸，中記錄板，右建議 |
| 1440×900（桌機） | 同 iPad，更寬鬆、時間軸更密 |

通用：玩家卡可點、動作可記錄、時間軸更新、撤銷有效、建議更新、重整還原、關鍵情境正確、動畫不擋互動、省電 / 減動有效。

---

## 關鍵情境說明（產品最重要時刻）

**局面**：終局只剩 7、8、9；我是 8 號、身份狼人；7 跳獵人並想投 9；9 指控 8；沒有人對跳獵人。

**期望輸出**（已在 `npm test` 驗證）：

```
建議：投 9
理由：
  1. 7 跳獵，沒人對跳
  2. 7 願意投 9，可以拉票
  3. 9 沒身份，還在踩你
不要說：不要再硬打 7 是假獵人
發言：7 拍獵我先放，前面懷疑你是看節奏，我不硬出獵人。9 一直踩我卻說不清楚我哪裡像狼，這票我改投 9。
```

**為什麼**：身為狼，硬打一個**無對跳的可信獵人**既贏不了又怕開槍；正確做法是**放掉 7、順他的票把火力集中到沒身份又在踩我的 9**。引擎據此把 7 的可信神身份視為高保護 / 高風險而降權，把 9 的「踩我 + 沒身份 + 別人也想投」加權，於是推出投 9。若此情境失敗，產品即不合格——因此它同時是引擎與狀態流程的測試案例。

---

## 授權

MVP 範例專案，可自由用於學習與遊戲輔助。
