☕ AI Rota Scheduler

Inspired by my manager when I was part-timing in a busy café, who dreaded juggling spreadsheets, staff availability, and last-minute shift changes.

Building a weekly rota isn’t just about putting names into time slots. Managers first have to work out when they need people, what different days look like, who can work when, and where compromises can be made when there simply aren’t enough staff.

AI Rota Scheduler is an experiment in making that process much easier for non-technical shift managers.

The goal is simple:

Let managers describe how their workplace actually operates. Let AI help turn that into scheduling requirements. Let deterministic software build and validate the rota.

Rather than asking managers to understand concepts such as staffing patterns, period groups, or scheduling constraints, the planned AI assistant will ask simple, dynamic questions and build that structure behind the scenes.

When a valid rota isn’t possible, the same approach can work in reverse: identify what constraints are preventing a solution and use AI to explain practical options the manager could consider.

Current MVP

The deterministic scheduling foundation is working today:

configure employees + staffing patterns + availability → generate weekly rota → validate hard constraints → surface staffing gaps

The next major stage is building the AI-assisted manager experience around this scheduling engine.

⸻

💡 Why AI?

The aim of this project is not to ask an LLM to generate a rota and hope that it follows the rules.

AI is instead being explored where natural language and human judgement are most useful.

1. Before scheduling — understand the workplace

Traditional scheduling software often starts with configuration forms:

* What are your staffing periods?
* Which day pattern does Monday belong to?
* How many employees of each role are required?
* Which staff groups should employees belong to?

But a small café manager might think about the same problem very differently:

“Weekday mornings are our busiest time, so I normally need three people until around 11. Weekends are different. We don’t really have strict positions, although Sarah and John are the only people who normally close.”

The planned AI assistant will progressively turn conversations like this into the structured data required by the scheduler.

Instead of presenting every manager with the same configuration form, it can ask dynamic follow-up questions based on their workplace.

Manager's knowledge
        ↓
AI-assisted conversation
        ↓
Structured staffing requirements
        ↓
Deterministic scheduler

The manager shouldn’t need to understand the scheduler’s internal data model in order to use it.

2. After scheduling — help when no valid rota exists

Sometimes there simply isn’t a schedule that satisfies every requirement.

Rather than stopping at:

⚠️ Tuesday 14:00–16:00: 1 Barista unfilled

the planned system can analyse which constraint changes would make a valid rota possible.

For example:

* If Alex could start two hours earlier on Tuesday, the rota could be completed.
* If Tuesday afternoon could operate with two staff instead of three, the current availability would be sufficient.

AI can then turn those findings into a simple explanation for the manager.

The system does not automatically relax those constraints. The manager decides whether to negotiate someone’s availability, reduce staffing requirements, or accept the gap.

⸻

🧭 Product approach

The project separates responsibilities deliberately:

Layer	Responsibility
AI assistant	Understand the manager’s workplace through natural conversation
Structured configuration	Represent staffing requirements, availability and constraints
Deterministic scheduler	Calculate assignments while enforcing scheduling rules
Constraint analysis	Identify why a valid rota cannot be produced and what changes could make it feasible
AI assistant	Explain those options in manager-friendly language
Manager	Make the final operational decision

This keeps scheduling rules predictable and testable, while using AI for the parts of rota planning that involve ambiguous human information and communication.

⸻

🧭 Current workflow

The current MVP uses a 3-step wizard while the conversational AI input experience is being developed.

1. Add employees — name + role (Shift Leader, Barista, or Cafe Assistant)
2. Define staffing requirements — reusable patterns by day group, with time periods and required staffing
3. Enter staff availability — target/max weekly hours and daily availability windows
4. Generate rota — the deterministic scheduler builds the weekly schedule
5. Review — inspect assignments and warnings for requirements that could not be filled

Working coverage is currently defined by the staffing pattern time periods rather than a separate opening-hours configuration.

⸻

✨ Features

Status	Feature
✅	Working end-to-end rota generation MVP
✅	Simple 3-step configuration wizard
✅	Deterministic scheduling engine
✅	Employee roles and role-based assignment
✅	Reusable staffing patterns
✅	Multiple staff required for the same role/period
✅	Time-window staff availability
✅	Target weekly hours as a soft scheduling preference
✅	Maximum weekly hours as a hard constraint
✅	Prevention of overlapping assignments
✅	Staffing-gap detection
✅	Generated weekly rota table
✅	Automated scheduler unit tests
🚧	Manager-friendly UX and onboarding
🔜	AI conversational workplace setup
🔜	Dynamic AI follow-up questions based on manager input
🔜	Constraint analysis for infeasible rotas
🔜	AI-assisted explanations and negotiation suggestions
🔜	Manual adjustments & regenerate / alternative schedules
🔜	CSV / PDF export
🔜	Persistence and previous rota history

⸻

🧠 Scheduling engine

The rota itself is generated by a deterministic scheduling algorithm, rather than an LLM.

At a high level it:

1. Expands staffing patterns into individual required slots
    2 Baristas, Monday 08:00–12:00 → 2 required slots
2. Prioritises harder-to-cover slots
3. Assigns only employees who satisfy the hard constraints:
    * correct role
    * availability fully covers the shift
    * no overlapping assignment
    * assignment does not exceed maximum weekly hours
4. Ranks eligible employees using target hours and current workload as a simple fairness preference
5. Leaves requirements unfilled and reports a warning when nobody is eligible

This gives the project a testable boundary:

AI helps understand and communicate scheduling decisions; deterministic software determines whether a rota is valid.

⸻

🏗️ Target architecture

                 Manager
                    │
             natural language
                    ▼
        ┌───────────────────────┐
        │ AI Setup Assistant    │
        │                       │
        │ Understand workplace  │
        │ Ask dynamic questions │
        │ Clarify ambiguity     │
        └───────────┬───────────┘
                    │
                    ▼
          Structured Rota Data
                    │
                    ▼
        ┌───────────────────────┐
        │ Deterministic         │
        │ Scheduling Engine     │
        └───────────┬───────────┘
                    │
              ┌─────┴─────┐
              │           │
           Feasible    Infeasible
              │           │
              ▼           ▼
            Rota     Constraint Analysis
                          │
                          ▼
                 Feasible changes
                          │
                          ▼
                  AI explanation
                          │
                          ▼
                       Manager
                          │
                   chooses action
                          │
                          ▼
                   Scheduler reruns

⸻

🛠️ Tech stack

Layer	Technology
Frontend	React (Create React App), Tailwind CSS
Backend	Node.js, Express
Scheduling	Deterministic algorithm (server/scheduling/)
Tests	Node.js built-in test runner; React Testing Library
AI integration	OpenAI SDK
AI boundary	Conversational input and constraint explanations; not core rota calculation

⸻

📁 Project structure

rotascheduler/
├── src/
│   ├── components/
│   │   └── RotaSchedulerApp.jsx
│   └── api/schedule.js
├── server/
│   ├── index.js
│   ├── scheduling/           # Deterministic scheduler + constraints
│   └── tests/                # Scheduler unit tests
├── public/
└── package.json

⸻

🚀 Quick Start

1 · Clone & install

git clone https://github.com/shirleyexploring/ai-rota-scheduler.git
cd ai-rota-scheduler
# Frontend
npm install
# Backend
npm --prefix server install

2 · Environment

No API key is required to run the current deterministic scheduler.

PORT=3001

The OpenAI integration is being developed separately from the core scheduling path.

3 · Run locally

In two terminals:

# Terminal 1 — API
npm --prefix server start
# Terminal 2 — React UI
npm start

Then open http://localhost:3000 and walk through the wizard.

⸻

🧪 Testing

Scheduler

npm --prefix server test

The scheduler tests focus on observable scheduling behaviour and hard constraints, allowing the implementation to evolve without changing the rules the rota must satisfy.

Frontend

npm test

⸻

🛣️ Roadmap

Phase 1 — Scheduling foundation ✅

* Deterministic rota generation
* Staffing patterns and availability windows
* Weekly hour constraints
* Role/capability constraints
* Staffing-gap detection
* Automated scheduler tests

Phase 2 — AI-assisted setup

Replace increasingly complex configuration forms with a conversational setup experience that:

* understands how the workplace operates
* asks only relevant follow-up questions
* identifies repeated day/staffing patterns
* handles workplaces without rigid staff roles
* converts manager answers into structured scheduling configuration
* lets the manager review and confirm what the system understood

Phase 3 — Infeasible rota assistance

Extend constraint analysis so the application can identify changes that would make an impossible rota feasible, such as:

* extending an employee’s availability
* changing a staffing requirement
* changing a shift boundary

AI will explain these options conversationally while leaving the final decision with the manager.

Phase 4 — Rota management

* Manual adjustments
* Alternative schedules / regeneration
* Improved fairness optimisation
* CSV / PDF export
* Lightweight persistence and rota history

⸻

📜 License

MIT © 2026