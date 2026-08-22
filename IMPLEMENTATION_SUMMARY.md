# Rota Scheduler UX & Data Model Improvements - Implementation Summary

## Overview

Successfully redesigned the rota creation workflow to support time-based staffing patterns and explicit employee availability windows, replacing the previous day-level hour-based system.

---

## Files Changed

### Frontend
1. **src/components/RotaSchedulerApp.jsx** (major refactor)
   - Complete rewrite of Step 2 (Staffing Requirements)
   - Complete rewrite of Step 3 (Employee Availability)
   - New data models and state management
   - Added validation logic
   - Updated API payload construction

2. **src/App.test.js** (updated)
   - Updated tests to match new component structure

### Backend
3. **server/index.js** (enhanced)
   - Updated `/schedule` endpoint to accept new data structures
   - Rebuilt prompt construction with explicit time-based constraints
   - More detailed and structured prompts for better AI scheduling

---

## Main UI Changes

### Step 2: Staffing Requirements (completely redesigned)

**Before:**
- Enter required staff per role for each day individually
- Day-level granularity only
- Lots of repetitive input

**After:**
- Create reusable staffing patterns
- Select day groups (weekdays, weekends, all days, or custom)
- Define multiple time periods per pattern
- Specify staff requirements per role for each time period
- Quick actions: "Weekdays", "Weekend", "All Days" buttons
- Add/remove time periods dynamically
- Add/remove staffing patterns

**Example workflow:**
1. Add Pattern 1: Monday-Friday
   - 07:00-11:00: 1 Shift Leader, 2 Baristas, 1 Cafe Assistant
   - 11:00-15:00: 1 Shift Leader, 3 Baristas, 2 Cafe Assistants
   - 15:00-18:00: 1 Shift Leader, 2 Baristas, 1 Cafe Assistant
2. Add Pattern 2: Saturday-Sunday
   - 08:00-14:00: 1 Shift Leader, 2 Baristas, 1 Cafe Assistant

### Step 3: Staff Availability (completely redesigned)

**Before:**
- Enter min/max hours per employee per day
- No actual time information (couldn't distinguish 08:00-16:00 from 12:00-20:00)

**After:**
- **Weekly Working Hours Section** (per employee):
  - Target weekly hours
  - Maximum weekly hours
  
- **Daily Availability Section** (per employee, per day):
  - Mark day as available/unavailable
  - Add time periods (e.g., 08:00-18:00)
  - Support for multiple periods per day
  - "Copy to Weekdays" shortcut for quick setup
  - Add/remove availability periods

**Example workflow for one employee:**
1. Set target weekly hours: 25
2. Set max weekly hours: 30
3. Monday: Add period 08:00-18:00, click "Copy to Weekdays"
4. Saturday/Sunday: Leave unmarked (unavailable)

---

## Data Model Changes

### Staffing Requirements

**Old Structure:**
```javascript
shiftRequirements = {
  "Monday": {
    "Shift Leader": 1,
    "Barista": 2,
    "Cafe Assistant": 1
  },
  "Tuesday": { ... },
  // ... repeated for each day
}
```

**New Structure:**
```javascript
staffingPatterns = [
  {
    id: 1234567890,
    days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    timePeriods: [
      {
        id: 1234567891,
        startTime: "07:00",
        endTime: "11:00",
        requirements: {
          "Shift Leader": "1",
          "Barista": "2",
          "Cafe Assistant": "1"
        }
      },
      {
        id: 1234567892,
        startTime: "11:00",
        endTime: "15:00",
        requirements: {
          "Shift Leader": "1",
          "Barista": "3",
          "Cafe Assistant": "2"
        }
      }
    ]
  }
]
```

### Employee Availability

**Old Structure:**
```javascript
availability = {
  "John Smith": {
    "Monday": { minHours: "8", maxHours: "8" },
    "Tuesday": { minHours: "6", maxHours: "8" },
    // ... repeated for each day
  }
}
```

**New Structure:**
```javascript
availability = {
  "John Smith": {
    targetWeeklyHours: "25",
    maxWeeklyHours: "30",
    availability: {
      monday: [
        { id: 123, startTime: "08:00", endTime: "18:00" }
      ],
      tuesday: [
        { id: 124, startTime: "08:00", endTime: "18:00" }
      ],
      wednesday: [],  // unavailable
      thursday: [
        { id: 125, startTime: "12:00", endTime: "18:00" }
      ],
      friday: [
        { id: 126, startTime: "08:00", endTime: "18:00" }
      ],
      saturday: [],
      sunday: []
    }
  }
}
```

---

## Backend/API Changes

### Request Payload
Changed from `{ employees, shiftRequirements, availability }` to `{ employees, staffingPatterns, availability }`

### Prompt Construction
The OpenAI prompt is now much more explicit and structured:

**Before (simplified):**
```
Generate a weekly schedule respecting min/max hours, roles, and availability.
Input: [JSON dump]
```

**After (structured sections):**
```
=== EMPLOYEES ===
- John Smith (Shift Leader)
- Sarah Johnson (Barista)

=== STAFFING REQUIREMENTS ===
Pattern 1: Monday, Tuesday, Wednesday, Thursday, Friday
  07:00 - 11:00: Requires 1 Shift Leader, 2 Baristas, 1 Cafe Assistant
  11:00 - 15:00: Requires 1 Shift Leader, 3 Baristas, 2 Cafe Assistants
  15:00 - 18:00: Requires 1 Shift Leader, 2 Baristas, 1 Cafe Assistant

=== STAFF AVAILABILITY ===
John Smith:
  Target weekly hours: 25
  Maximum weekly hours: 30
  Monday: Available 08:00 - 18:00
  Tuesday: Available 08:00 - 18:00
  Wednesday: Unavailable
  [...]

=== INSTRUCTIONS ===
Generate a schedule that:
1. Assigns staff to shifts only during their available time periods
2. Meets the required number of staff for each role during each time period
3. Respects each employee's weekly hour constraints
4. Assigns employees only to roles they are qualified for
5. Distributes work fairly across the team
```

This makes the AI's job much clearer and should produce better scheduling results.

---

## Validation Added

### Staffing Patterns Validation
- At least one day must be selected per pattern
- Start and end times are required
- End time must be later than start time
- At least one role must have staff required > 0
- Staff counts cannot be negative

### Availability Validation
- Target weekly hours cannot be negative
- Maximum weekly hours cannot be negative
- Target hours should not exceed maximum hours
- Availability periods require both start and end times
- End time must be later than start time

All validation errors are displayed in user-friendly language with specific details about which pattern/employee/day has issues.

---

## Assumptions Made

1. **Single availability period per day is primary use case**
   - UI supports multiple periods per day (up to 3)
   - But simplified UX assumes most employees work one continuous block per day
   - Data model fully supports multiple periods for future enhancement

2. **Day grouping shortcuts**
   - "Weekdays" = Monday-Friday
   - "Weekend" = Saturday-Sunday
   - These are hardcoded but appropriate for the cafe context

3. **Role names remain dynamic**
   - Did not hardcode "Manager/Barista/Kitchen"
   - Uses the existing `roles` array defined at component level
   - Roles are still hardcoded in the component but kept the same structure

4. **Time inputs use HTML5 time picker**
   - Provides native time selection UI
   - 24-hour format
   - Works well on mobile

5. **No business hours validation**
   - Did not validate time periods against business opening hours
   - This would require business hours to be captured in Step 1
   - Could be added as future enhancement

6. **Backward compatibility not preserved**
   - Completely replaced old data structures
   - Existing saved data (if any localStorage) would not migrate
   - This is acceptable for a prototype/early-stage app

---

## Testing

- ✅ Build completes successfully
- ✅ Tests pass (updated tests for new structure)
- ✅ No linter errors
- ✅ TypeScript not used (kept as JavaScript like original)

---

## What Still Needs Implementation

### Short-term (mentioned in requirements)
- None - all requirements have been implemented

### Medium-term (nice-to-have)
1. **Default/template patterns** - Pre-populate common cafe patterns
2. **Pattern copying** - Copy entire patterns between day groups
3. **Bulk availability editing** - Set same availability for multiple employees
4. **Validation against business hours** - If business hours are added to setup
5. **Multiple availability periods UI** - Currently limited to 3 periods, could support unlimited
6. **Undo/redo for pattern editing**
7. **Pattern naming** - Let users name patterns like "Weekday Rush" vs "Weekend"

### Long-term (architectural)
1. **Local storage persistence** - Save draft rotas
2. **Data migration** - If moving to database/backend storage
3. **Historical data handling** - How to handle existing rotas when data model changes

---

## Usage Example

### For a typical cafe manager:

**Step 2: Staffing Requirements**
1. Click "+ Add Staffing Pattern"
2. Click "Weekdays" button to select Mon-Fri
3. Set first time period: 07:00-11:00
   - Shift Leader: 1
   - Barista: 2
   - Cafe Assistant: 1
4. Click "+ Add Time Period"
5. Set second time period: 11:00-15:00
   - Shift Leader: 1
   - Barista: 3
   - Cafe Assistant: 2
6. Click "+ Add Time Period"
7. Set third time period: 15:00-18:00
   - Shift Leader: 1
   - Barista: 2
   - Cafe Assistant: 1
8. Click "+ Add Another Staffing Pattern"
9. Click "Weekend" button to select Sat-Sun
10. Set weekend time period: 08:00-14:00
    - Shift Leader: 1
    - Barista: 2
    - Cafe Assistant: 1
11. Click "Save All"

**Step 3: Staff Availability**
For each employee:
1. Enter target weekly hours (e.g., 25)
2. Enter max weekly hours (e.g., 30)
3. For Monday, click "Mark Available"
4. Set time: 08:00-18:00
5. Click "Copy to Weekdays"
6. Leave Saturday/Sunday unmarked if unavailable
7. Repeat for next employee

Much faster than entering 7 separate day entries per employee!

---

## Notes

- The UI follows the existing design language (Tailwind CSS)
- Reused existing components (Input, Button, Card)
- Maintained existing state management approach (useState)
- No new dependencies added
- Code is clean and well-structured for future maintenance
- All user-facing text avoids technical jargon
