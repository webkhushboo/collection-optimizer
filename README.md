# AI-Based Collections Strategy Optimizer

An Angular 19 front-end application that recommends optimal collections outreach strategies for delinquent borrowers using deterministic business rules, recovery probability scoring, and AI-generated customer communications.

---

## 1. Problem Statement

Collections teams manage hundreds of delinquent accounts with varying risk profiles, engagement levels, and hardship situations. Manual prioritization is slow, inconsistent, and difficult to audit. This application provides:

- **Automated borrower segmentation** based on delinquency attributes
- **Next-best-action recommendations** (channel, timing, outreach type)
- **Recovery probability estimation** to prioritize high-yield accounts
- **AI-generated, customer-safe messaging** for outreach
- **Explainability** so agents understand *why* a recommendation was made
- **Role-based access** and **audit logging** for compliance

---

## 2. Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Presentation Layer                        │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │  Dashboard   │  │   Details    │  │     Audit Log        │  │
│  │    Page      │  │    Page      │  │   (Supervisor)       │  │
│  └──────┬───────┘  └──────┬───────┘  └──────────┬───────────┘  │
│         │                 │                      │              │
│  ┌──────┴─────────────────┴──────────────────────┴───────────┐  │
│  │              Shared Components & Guards                   │  │
│  │  Header | Explainability Panel | Badges | SupervisorGuard  │  │
│  └──────────────────────────┬────────────────────────────────┘  │
└─────────────────────────────┼───────────────────────────────────┘
                              │
┌─────────────────────────────┼───────────────────────────────────┐
│                     Service Layer (Business Logic)               │
│  ┌────────────────┐  ┌───────────────────┐  ┌───────────────┐  │
│  │ BorrowerService│  │SegmentationService│  │RecoveryProb.  │  │
│  └───────┬────────┘  └─────────┬─────────┘  └───────┬───────┘  │
│          │                     │                     │          │
│  ┌───────┴─────────────────────┴─────────────────────┴───────┐  │
│  │              RecommendationService (Orchestrator)           │  │
│  └──────────────────────────┬────────────────────────────────┘  │
│  ┌───────────────────────────┼────────────────────────────────┐  │
│  │ AiService          AuditService         AuthService        │  │
│  └──────────────────────────┴────────────────────────────────┘  │
└─────────────────────────────┼───────────────────────────────────┘
                              │
┌─────────────────────────────┼───────────────────────────────────┐
│                        Data Layer                                │
│  mock-borrowers.json (assets)  |  In-memory signals (state)     │
│  External LLM API (optional)   |  environment.aiToken           │
└─────────────────────────────────────────────────────────────────┘
```

### Folder Structure

```
src/app/
├── components/          # Reusable UI (header, explainability panel)
├── pages/               # Route-level views (dashboard, details, audit)
├── services/            # All business logic
├── models/              # TypeScript interfaces & types
├── shared/              # Guards, badges, utilities
└── data/                # (reserved for static constants)

src/assets/
└── mock-borrowers.json  # 12 realistic borrower records

src/environments/
├── environment.ts       # Dev config (aiToken here)
└── environment.prod.ts  # Production config
```

### Design Principles

| Principle | Implementation |
|-----------|----------------|
| Separation of concerns | UI components are thin; all logic in services |
| Deterministic rules | Segmentation & scoring are rule-based, testable |
| AI as augmentation | LLM used for message generation & natural-language explainability |
| Signals for reactivity | Auth role, audit logs, recommendations use Angular signals |
| No backend | Mock JSON + in-memory state; suitable for demo/interview |

---

## 3. Features

| Feature | Description |
|---------|-------------|
| Borrower Dashboard | Table with Name, DPD, Amount, Segment, Action, Recovery % |
| Borrower Details | Full profile, recommendation, channel/time, AI message |
| Explainability Panel | Rule-by-rule breakdown of segmentation decision |
| AI Message Generation | Customer-safe outreach via LLM API (with fallback templates) |
| Recovery Probability | Scoring model (0–100) based on borrower attributes |
| Role-Based Access | Agent vs Supervisor (audit log restricted) |
| Audit Logging | Tracks analyze, recommend, and message-generate events |
| Security | Token from environment, route guards, no PII in prompts beyond name |

---

## 4. Segmentation Logic

Rules are evaluated in **priority order** (first match wins):

| Priority | Segment | Condition |
|----------|---------|-----------|
| 1 | **Hardship Case** | `hardshipIndicator === true` |
| 2 | **High-Risk Escalation** | `daysPastDue > 90` AND `overdueAmount > 50000` |
| 3 | **Unresponsive** | `responseHistory === 'low'` AND `daysPastDue > 30` |
| 4 | **Willing but Delayed** | `responseHistory === 'high'` AND `daysPastDue < 30` |
| 5 | **Habitual Late Payer** | Default (poor/moderate payment behavior pattern) |

### Action Mapping (by segment)

| Segment | Typical Action |
|---------|----------------|
| Willing but Delayed | SMS Reminder / Email Reminder |
| Habitual Late Payer | Agent Call / Payment Plan Offer |
| Hardship Case | Hardship Support / Payment Plan Offer |
| Unresponsive | Agent Call / Escalation |
| High-Risk Escalation | Escalation / Manual Review |

---

## 5. Recovery Probability Logic

**Base score: 50** (neutral starting point)

| Factor | Adjustment |
|--------|------------|
| Good payment history | +15 |
| Fair payment history | +5 |
| Poor payment history | −10 |
| High response rate | +15 |
| Medium response rate | +5 |
| Low response rate | −15 |
| DPD > 90 | −20 |
| DPD 61–90 | −15 |
| DPD 31–60 | −10 |
| DPD < 15 | +5 |
| Hardship indicator | −10 |
| 3+ broken promises | −10 |
| 1–2 broken promises | −5 |
| Amount > ₹50,000 | −10 |

**Final score** is clamped to `[0, 100]`.

---

## 6. AI Integration

**Endpoint:** `POST https://llm-wrapper-741152993481.asia-south1.run.app/llm/query`

**Configuration:** Token is read from `environment.aiToken` — never hardcoded.

```typescript
// src/environments/environment.ts
export const environment = {
  production: false,
  aiToken: '',  // Set your token here
  aiApiUrl: 'https://llm-wrapper-741152993481.asia-south1.run.app/llm/query',
};
```

**Uses:**
1. **Message generation** — empathetic, customer-safe outreach copy
2. **Natural-language explainability** — "Why?" button on borrower details

**Fallback:** If no token is configured or the API fails, deterministic template messages are used.

---

## 7. Security Considerations

| Area | Measure |
|------|---------|
| API token | Stored in `environment.ts`, excluded from source control in production via CI secrets |
| Role-based access | `AuthService` + `supervisorGuard` restrict audit log route |
| Audit trail | All analyze/recommend/message actions logged with user, role, timestamp |
| AI prompts | Customer-safe instructions; no internal scoring formulas exposed to borrowers |
| Input validation | Borrower data loaded from trusted mock JSON (no user-supplied attributes) |
| HTTPS | LLM API called over HTTPS with Bearer auth |
| PII handling | Demo uses synthetic data; production would require data masking in prompts |

---

## 8. Assumptions

1. Borrower attributes are pre-validated and normalized (enums for behavior/response levels).
2. Segmentation rules are mutually exclusive via priority ordering.
3. INR (₹) is the currency for overdue amounts; threshold of ₹50,000 for high-risk.
4. "Habitual Late Payer" is the catch-all for accounts not matching higher-priority rules.
5. Role switching is simulated client-side (no real authentication backend).
6. AI token is provided by the interviewer/assessor at runtime.
7. Communication time windows are heuristic-based, not ML-optimized.

---

## 9. Limitations

- **No persistent storage** — recommendations and audit logs reset on page refresh
- **No real authentication** — role switching is a UI toggle for demo purposes
- **Mock data only** — no integration with loan servicing systems
- **Single-tenant** — no multi-org or team-level permissions
- **AI dependency** — message quality depends on external LLM availability
- **No A/B testing** — recovery probability is estimated, not validated against outcomes

---

## 10. Future Improvements

- [ ] Backend API with persistent audit store and real RBAC (OAuth/JWT)
- [ ] ML-based recovery probability trained on historical collection outcomes
- [ ] A/B testing framework for outreach strategies
- [ ] Batch analyze all borrowers with progress indicator
- [ ] Export audit logs to CSV/PDF for compliance
- [ ] Integration with SMS/email gateways for direct outreach
- [ ] Real-time borrower data sync from core banking system
- [ ] Unit and E2E test coverage for segmentation and scoring rules

---

## 11. Run Instructions

### Prerequisites

- Node.js 18+ (tested with v22)
- npm 9+

### Install

```bash
cd collections-optimizer
npm install
```

### Configure AI Token (optional)

Edit `src/environments/environment.ts`:

```typescript
export const environment = {
  production: false,
  aiToken: 'your-bearer-token-here',
  aiApiUrl: 'https://llm-wrapper-741152993481.asia-south1.run.app/llm/query',
};
```

Without a token, the app uses fallback message templates.

### Development Server

```bash
npm start
```

Open [http://localhost:4200](http://localhost:4200)

### Production Build

```bash
npm run build
```

Output: `dist/collections-optimizer/`

### Usage Walkthrough

1. **Dashboard** — View all borrowers; click **Analyze** to generate recommendations
2. **Borrower Details** — Click a name for full profile and recommendation
3. **Why?** — Get AI-powered explanation of the recommendation
4. **Generate Message** — Create customer-safe outreach copy
5. **Role Switch** — Toggle Agent/Supervisor in header
6. **Audit Log** — (Supervisor only) View all system actions

### Unit Tests

```bash
npm test
```

Headless CI run:

```bash
npm test -- --no-watch --browsers=ChromeHeadless
```

**Test coverage includes:**

| Spec File | What it tests |
|-----------|---------------|
| `auth.service.spec.ts` | Role switching, RBAC permissions |
| `borrower.service.spec.ts` | Mock JSON loading via HttpClient |
| `segmentation.service.spec.ts` | All 5 segmentation rules + priority |
| `recovery-probability.service.spec.ts` | Scoring model, clamping 0–100 |
| `recommendation.service.spec.ts` | Analyze orchestration, audit, AI message |
| `ai.service.spec.ts` | LLM API calls, fallback on error/empty |
| `audit.service.spec.ts` | Audit log creation and filtering |
| `toast.service.spec.ts` | Toast show/dismiss/auto-dismiss |
| `supervisor.guard.spec.ts` | Route guard for audit page |
| `app.component.spec.ts` | Root component renders |

---

## Tech Stack

- Angular 19 (Standalone Components, Signals)
- TypeScript 5.7
- Tailwind CSS 4
- Angular HttpClient
- RxJS 7

---

## License

Assessment project — not for production use without further hardening.
