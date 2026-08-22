# ☕ AI Rota Scheduler

> *Inspired by my manager when I was part-timing in a busy café, who dreaded juggling spreadsheets and last-minute shift swaps.*

Building a weekly rota by hand is slow and error-prone. This project is a simple tool for **non-technical shift managers**: enter your staff and staffing needs, generate a rota, then review the result—without spreadsheets or formulas.

**Current MVP:** configure employees, staffing patterns, and availability → generate a weekly rota with a deterministic scheduler → review assignments and staffing-gap warnings.

> OpenAI is **not** used for scheduling by default. An optional LLM generator remains in the codebase for later experiments.

---

## 🧭 How it works

1. **Add employees** — name + role (Shift Leader, Barista, or Cafe Assistant)
2. **Define staffing requirements** — reusable patterns by day group (e.g. weekdays vs weekend), with time periods and how many people you need in each role
3. **Enter staff availability** — target/max weekly hours and daily availability windows
4. **Generate rota** — the app builds a schedule from those inputs
5. **Review** — see assigned shifts in a weekly table, plus warnings when a requirement could not be filled

Working coverage is defined by the **staffing pattern time periods** (there is no separate “opening hours” screen in the current MVP).

---

## ✨ Current MVP features

| Status | Feature |
|--------|---------|
| ✅ | Simple 3-step wizard for non-technical managers |
| ✅ | Deterministic rota generation (no API key required) |
| ✅ | Employee roles and role-based assignment |
| ✅ | Reusable staffing patterns (day groups + time periods) |
| ✅ | Multiple staff required for the same role/period |
| ✅ | Time-window staff availability (with “copy to weekdays”) |
| ✅ | Target weekly hours (soft preference for fairer distribution) |
| ✅ | Max weekly hours (hard limit) |
| ✅ | No overlapping shifts for the same person |
| ✅ | Staffing-gap warnings when requirements cannot be filled |
| ✅ | Generated weekly rota table (day / shift / assignments) |
| ✅ | Automated scheduler unit tests |
| 🔜 | Manual rota edits & regenerate / alternative schedules |
| 🔜 | CSV / PDF export |
| 🔜 | Persistence (save past weeks) |
| 🔜 | Improved UX / onboarding for non-technical managers |
| 🔜 | Optional AI-assisted scheduling enhancements |

---

## 🧠 Scheduling approach

The default MVP uses a **deterministic scheduling algorithm**, not an LLM.

At a high level it:

1. Expands staffing patterns into individual required slots (e.g. “2 Baristas, Mon 08:00–12:00” → two slots)
2. Fills harder-to-cover slots first
3. Assigns only employees who pass **hard constraints**:
   - correct role
   - availability fully covers the shift
   - no overlapping assignment that day
   - would not exceed max weekly hours
4. Ranks eligible staff using **target hours** and current load for a simple fairness preference
5. Leaves a slot unfilled (and returns a warning) when nobody is eligible

This keeps behaviour **predictable and testable**.

An optional OpenAI generator (`ROTA_GENERATOR=openai`) still exists in the repo but is **off by default** and not part of the normal MVP path.

---

## 🛠️ Tech stack

| Layer | Technology |
|-------|------------|
| Frontend | React (Create React App), Tailwind CSS |
| Backend | Node.js, Express |
| Scheduling | Local deterministic algorithm (`server/scheduling/`) |
| Tests | Node.js built-in test runner (scheduler); React Testing Library (UI smoke tests) |
| Optional | OpenAI SDK (only if LLM generator is enabled) |

---

## 📁 Project structure

```
rotascheduler/
├── src/                      # React frontend
│   ├── components/
│   │   └── RotaSchedulerApp.jsx   # Main wizard UI
│   └── api/schedule.js            # POST /schedule client
├── server/
│   ├── index.js              # Express API (POST /schedule)
│   ├── scheduling/           # Deterministic generator + constraints
│   └── tests/                # Scheduler unit tests
├── public/
└── package.json              # Frontend scripts
```

---

## 🚀 Quick Start

### 1 · Clone & install

```bash
git clone https://github.com/shirleyexploring/ai-rota-scheduler.git
cd ai-rota-scheduler

# Frontend (repo root)
npm install

# Backend
npm --prefix server install
```

### 2 · Environment (optional)

No `.env` file is required for the default algorithmic scheduler.

Optional variables (backend):

| Variable | Description |
|----------|-------------|
| `PORT` | API port (default `3001`) |
| `ROTA_GENERATOR` | `algorithmic` (default) or `openai` |
| `OPENAI_API_KEY` | Required only if `ROTA_GENERATOR=openai` |

If you use a `.env` file, place it where the server is started (typically `server/` or the process working directory), since the API loads env via `dotenv`.

### 3 · Run locally

In two terminals:

```bash
# Terminal 1 — API
npm --prefix server start
# → http://localhost:3001

# Terminal 2 — React UI
npm start
# → http://localhost:3000 (proxies /schedule to :3001)
```

Open [http://localhost:3000](http://localhost:3000), walk through the wizard, and generate a rota.

---

## 🧪 Testing

**Scheduler (recommended):**

```bash
npm --prefix server test
```

**Frontend smoke tests** (Create React App / Jest):

```bash
npm test
```

---

## 🛣️ Roadmap

**Already in the MVP**

- Deterministic generation with hard constraints
- Staffing patterns, availability windows, hours limits
- Unfilled-requirement warnings
- Scheduler unit tests

**Next**

1. Clearer rota presentation and manager-friendly UX polish  
2. Manual adjustments and regenerate / alternative schedules  
3. Fairness and optimisation improvements (still deterministic)  
4. Export (CSV / PDF) and lightweight persistence  
5. Optional AI-assisted features (pattern suggestions, negotiation hints)—separate from core scheduling

---

## 📜 License

MIT © 2026
