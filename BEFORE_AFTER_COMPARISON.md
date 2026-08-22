# Before & After Comparison

## Visual Workflow Comparison

### BEFORE: Old Workflow

```
Step 1: Add Employees
├─ John Smith - Shift Leader
├─ Sarah Johnson - Barista
└─ Mike Chen - Cafe Assistant

Step 2: Shift Requirements
├─ Monday:
│  ├─ Shift Leader: 1
│  ├─ Barista: 2
│  └─ Cafe Assistant: 1
├─ Tuesday:
│  ├─ Shift Leader: 1
│  ├─ Barista: 2
│  └─ Cafe Assistant: 1
├─ Wednesday:
│  ├─ Shift Leader: 1
│  ├─ Barista: 2
│  └─ Cafe Assistant: 1
├─ [... 4 more days of identical input ...]

Step 3: Working Hours & Availability
├─ John Smith:
│  ├─ Monday: Min 8hrs, Max 8hrs
│  ├─ Tuesday: Min 8hrs, Max 8hrs
│  ├─ Wednesday: Min 0hrs, Max 0hrs
│  ├─ [... 4 more days ...]
├─ Sarah Johnson:
│  ├─ Monday: Min 6hrs, Max 8hrs
│  ├─ [... 6 more days ...]
```

**Problems:**
- ❌ Repeating identical data 5 times for weekdays
- ❌ "8 hours Monday" doesn't specify 08:00-16:00 vs 12:00-20:00
- ❌ No time-of-day information for staffing needs
- ❌ No weekly hour constraints

---

### AFTER: New Workflow

```
Step 1: Add Employees
├─ John Smith - Shift Leader
├─ Sarah Johnson - Barista
└─ Mike Chen - Cafe Assistant

Step 2: Staffing Requirements
├─ Pattern 1: Monday-Friday [Weekdays button clicked]
│  ├─ 07:00-11:00
│  │  ├─ Shift Leader: 1
│  │  ├─ Barista: 2
│  │  └─ Cafe Assistant: 1
│  ├─ 11:00-15:00
│  │  ├─ Shift Leader: 1
│  │  ├─ Barista: 3
│  │  └─ Cafe Assistant: 2
│  └─ 15:00-18:00
│     ├─ Shift Leader: 1
│     ├─ Barista: 2
│     └─ Cafe Assistant: 1
└─ Pattern 2: Saturday-Sunday [Weekend button clicked]
   └─ 08:00-14:00
      ├─ Shift Leader: 1
      ├─ Barista: 2
      └─ Cafe Assistant: 1

Step 3: Staff Availability
├─ John Smith:
│  ├─ Target weekly hours: 25
│  ├─ Max weekly hours: 30
│  └─ Daily availability:
│     ├─ Monday: 08:00-18:00 [Copy to Weekdays clicked]
│     ├─ Tuesday: 08:00-18:00
│     ├─ Wednesday: Unavailable
│     ├─ Thursday: 08:00-18:00
│     ├─ Friday: 08:00-18:00
│     ├─ Saturday: Unavailable
│     └─ Sunday: Unavailable
├─ Sarah Johnson:
│  ├─ Target weekly hours: 30
│  ├─ Max weekly hours: 35
│  └─ Daily availability:
│     ├─ Monday: 06:00-14:00
│     ├─ Tuesday: 06:00-14:00
│     ├─ [... specific time windows for each day ...]
```

**Improvements:**
- ✅ Define weekday pattern once instead of 5 times
- ✅ Explicit time windows (08:00-18:00)
- ✅ Different staffing for different times of day
- ✅ Weekly hour constraints at employee level
- ✅ Clear available vs unavailable days

---

## Data Structure Comparison

### Staffing Requirements

#### BEFORE
```json
{
  "Monday": {
    "Shift Leader": 1,
    "Barista": 2,
    "Cafe Assistant": 1
  },
  "Tuesday": {
    "Shift Leader": 1,
    "Barista": 2,
    "Cafe Assistant": 1
  }
  // ... 5 more days with same data
}
```

**Issues:**
- 🔴 Day-level only (no time periods)
- 🔴 Must repeat data for similar days
- 🔴 7 separate objects even when days are identical

#### AFTER
```json
[
  {
    "id": 1234567890,
    "days": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    "timePeriods": [
      {
        "id": 1234567891,
        "startTime": "07:00",
        "endTime": "11:00",
        "requirements": {
          "Shift Leader": "1",
          "Barista": "2",
          "Cafe Assistant": "1"
        }
      },
      {
        "id": 1234567892,
        "startTime": "11:00",
        "endTime": "15:00",
        "requirements": {
          "Shift Leader": "1",
          "Barista": "3",
          "Cafe Assistant": "2"
        }
      }
    ]
  },
  {
    "id": 1234567893,
    "days": ["Saturday", "Sunday"],
    "timePeriods": [
      {
        "id": 1234567894,
        "startTime": "08:00",
        "endTime": "14:00",
        "requirements": {
          "Shift Leader": "1",
          "Barista": "2",
          "Cafe Assistant": "1"
        }
      }
    ]
  }
]
```

**Benefits:**
- ✅ Group similar days together
- ✅ Multiple time periods per day
- ✅ More flexible and powerful
- ✅ Matches real-world café operations

---

### Employee Availability

#### BEFORE
```json
{
  "John Smith": {
    "Monday": {
      "minHours": "8",
      "maxHours": "8"
    },
    "Tuesday": {
      "minHours": "8",
      "maxHours": "8"
    },
    "Wednesday": {
      "minHours": "0",
      "maxHours": "0"
    }
    // ... 4 more days
  }
}
```

**Issues:**
- 🔴 Hour count only (8 hours could be 08:00-16:00 or 12:00-20:00)
- 🔴 No weekly constraints
- 🔴 Can't express split shifts or irregular availability
- 🔴 Confusing to use "0 hours" for unavailable days

#### AFTER
```json
{
  "John Smith": {
    "targetWeeklyHours": "25",
    "maxWeeklyHours": "30",
    "availability": {
      "monday": [
        {
          "id": 123,
          "startTime": "08:00",
          "endTime": "18:00"
        }
      ],
      "tuesday": [
        {
          "id": 124,
          "startTime": "08:00",
          "endTime": "18:00"
        }
      ],
      "wednesday": [],
      "thursday": [
        {
          "id": 125,
          "startTime": "12:00",
          "endTime": "18:00"
        }
      ],
      "friday": [
        {
          "id": 126,
          "startTime": "08:00",
          "endTime": "18:00"
        }
      ],
      "saturday": [],
      "sunday": []
    }
  }
}
```

**Benefits:**
- ✅ Explicit time windows
- ✅ Weekly constraints (target and max)
- ✅ Supports multiple periods per day (split shifts)
- ✅ Clear semantics (empty array = unavailable)
- ✅ Much more useful for AI scheduling

---

## AI Prompt Comparison

### BEFORE
```
You are a rota‐generator.
Input:
  employees: [{"name":"John Smith","role":"Shift Leader"},...],
  shiftRequirements: {"Monday":{"Shift Leader":1,"Barista":2},...},
  availability: {"John Smith":{"Monday":{"minHours":"8","maxHours":"8"},...},...}
Generate a weekly schedule respecting min/max hours, roles, and availability.
Return via function generate_rota.
```

**Issues:**
- 🔴 Raw JSON dump
- 🔴 Ambiguous constraints
- 🔴 AI must infer time windows
- 🔴 Unclear what "8 hours Monday" means

### AFTER
```
You are a rota generator for a workplace. Generate a weekly work schedule that satisfies all the following constraints:

=== EMPLOYEES ===
- John Smith (Shift Leader)
- Sarah Johnson (Barista)
- Mike Chen (Cafe Assistant)

=== STAFFING REQUIREMENTS ===
Pattern 1: Monday, Tuesday, Wednesday, Thursday, Friday
  07:00 - 11:00: Requires 1 Shift Leader, 2 Baristas, 1 Cafe Assistant
  11:00 - 15:00: Requires 1 Shift Leader, 3 Baristas, 2 Cafe Assistants
  15:00 - 18:00: Requires 1 Shift Leader, 2 Baristas, 1 Cafe Assistant

Pattern 2: Saturday, Sunday
  08:00 - 14:00: Requires 1 Shift Leader, 2 Baristas, 1 Cafe Assistant

=== STAFF AVAILABILITY ===
John Smith:
  Target weekly hours: 25
  Maximum weekly hours: 30
  Monday: Available 08:00 - 18:00
  Tuesday: Available 08:00 - 18:00
  Wednesday: Unavailable
  Thursday: Available 08:00 - 18:00
  Friday: Available 08:00 - 18:00
  Saturday: Unavailable
  Sunday: Unavailable

Sarah Johnson:
  Target weekly hours: 30
  Maximum weekly hours: 35
  Monday: Available 06:00 - 14:00
  Tuesday: Available 06:00 - 14:00
  Wednesday: Available 06:00 - 14:00
  Thursday: Available 06:00 - 14:00
  Friday: Available 06:00 - 14:00
  Saturday: Available 08:00 - 16:00
  Sunday: Unavailable

Mike Chen:
  Target weekly hours: 20
  Maximum weekly hours: 25
  Monday: Available 14:00 - 22:00
  Tuesday: Available 14:00 - 22:00
  Wednesday: Available 14:00 - 22:00
  Thursday: Unavailable
  Friday: Available 14:00 - 22:00
  Saturday: Available 10:00 - 18:00
  Sunday: Available 10:00 - 18:00

=== INSTRUCTIONS ===
Generate a schedule that:
1. Assigns staff to shifts only during their available time periods
2. Meets the required number of staff for each role during each time period
3. Respects each employee's weekly hour constraints
4. Assigns employees only to roles they are qualified for
5. Distributes work fairly across the team

Return the schedule using the generate_rota function.
```

**Benefits:**
- ✅ Human-readable structured format
- ✅ Explicit time constraints
- ✅ Clear requirements
- ✅ Better AI understanding
- ✅ More likely to produce valid schedules

---

## UX Comparison

### Input Reduction Example

**Scenario:** 3 employees, 5 identical weekdays, different rush hours

#### BEFORE
```
Step 2: 7 days × 3 roles = 21 numeric inputs
Step 3: 3 employees × 7 days × 2 fields = 42 numeric inputs
Total: 63 inputs
```

#### AFTER
```
Step 2: 
  - 1 pattern × 5 day checkboxes = 5 clicks
  - 3 time periods × (2 time inputs + 3 role inputs) = 15 inputs
  
Step 3:
  - 3 employees × 2 weekly hour inputs = 6 inputs
  - 3 employees × ~5 available days × 2 time inputs = 30 inputs
    (with "Copy to Weekdays" reducing this significantly)

Total: ~56 inputs (with copy shortcuts: ~35 inputs)
```

**Result:** ~40-45% fewer inputs with shortcuts, much more logical grouping

---

## Error Messages Comparison

### BEFORE
```javascript
// No validation in original implementation
```

### AFTER
```
Please fix the following issues:
• Pattern 1: Please select at least one day
• Pattern 1, Period 2: End time must be later than start time
• Pattern 2, Period 1: At least one role must have staff required
• John Smith: Target weekly hours should not exceed maximum weekly hours
• Sarah Johnson - Monday, Period 1: End time must be later than start time
```

**Benefits:**
- ✅ Clear, specific error messages
- ✅ Points to exact location of problem
- ✅ User-friendly language (no technical jargon)
- ✅ Prevents invalid data from reaching backend
