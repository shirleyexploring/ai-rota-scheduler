# ☕ AI-Rota-Scheduler

> *Inspired by my manager when I was part-timing in a busy café, who dreaded juggling spreadsheets and last-minute shift swaps.*

This tool lets any non-technical manager type in staff availability ➜ press **Make Rota** ➜ instantly receive an AI-generated weekly schedule—no formulas, no copy-paste gymnastics.

---

## ✨ Features

| Status | Feature | Notes |
|--------|---------|-------|
| ✅ | End-to-end prototype | React wizard → Express API → OpenAI → rota table |
| ✅ | JSON-schema output | LLM returns machine-readable schedule via function-calling |
| 🚧 | Hard-rule validator | Detect double-shifts, max hours, understaffed roles |
| 🔜 | “Regenerate” button | One-click alternate schedules / fairness tweaks |
| 🔜 | CSV & PDF export | Download or print the rota |
| 🔜 | Lightweight persistence | Save past weeks (SQLite/Supabase) |
| 🔜 | Polished UX copy | Zero jargon, helpful tooltips, onboarding pop-over |

---

## 🚀 Quick Start

### 1 · Clone & install

```bash
git clone https://github.com/your-org/ai-rota-scheduler.git
cd ai-rota-scheduler

# install top-level helpers
npm install

# install sub-package deps
npm --prefix server install
npm --prefix client install
```

### 2 · Configure secrets

```bash
cp .env.example .env
# then edit .env
OPENAI_API_KEY=sk-*******************************
```

### 3 · Run dev servers

```bash
npm run dev        # starts Express on :5000 and React on :3000
```

Open <http://localhost:3000> and make your first rota!

---

## 🧩 How It Works

```mermaid
graph TD
  A[Manager fills wizard<br/>(staff, availability)] --> B[React client<br/>(JSON payload)]
  B --> C[POST /schedule<br/>Express API]
  C --> D[System prompt<br/>+ JSON schema]
  D --> E[OpenAI Chat&nbsp;Completion]
  E --> F[Structured rota<br/>(JSON)]
  F --> C
  C --> G[/schedule response]
  G --> H[React table<br/>renders rota]
  H --> I[Upcoming validator<br/>flags conflicts]
```

---

## 🛣️ Roadmap

1. **Hard-rule validator**  
2. **Regenerate / manual tweak flow**  
3. **Export & persistence**  
4. **Operational hardening**
5. **LLM model enhancement**

---

## 📝 Environment Variables

| Variable | Description |
|----------|-------------|
| `OPENAI_API_KEY` | Secret key from your OpenAI dashboard |

---

## 📜 License

MIT © 2025
