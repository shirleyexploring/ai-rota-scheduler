// RotaSchedulerApp.jsx
import React, { useState } from "react";
import Input from "./ui/Input";
import Button  from "./ui/Button";
import { Card, CardContent } from "./ui/Card";
import { fetchRota } from '../api/schedule';

const roles = ["Shift Leader", "Barista", "Cafe Assistant"];

export default function RotaSchedulerApp() {
  const [step, setStep] = useState(1);
  const [employees, setEmployees] = useState([]);
  const [newEmployee, setNewEmployee] = useState({ name: "", role: roles[0] });
  const [shiftRequirements, setShiftRequirements] = useState({});
  const [days] = useState(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
  const [availability, setAvailability] = useState(
    employees.reduce((acc, e) => {
      acc[e.name] = days.reduce((dAcc, day) => {
        dAcc[day] = { start: "", end: "" };
        return dAcc;
      }, {});
      return acc;
    }, {})
  );
  const [schedule, setSchedule] = useState([]);

async function onGenerate() {
  const payload = { employees, shiftRequirements, availability };
  try {
    const result = await fetchRota(payload);
    setSchedule(result.schedule || []);
  } catch (e) {
    console.error("API error", e);
    setSchedule([]); // or stub
  }
};

  const handleAddEmployee = () => {
    if (newEmployee.name.trim()) {
    setEmployees(prev => [...prev, newEmployee]);
    setAvailability(prev => ({
      ...prev,
      [newEmployee.name]: days.reduce((dAcc, day) => {
        dAcc[day] = { start: "", end: "" };
        return dAcc;
      }, {})
    }));
    setNewEmployee({ name: "", role: roles[0] });
  }
  };

  const handleShiftRequirementChange = (day, role, value) => {
    setShiftRequirements((prev) => ({
      ...prev,
      [day]: {
        ...prev[day],
        [role]: parseInt(value) || 0
      }
    }));
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h1 className="text-3xl font-bold mb-4">Cafe Rota Scheduler</h1>

      {step === 1 && (
        <Card className="mb-4">
          <CardContent className="space-y-4 p-4">
            <h2 className="text-xl font-semibold">Step 1: Add Employees</h2>
            <div className="flex gap-2">
              <Input
                placeholder="Employee Name"
                value={newEmployee.name}
                onChange={(e) => setNewEmployee({ ...newEmployee, name: e.target.value })}
              />
              <select
                value={newEmployee.role}
                onChange={(e) => setNewEmployee({ ...newEmployee, role: e.target.value })}
                className="border rounded px-2 py-1"
              >
                {roles.map((role) => (
                  <option key={role}>{role}</option>
                ))}
              </select>
              <Button onClick={handleAddEmployee}>Add</Button>
            </div>
            <ul className="list-disc list-inside">
              {employees.map((emp, i) => (
                <li key={i}>{emp.name} ({emp.role})</li>
              ))}
            </ul>
            <Button onClick={() => setStep(2)} disabled={employees.length === 0}>Next: Shift Requirements</Button>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <CardContent className="space-y-4 p-4">
            <h2 className="text-xl font-semibold">Step 2: Shift Requirements</h2>
            {days.map((day) => (
              <div key={day} className="border-b pb-4 mb-4">
                <h3 className="font-bold mb-2">{day}</h3>
                {roles.map((role) => (
                  <div key={role} className="flex items-center gap-2 mb-2">
                    <label className="w-40">{role} needed:</label>
                    <Input
                      type="number"
                      min="0"
                      value={shiftRequirements[day]?.[role] || ""}
                      onChange={(e) => handleShiftRequirementChange(day, role, e.target.value)}
                      className="w-24"
                    />
                  </div>
                ))}
              </div>
            ))}
            <Button onClick={() => setStep(3)}>Next: Daily Hours</Button>
          </CardContent>
        </Card>
      )}

      {step === 3 && (
  <Card className="mb-4">
    <CardContent className="space-y-4 p-4">
      <h2 className="text-xl font-semibold mb-4">
        Step 3: Define Working Hours & Availability
      </h2>
      {employees.map((emp) => (
        <div key={emp.name} className="mb-6">
          <h3 className="font-semibold mb-2">{emp.name} ({emp.role})</h3>
          {days.map((day) => (
            <div key={day} className="flex items-center gap-2 mb-2">
              <label className="w-24">{day}:</label>
              <input
                type="time"
                value={availability[emp.name][day].start}
                onChange={(e) =>
                  setAvailability(prev => ({
                    ...prev,
                    [emp.name]: {
                      ...prev[emp.name],
                      [day]: {
                        ...prev[emp.name][day],
                        start: e.target.value
                      }
                    }
                  }))
                }
              />
              <span>–</span>
              <input
                type="time"
                value={availability[emp.name][day].end}
                onChange={(e) =>
                  setAvailability(prev => ({
                    ...prev,
                    [emp.name]: {
                      ...prev[emp.name],
                      [day]: {
                        ...prev[emp.name][day],
                        end: e.target.value
                      }
                    }
                  }))
                }
              />
            </div>
          ))}
        </div>
      ))}
      <Button onClick={() => onGenerate()} className="mt-4">
        Generate Rota
      </Button>
      <Button variant="secondary" className="ml-2" onClick={() => setStep(2)}>
        Back
      </Button>
    </CardContent>
  </Card>
)}
      <button
        onClick={onGenerate}
        className="mt-4 bg-green-500 text-white px-4 py-2 rounded"
      >
        Generate Rota
      </button>
      {schedule.length > 0 && (
  <div className="mt-8">
    <h2 className="text-2xl font-semibold mb-4">Generated Rota</h2>
    <table className="min-w-full table-auto border-collapse">
      <thead>
        <tr>
          <th className="border px-4 py-2">Day</th>
          <th className="border px-4 py-2">Shift</th>
          <th className="border px-4 py-2">Assignments</th>
        </tr>
      </thead>
      <tbody>
        {schedule.map((item, idx) => (
          <tr key={idx}>
            <td className="border px-4 py-2">{item.day}</td>
            <td className="border px-4 py-2">{item.shift}</td>
            <td className="border px-4 py-2">
              {item.assignments.join(', ')}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)}
    </div>
  );
}

