# 推理引擎內部說明（Deduction Engine）

引擎位於 `src/engine/`，是**純函式、可測試、不含隨機數**的規則推理管線。

```
analyzeBoard(state)
  = buildAnalysis(state, deriveFacts(state), scorePlayers(state, facts))
```

## 1. deriveFacts（事實萃取）— `derive.ts`

把 `GameState.events`（事件日誌）轉成結構化事實 `DerivedFacts`：

- `claims` / `godClaimants` / `contestedGodRoles`：誰跳了什麼神，哪個神位被對跳。
- `seerChecks` / `trustedSeer` / `verifiedGood` / `verifiedBad`：
  - 只有「唯一一個跳預言家」時才有 `trustedSeer`，其查驗才升級為實錘金水 / 查殺。
  - 對跳預言家時 `trustedSeer = null`，查驗只給弱權重。
  - 報查驗本身視為「跳預言家」。
- `accuseTargets` / `accusedByCount` / `wantOutBy` / `protectedBy`：發言關係圖。
- `attacksMe`：誰在踩我（指控 / 懷疑 / 想投我）。
- `votes`：取**最後一個有投票的天數**作為當前票型，每位玩家以最後一票為準。
- `deaths` / `silentPlayers`：夜晚死亡與沉默玩家。
- `knownWolves`：我若是狼，包含我與隊友；任何 `knownRole==='werewolf'` 也算。

## 2. scorePlayers（多維度評分）— `score.ts`

每位玩家從中性基準出發，依事實加減，最後 clamp 到 0–100：

| 維度 | 含意 |
| --- | --- |
| `wolf` / `town` | 狼 / 好人傾向 |
| `seer` / `witch` / `hunter` | 各神身份傾向（跳神 + 是否對跳） |
| `pushValue` | 作為「賣給場上的狼」有多好推 |
| `killValue` | 夜晚刀殺優先度（神 > 強民） |
| `persuadeValue` | 有多容易被我說服一起投 |
| `dangerValue` | 對我的威脅（踩我 / 帶我票） |

主要訊號：可信跳神 → 升神 / 升好人；對跳 → 雙方升狼味；實錘金水 / 查殺 → 大幅升降；踩好人 / 抬查殺 → 升狼；踩我 → 升 danger（我是好人時另升一點狼味）；終局沉默 → 微升狼。

同時產生白話標籤（查殺 / 金水 / 對跳 / 踩你 / 踩好人 / 抬狼 / 被踩 / 沉默 / 狼隊友…）給卡片顯示。

## 3. buildAnalysis（建議生成）— `recommend.ts`

依「我的陣營 + 階段」分支，所有候選人**排除我自己與已知狼隊友**：

### 白天 / 投票
- **好人**：`voteValue = wolfScore + 被多人踩 + 查殺加權 − 金水 − 可信神`，取最高。
- **狼人**：
  ```
  voteValue =  18×踩我  + 10×別人想投他 + 12×沒身份 + 8×被踩
             − 30×可信神 − 18×可信獵人 − 16×他願意跟我投別人
  ```
  → 偏好「在踩我、沒身份、別人也想出」的目標；避開無對跳的可信神（尤其獵人）。

### 夜晚
- **狼**：取 `killValue` 最高（預言家 > 女巫 > 強民），最弱者留作踩點。
- **女巫**：給用藥指引與毒人風險，不直接指定目標。

### 文字輸出
理由 / 風險 / 禁語 / 發言腳本都從事實**動態生成**（非樣板亂填），例如終局狼會找出「有可信神身份又願意投目標」的盟友，產生：

```
理由：{ally} 跳{神}，沒人對跳 / {ally} 願意投 {target}，可以拉票 / {target} 沒身份，還在踩你
禁語：不要再硬打 {ally} 是假{神}
```

`confidence` 由最佳與次佳分數的差距推算。`advanced.notes` 收錄對跳偵測、查殺 / 金水、狼隊友等進階提示，僅在 UI「展開進階分析」顯示。

## 測試

`npm run test:engine` 跑 `src/engine/runTests.ts`：含**關鍵終局情境**、好人查殺、對跳偵測、開局指引。新增規則時請同步加測試，確保關鍵情境永遠輸出「投 9」。
