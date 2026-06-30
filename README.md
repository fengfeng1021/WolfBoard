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

## 推理引擎概觀

引擎是純函式管線，輸入 `GameState`，輸出 `AnalysisResult`：

```
GameState ──deriveFacts()──▶ DerivedFacts ──scorePlayers()──▶ Player[]（含分數/標籤）
                                              └────────────buildAnalysis()────────────▶ AnalysisResult
```

1. **deriveFacts**（`src/engine/derive.ts`）：把事件日誌整理成結構化事實——跳身份 / 對跳、預言家查驗（金水 / 查殺）、可信預言家、指控與保護關係圖、誰在踩我、當前票型、夜晚死亡、沉默玩家。
2. **scorePlayers**（`src/engine/score.ts`）：對每位玩家算出多維度分數 `wolf / town / seer / witch / hunter / pushValue / killValue / persuadeValue / dangerValue`，並產生白話標籤（查殺、金水、對跳、踩你…）。事件改變時分數即時更新。
3. **buildAnalysis**（`src/engine/recommend.ts`）：依「我的陣營 + 當前階段」給出建議：
   - **好人**：投狼味最重者，跟著查殺走，避免投金水 / 神。
   - **狼人（白天）**：把票帶到「在踩我、沒身份、別人也想投」的人；**避開無對跳的可信神（尤其獵人，怕開槍）**，把願意一起投的人當盟友。
   - **狼人（夜晚）**：優先刀預言家 > 女巫 > 強民，弱坑留作踩點。

理由 / 風險 / 禁語 / 發言腳本都由事實動態生成，主畫面只給白話版，進階推理收在「展開進階分析」。

詳見 [`docs/ENGINE.md`](docs/ENGINE.md)。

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
- 引擎是啟發式規則推理，提供「合理建議」而非保證最優；少數複雜對跳情境僅給方向。
- 投票為單輪計票；平票時提示需 PK / 加票，但不自動跑 PK 流程。
- 夜晚死亡需手動標記（狼刀 / 毒 / 槍），引擎不自動結算當晚死亡。
- 中文介面（繁體）；未做多語系。
- PWA 圖示使用 SVG（部分舊裝置偏好 PNG，但不影響安裝 / 執行）。

---

## 測試清單

自動化（`npm test`）：

- ✅ 引擎 15 項：**關鍵終局情境（投 9）**、好人查殺帶票、預言家對跳偵測、開局指引。
- ✅ 狀態流程 11 項：開局、推進到終局三人、終局建議投 9、撤銷、刪除事件復活、重置、存檔。
- ✅ 客戶端渲染煙霧：Setup / 白天板 / 投票 / 夜晚 / 時間軸皆渲染，建議「建議投 9」實際出現在畫面。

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
