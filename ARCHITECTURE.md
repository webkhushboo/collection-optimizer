# Architecture & Implementation Plan

## Phase 1: Planning (Completed)

### Requirements Mapping

| Requirement | Implementation |
|-------------|----------------|
| Borrower attribute ingestion | `Borrower` model + `mock-borrowers.json` (12 records) |
| Segmentation (5 segments) | `SegmentationService` with priority-ordered rules |
| Next-best-action (7 actions) | `RecommendationService.resolveAction()` |
| Channel & time recommendations | `resolveChannel()` + `resolveBestTime()` |
| AI message generation | `AiService` → LLM API with fallback templates |
| Explainability | `ExplainabilityPanelComponent` + deterministic factors |
| Role-based access | `AuthService` + `supervisorGuard` |
| Security | Environment-based token, route guards, audit trail |
| Audit logging | `AuditService` with signal-based in-memory store |
| Recovery probability | `RecoveryProbabilityService` scoring model |

---

## Phase 2: Data & Domain Layer

### Models (`src/app/models/`)

- `borrower.model.ts` — Core borrower entity with typed enums
- `recommendation.model.ts` — Segment, action, explainability types
- `audit-log.model.ts` — Audit entry structure
- `user-role.model.ts` — Agent/Supervisor roles

### Mock Data (`src/assets/mock-borrowers.json`)

12 borrowers covering all 5 segments:
- BRW-001, BRW-006, BRW-010 → Willing but Delayed
- BRW-002, BRW-008, BRW-011 → Habitual Late Payer
- BRW-003, BRW-007 → Hardship Case
- BRW-005 → Unresponsive
- BRW-004, BRW-009, BRW-012 → High-Risk Escalation

---

## Phase 3: Service Layer (Business Logic)

### Service Responsibilities

```
BorrowerService          → Load mock JSON via HttpClient
SegmentationService      → Deterministic rule engine (priority order)
RecoveryProbabilityService → Weighted scoring model (base 50)
RecommendationService    → Orchestrator: segment + score + action + channel + time
AiService                → LLM integration for messages & explanations
AuditService             → Immutable audit log (signal-based)
AuthService              → Simulated RBAC with role signal
```

### Data Flow: Analyze Borrower

```
User clicks "Analyze"
    │
    ▼
RecommendationService.analyze(borrower)
    │
    ├──► SegmentationService.segment()     → segment + explainability factors
    ├──► RecoveryProbabilityService.calculate() → 0-100 score
    ├──► resolveAction(segment)          → recommended action
    ├──► resolveChannel(borrower, action) → best channel
    ├──► resolveBestTime(borrower, segment) → time window
    │
    ├──► Store in recommendations signal map
    └──► AuditService.log() × 2 (analyzed + recommendation)
```

### Data Flow: Explain Recommendation

```
User clicks "Why?"
    │
    ▼
RecommendationService.getExplainabilityContext(borrower)  → structured rule context
    │
    ├──► AiService.explainRecommendation(question, context) → POST /llm/query
    │       └──► Fallback explanation if no token / API error
    │
    └──► AuditService.log(explanation_generated)
```

### Data Flow: Generate Message

```
User clicks "Generate Message"
    │
    ▼
RecommendationService.generateMessageForBorrower(borrower)
    │
    ├──► AiService.generateMessage() → POST /llm/query
    │       └──► Fallback template if no token / API error
    │
    ├──► Update recommendation with generatedMessage
    └──► AuditService.log(message_generated)
```

---

## Phase 4: Presentation Layer

### Pages

| Route | Component | Access |
|-------|-----------|--------|
| `/dashboard` | `BorrowerDashboardComponent` | All roles |
| `/borrower/:id` | `BorrowerDetailsComponent` | All roles |
| `/audit` | `AuditLogComponent` | Supervisor only |

### Components

| Component | Purpose |
|-----------|---------|
| `HeaderComponent` | Navigation + role switcher |
| `ExplainabilityPanelComponent` | Rule breakdown + AI explanation |
| `SegmentBadgeComponent` | Color-coded segment labels |
| `ActionBadgeComponent` | Action type labels |
| `ProbabilityBarComponent` | Visual recovery probability bar |

### State Management

- **Angular Signals** for: current role, audit logs, recommendation cache
- **RxJS Observables** for: HTTP data loading, AI API calls
- No NgRx — appropriate for demo scope

---

## Phase 5: Security Architecture

```
┌─────────────────────────────────────────┐
│           Client (Angular SPA)           │
│                                          │
│  AuthService (role signal)               │
│       │                                  │
│       ├── canViewAuditLog() → Guard      │
│       ├── canAnalyze() → UI enable       │
│       └── user() → Audit attribution     │
│                                          │
│  environment.aiToken                     │
│       │                                  │
│       └── AiService (Bearer header)      │
│            └── HTTPS only                │
└─────────────────────────────────────────┘
```

---

## Interview Discussion Points

### Why deterministic rules + AI hybrid?

- **Rules** ensure consistency, auditability, and regulatory compliance
- **AI** adds natural-language generation and flexible explanations
- Segmentation is never a black box — rules are explicit and testable

### Why services over components for logic?

- Testability: services can be unit-tested in isolation
- Reusability: dashboard and details both call `RecommendationService.analyze()`
- Single responsibility: each service owns one domain concern

### Why signals for state?

- Fine-grained reactivity without full NgRx overhead
- `auditLogs()` and `recommendationMap()` auto-update UI
- Aligns with Angular 19 best practices

### Tradeoffs

| Decision | Tradeoff |
|----------|----------|
| No backend | Fast to build; no persistence or real auth |
| In-memory audit | Simple; lost on refresh |
| Priority-ordered rules | Clear but may miss edge cases needing ML |
| Client-side RBAC | Demo-friendly; not secure for production |
| Fallback AI templates | Works offline; less personalized than live LLM |
| Mock JSON | No real-time data; sufficient for assessment |

### Scaling Path

1. Extract services to shared library
2. Add REST API backend (NestJS/Spring)
3. Replace mock JSON with API calls
4. Add PostgreSQL for audit persistence
5. Implement OAuth2 + server-side RBAC
6. Train ML model on historical recovery data
7. Deploy LLM prompts via prompt management service

---

## Build Verification

```bash
npm run build  # ✅ Success — 339 kB initial bundle
```

TypeScript strict mode: enabled (Angular default)
Standalone components: all
Tailwind CSS 4: configured via `@import "tailwindcss"`
