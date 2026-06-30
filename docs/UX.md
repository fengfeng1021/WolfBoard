# 版型與動畫說明（UX & Animation）

## 響應式版型

版型在 `src/pages/GamePage.tsx` 以 Tailwind 斷點切換（同時渲染、用 CSS 顯示/隱藏，避免 JS 量測抖動）。

### 手機（預設，`< md`）
- 上方固定：`PhaseHeader`（天數 / 階段 / 我的身份 / 存活數 / 設定選單）。
- 緊接：`MobileStrategy` 迷你建議列——**關鍵建議永遠可見**，點擊展開全幅策略面板（底部 sheet）。
- 中間捲動：依當前分頁顯示白天記錄板 / 投票 / 夜晚 / 覆盤。
- 下方固定：`SectionTabs` 動作分頁（單手可達，`pb-safe` 避開 home indicator）。

### iPad（`md`）/ 桌機（`xl`）
三欄：
- **左**：發言者列 + 3×3 玩家格 + 時間軸。
- **中**：分頁切換 + 記錄 / 投票 / 夜晚 / 覆盤面板。
- **右**：策略面板（建議、理由、風險、禁語、發言腳本，常駐可見）。

桌機沿用 iPad 結構但間距更寬、時間軸更密。

## 一筆紀錄 < 3 秒

白天記錄採**兩點流程**（任意順序）：點一位玩家（目標）＋ 點一個動作 → 產生一筆結構化事件。發言者只需在一輪開始時選一次。跳身份則直接點角色鈕。

## 可用性原則

- 大觸控目標（玩家卡、動作鈕 ≥ 40px）。
- **不只靠顏色**：所有狀態都有文字標籤（疑狼:高 / 查殺 / 金水 / 踩你…）。
- 文字以 `truncate` / 彈性換行避免溢出；重要按鈕不重疊。
- 破壞性操作（開新局）先 `confirm`。

## GSAP 動畫與效能

- 統一以 `@gsap/react` 的 `useGSAP` + scoped ref 實作，卸載自動 `revert`，不洩漏、不在卸載節點更新。
- 只動 `transform` / `opacity`（`autoAlpha`）；不動 width/height/top/left/margin；不用重濾鏡 / 大範圍 blur。
- 事件處理器內的動畫用 `contextSafe`（如有需要）。
- `useMotionEnabled()` 同時尊重：
  1. 使用者「省電模式」開關（存在 GameState，可於設定選單或準備頁切換）。
  2. 系統 `prefers-reduced-motion`（`matchMedia`，且即時反應變更）。
  關閉時：GSAP tween 直接略過、`.perf-mode` class 與媒體查詢停用 CSS 過場。
- 風險震動為**單次**，不循環。

## 動畫清單

| Hook | 效果 |
| --- | --- |
| `useSelectPulse` | 卡片選取放大回彈 |
| `useFlashGlow` | 動作區放置發光 |
| `useSwapIn` | 分析面板新內容滑入 |
| `usePopHighlight` | 目標數字暖色高亮（縮放 + 光暈淡出） |
| `useShakeOnce` | 風險面板單次震動 |
| `useEnterTween` / `Reveal` | 時間軸 / 卡片進場淡入滑入 |
