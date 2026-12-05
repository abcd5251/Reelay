# Reelay 流程圖

> **No clip, no pay.** AI agent 的「先交付、後付款」影片 API。
> Agent 透過 x402 用穩定幣付款，錢先鎖進 BNB Chain 上的 escrow 合約，影片交付才放款；失敗或逾時自動退款。

GitHub 和 VS Code 都能直接渲染下面的 Mermaid 圖。

---

## 1. 系統架構

```mermaid
flowchart LR
  subgraph Agent["🤖 AI Agent"]
    A1[Agent ID]
    A2[Agentic Wallet<br/>USDT on BSC]
    A3[x402 client<br/>x402-fetch / axios]
  end

  subgraph Reelay["⚡ Reelay"]
    R1[API Gateway<br/>POST /v1/clips]
    R2[Pricing Engine<br/>per-second × surge]
    R3[Agent Policy<br/>free clip · daily limit]
    R4[Job Queue + Worker]
    R5[Oracle / Settler<br/>posts videoHash]
  end

  subgraph Chain["⛓ BNB Smart Chain"]
    C1[ReelayEscrow.sol]
    C2[USDT BEP-20]
    C3[Agent ID registry]
  end

  F[B402 Facilitator<br/>verify + settle x402]
  G[GPU Video Provider<br/>e.g. Kling / Veo / self-hosted]
  S[(Storage<br/>R2 / IPFS)]

  A3 -- 1 request --> R1
  R1 --> R2 & R3
  R1 -- 2 HTTP 402 --> A3
  A3 -- 3 X-PAYMENT --> R1
  R1 -- verify/settle --> F
  F -- transferWithAuthorization --> C2
  C2 -- lock funds --> C1
  R1 --> R4 --> G
  G -- mp4 --> S
  R4 --> R5
  R5 -- release(videoHash) / refund --> C1
  C1 -- receipt event --> C3
  A1 -. identifies .-> R3
```

---

## 2. 一次完整請求（成功路徑 + 失敗路徑）

```mermaid
sequenceDiagram
  autonumber
  participant Ag as AI Agent
  participant API as Reelay API
  participant Fac as B402 Facilitator
  participant Esc as Escrow (BSC)
  participant GPU as Video Provider

  Ag->>API: POST /v1/clips {prompt, seconds}<br/>X-Agent-Id
  alt 該 Agent ID 第一支影片 (≤5s 720p)
    API-->>Ag: 202 Accepted (sponsored, 不用付款)
  else 需要付款
    API-->>Ag: 402 Payment Required<br/>{price, payTo: Escrow, deadline, jobId}
    Note over Ag: 檢查每日上限<br/>超過就不簽名
    Ag->>Ag: 錢包簽 EIP-3009 授權
    Ag->>API: POST /v1/clips + X-PAYMENT
    API->>Fac: verify + settle
    Fac->>Esc: lock(jobId, agentId, amount, deadline)
    Esc-->>API: event Locked
    API-->>Ag: 202 Accepted {jobId}
  end

  API->>GPU: render(prompt)
  loop 輪詢 / SSE
    Ag->>API: GET /v1/clips/:jobId
    API-->>Ag: rendering 42%
  end

  alt ✅ 交付成功
    GPU-->>API: mp4
    API->>Esc: release(jobId, videoHash)
    Esc-->>GPU: 85% 給 provider
    Esc-->>API: 15% protocol fee
    API-->>Ag: 200 {videoUrl, videoHash, receiptTx}
  else ❌ 模型失敗
    GPU-->>API: error
    API->>Esc: refund(jobId)
    Esc-->>Ag: 全額退回
  else ⏱ 逾時
    Note over Esc: block.timestamp > deadline
    Ag->>Esc: claimRefund(jobId)（任何人都能呼叫）
    Esc-->>Ag: 全額退回
  end
```

---

## 3. Escrow 狀態機

```mermaid
stateDiagram-v2
  [*] --> Quoted: 402 issued
  Quoted --> Rejected: 超過每日上限 / 餘額不足
  Quoted --> Locked: x402 settled → lock()
  Locked --> Rendering: job dispatched
  Rendering --> Released: release(videoHash)
  Rendering --> Refunded: refund() — provider 回報失敗
  Rendering --> Refunded: claimRefund() — 超過 deadline
  Locked --> Refunded: claimRefund() — 超過 deadline
  Released --> [*]
  Refunded --> [*]
  Rejected --> [*]
```

**不變量（合約要保證的事）：**
- 一個 `jobId` 只能 `release` 或 `refund` 其中一個，且只能一次。
- `deadline` 之前只有 settler（之後是 staked provider）可以 `release`。
- `deadline` 之後任何人都能 `claimRefund`，錢一定回到付款的 agent。
- `release` 必須帶 `videoHash`，它就是鏈上收據。

---

## 4. Agent ID 政策決策

```mermaid
flowchart TD
  Q[收到 POST /v1/clips] --> F{freeClipUsed?}
  F -- 否, 且 ≤5s 720p --> FREE[免費生成<br/>Reelay 補貼]
  F -- 是 --> P[算價格<br/>秒數 × 解析度費率 × surge]
  P --> L{spentToday + price<br/>≤ dailyLimit?}
  L -- 否 --> R[拒絕簽名<br/>不扣任何錢]
  L -- 是 --> B{餘額足夠?}
  B -- 否 --> R
  B -- 是 --> PAY[簽 x402 → Escrow lock]
```

> Demo 裡每日上限是在 agent 端簽名前檢查。正式版要在兩個地方各檢查一次：API 端擋下請求，合約裡也記一份 `spentToday[agentId]`。這樣即使 agent 換了 client，上限還是有效。

---

## 5. 錢怎麼流 / 營收模型

```mermaid
flowchart LR
  AG[Agent 付款<br/>100%] --> ESC[(Escrow)]
  ESC -- 交付 --> PRV[GPU Provider 85%]
  ESC -- 交付 --> FEE[Reelay Treasury 15%]
  ESC -- 失敗/逾時 --> AG2[退回 Agent 100%]
```

| 收入來源 | 怎麼收 | 現在 | 之後 |
|---|---|---|---|
| **Protocol fee** | 放款金額抽 15% | ✅ Demo 已算進價格 | 依量分級（大客戶 10%） |
| **Surge pricing** | GPU queue 越長越貴，最高 1.8× | ✅ | 多出來的差價分給 provider，吸引他們增加算力 |
| **Provider 質押** | Provider 押保證金才能接單；失敗多就 slash | ⏳ | 變成去中心化的 provider 市場 |
| **Priority lane** | 多付錢插隊、deadline 更短 | ⏳ | 訂閱制 |
| **免費額度** | 每個 Agent ID 送一支 | 成本 = 行銷費 | 用 Agent ID 防止刷免費額度 |

**定價（demo 數字）：** 720p 每秒 0.04 USDT、1080p 每秒 0.07 USDT（GPU 成本），再加 15% fee。
例：8 秒 1080p，queue 正常 → 0.07 × 8 × 1.0 × 1.15 = **0.644 USDT**。

---

## 6. 黑客松版本 vs 產品版本

```mermaid
flowchart LR
  subgraph H["🏁 黑客松 (現在)"]
    H1[前端 Console<br/>✅ 完成]
    H2[Mock x402 + escrow 流程<br/>✅ 完成]
    H3[Escrow.sol on BSC testnet]
    H4[Next.js API route<br/>真的回 402]
    H5[接一個真的影片模型]
  end
  subgraph P["🚀 產品"]
    P1[多個 provider + 質押]
    P2[SDK: npm i @reelay/agent]
    P3[MCP server<br/>讓 Claude 等 agent 直接用]
    P4[Dashboard: 收據 / 用量 / 發票]
  end
  H1 --> H4 --> H3 --> H5 --> P2 --> P3
  H5 --> P1 --> P4
```

### 建議的黑客松實作順序
1. **Escrow 合約**（Foundry）：`lock / release / refund / claimRefund`，在 BSC testnet 部署，接 USDT。
2. **API route**（`web/src/app/api/v1/clips/route.ts`）：沒有 `X-PAYMENT` 就回 402，有就交給 facilitator 處理，然後呼叫 `lock`。
3. **把 `mock-client.ts` 換掉**：UI 只透過 `runClipJob()` 這個 async generator 拿事件，所以換成真的 API 和 SSE 時，前端程式碼都不用改。
4. **影片模型**：先接一家有 API 的模型（或 Replicate），deadline 設 10 分鐘。
5. **Settler**：job 完成後算出 mp4 的 sha256，呼叫 `release(jobId, videoHash)`。

### Demo 時要講的重點（3 分鐘）
1. 開 Console，第一支影片免費 → 展示 Agent ID 的免費額度
2. 選 1080p → 看到 402 → 簽名 → Vault 顯示 LOCKED + 倒數 → 交付 → RELEASED，85/15 分帳
3. 切到 **Fail** → 錢退回，收據上記 REFUNDED
4. 切到 **Timeout** → deadline 歸零 → `claimRefund()`
5. 把每日上限調低 → agent **拒絕簽名**，一毛都沒花
