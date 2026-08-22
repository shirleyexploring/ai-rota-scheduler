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
  const [editingIndex, setEditingIndex] = useState(null);
  const [editingOriginalName, setEditingOriginalName] = useState(null);
  const [isSaved, setIsSaved] = useState(false);
  
  // New staffing requirements structure: array of day-group patterns with time periods
  const [staffingPatterns, setStaffingPatterns] = useState([]);
  const [allRequirementsSaved, setAllRequirementsSaved] = useState(false);
  
  const [days] = useState(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
  
  // New availability structure: weekly hours + time-based availability
  const [availability, setAvailability] = useState({});
  const [availabilitySaved, setAvailabilitySaved] = useState(false);
  
  const [schedule, setSchedule] = useState([]);
  const [rotaWarnings, setRotaWarnings] = useState([]);
  const [generateError, setGenerateError] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  async function onGenerate() {
    const payload = { employees, staffingPatterns, availability };
    setIsGenerating(true);
    setGenerateError('');
    try {
      const result = await fetchRota(payload);
      setSchedule(result.schedule || []);
      setRotaWarnings(result.warnings || []);
    } catch (e) {
      console.error('Rota generation error', e);
      setSchedule([]);
      setRotaWarnings([]);
      setGenerateError(
        'Could not generate a rota right now. Please check your staffing setup and try again.'
      );
    } finally {
      setIsGenerating(false);
    }
  }

  const handleAddEmployee = () => {
    if (newEmployee.name.trim()) {
    setEmployees(prev => [...prev, newEmployee]);
    setAvailability(prev => ({
      ...prev,
      [newEmployee.name]: {
        targetWeeklyHours: "",
        maxWeeklyHours: "",
        availability: {
          monday: [],
          tuesday: [],
          wednesday: [],
          thursday: [],
          friday: [],
          saturday: [],
          sunday: []
        }
      }
    }));
    setNewEmployee({ name: "", role: roles[0] });
    setIsSaved(false); // Reset saved state when adding new employee
  }
  };

  const handleDeleteEmployee = (index) => {
    const employeeToDelete = employees[index];
    setEmployees(prev => prev.filter((_, i) => i !== index));
    setAvailability(prev => {
      const newAvail = { ...prev };
      delete newAvail[employeeToDelete.name];
      return newAvail;
    });
    setIsSaved(false); // Reset saved state when deleting
  };

  const handleEditEmployee = (index, field, value) => {
    setEmployees(prev => prev.map((emp, i) => 
      i === index ? { ...emp, [field]: value } : emp
    ));
  };

  const handleStartEdit = (index) => {
    setEditingIndex(index);
    setEditingOriginalName(employees[index].name);
  };

  const handleSaveEdit = (index) => {
    const updatedEmployee = employees[index];
    
    // Update availability mapping if name changed
    if (editingOriginalName && editingOriginalName !== updatedEmployee.name) {
      setAvailability(prev => {
        const newAvail = { ...prev };
        newAvail[updatedEmployee.name] = prev[editingOriginalName];
        delete newAvail[editingOriginalName];
        return newAvail;
      });
    }
    
    setEditingIndex(null);
    setEditingOriginalName(null);
  };

  const handleSaveAll = () => {
    setIsSaved(true);
    setEditingIndex(null);
  };

  // === VALIDATION HELPERS ===
  
  const validateStaffingPatterns = () => {
    const errors = [];
    
    staffingPatterns.forEach((pattern, idx) => {
      if (pattern.days.length === 0) {
        errors.push(`Pattern ${idx + 1}: Please select at least one day`);
      }
      
      pattern.timePeriods.forEach((period, pIdx) => {
        if (!period.startTime || !period.endTime) {
          errors.push(`Pattern ${idx + 1}, Period ${pIdx + 1}: Start and end times are required`);
        } else if (period.startTime >= period.endTime) {
          errors.push(`Pattern ${idx + 1}, Period ${pIdx + 1}: End time must be later than start time`);
        }
        
        const hasAnyRequirement = Object.values(period.requirements).some(val => val && parseInt(val) > 0);
        if (!hasAnyRequirement) {
          errors.push(`Pattern ${idx + 1}, Period ${pIdx + 1}: At least one role must have staff required`);
        }
        
        Object.entries(period.requirements).forEach(([role, count]) => {
          if (count && parseInt(count) < 0) {
            errors.push(`Pattern ${idx + 1}, Period ${pIdx + 1}: ${role} count cannot be negative`);
          }
        });
      });
    });
    
    return errors;
  };

  const validateAvailability = () => {
    const errors = [];
    
    employees.forEach(emp => {
      const empAvail = availability[emp.name];
      if (!empAvail) {
        errors.push(`${emp.name}: No availability data found`);
        return;
      }
      
      const target = parseFloat(empAvail.targetWeeklyHours);
      const max = parseFloat(empAvail.maxWeeklyHours);
      
      if (target && target < 0) {
        errors.push(`${emp.name}: Target weekly hours cannot be negative`);
      }
      if (max && max < 0) {
        errors.push(`${emp.name}: Maximum weekly hours cannot be negative`);
      }
      if (target && max && target > max) {
        errors.push(`${emp.name}: Target weekly hours should not exceed maximum weekly hours`);
      }
      
      const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
      const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      
      days.forEach((dayKey, idx) => {
        const periods = empAvail.availability?.[dayKey] || [];
        periods.forEach((period, pIdx) => {
          if (!period.startTime || !period.endTime) {
            errors.push(`${emp.name} - ${dayNames[idx]}, Period ${pIdx + 1}: Start and end times are required`);
          } else if (period.startTime >= period.endTime) {
            errors.push(`${emp.name} - ${dayNames[idx]}, Period ${pIdx + 1}: End time must be later than start time`);
          }
        });
      });
    });
    
    return errors;
  };

  // === STAFFING PATTERNS HANDLERS ===
  
  const addStaffingPattern = () => {
    setStaffingPatterns(prev => [...prev, {
      id: Date.now(),
      days: [],
      timePeriods: [{
        id: Date.now(),
        startTime: "",
        endTime: "",
        requirements: roles.reduce((acc, role) => {
          acc[role] = "";
          return acc;
        }, {})
      }]
    }]);
    setAllRequirementsSaved(false);
  };

  const removeStaffingPattern = (patternId) => {
    setStaffingPatterns(prev => prev.filter(p => p.id !== patternId));
  };

  const updatePatternDays = (patternId, selectedDays) => {
    setStaffingPatterns(prev => prev.map(p => 
      p.id === patternId ? { ...p, days: selectedDays } : p
    ));
  };

  const addTimePeriod = (patternId) => {
    setStaffingPatterns(prev => prev.map(p => {
      if (p.id === patternId) {
        return {
          ...p,
          timePeriods: [...p.timePeriods, {
            id: Date.now(),
            startTime: "",
            endTime: "",
            requirements: roles.reduce((acc, role) => {
              acc[role] = "";
              return acc;
            }, {})
          }]
        };
      }
      return p;
    }));
  };

  const removeTimePeriod = (patternId, periodId) => {
    setStaffingPatterns(prev => prev.map(p => {
      if (p.id === patternId) {
        return {
          ...p,
          timePeriods: p.timePeriods.filter(tp => tp.id !== periodId)
        };
      }
      return p;
    }));
  };

  const updateTimePeriod = (patternId, periodId, field, value) => {
    setStaffingPatterns(prev => prev.map(p => {
      if (p.id === patternId) {
        return {
          ...p,
          timePeriods: p.timePeriods.map(tp => {
            if (tp.id === periodId) {
              if (field === 'startTime' || field === 'endTime') {
                return { ...tp, [field]: value };
              } else {
                // It's a role requirement
                return {
                  ...tp,
                  requirements: {
                    ...tp.requirements,
                    [field]: value
                  }
                };
              }
            }
            return tp;
          })
        };
      }
      return p;
    }));
  };

  const [requirementsErrors, setRequirementsErrors] = useState([]);

  const handleSaveAllRequirements = () => {
    const errors = validateStaffingPatterns();
    if (errors.length > 0) {
      setRequirementsErrors(errors);
      return;
    }
    setRequirementsErrors([]);
    setAllRequirementsSaved(true);
  };

  // === AVAILABILITY HANDLERS ===

  const updateWeeklyHours = (employeeName, field, value) => {
    setAvailability(prev => ({
      ...prev,
      [employeeName]: {
        ...prev[employeeName],
        [field]: value
      }
    }));
  };

  const updateEmployeeAvailability = (employeeName, dayKey, periods) => {
    setAvailability(prev => ({
      ...prev,
      [employeeName]: {
        ...prev[employeeName],
        availability: {
          ...prev[employeeName].availability,
          [dayKey]: periods
        }
      }
    }));
  };

  const addAvailabilityPeriod = (employeeName, dayKey) => {
    const currentPeriods = availability[employeeName]?.availability[dayKey] || [];
    updateEmployeeAvailability(employeeName, dayKey, [
      ...currentPeriods,
      { id: Date.now(), startTime: "", endTime: "" }
    ]);
  };

  const removeAvailabilityPeriod = (employeeName, dayKey, periodId) => {
    const currentPeriods = availability[employeeName]?.availability[dayKey] || [];
    updateEmployeeAvailability(
      employeeName,
      dayKey,
      currentPeriods.filter(p => p.id !== periodId)
    );
  };

  const updateAvailabilityPeriod = (employeeName, dayKey, periodId, field, value) => {
    const currentPeriods = availability[employeeName]?.availability[dayKey] || [];
    updateEmployeeAvailability(
      employeeName,
      dayKey,
      currentPeriods.map(p => p.id === periodId ? { ...p, [field]: value } : p)
    );
  };

  const copyAvailabilityToWeekdays = (employeeName, sourceDayKey) => {
    const sourcePeriodsData = availability[employeeName]?.availability[sourceDayKey] || [];
    const weekdayKeys = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
    
    setAvailability(prev => ({
      ...prev,
      [employeeName]: {
        ...prev[employeeName],
        availability: {
          ...prev[employeeName].availability,
          ...weekdayKeys.reduce((acc, dayKey) => {
            acc[dayKey] = sourcePeriodsData.map(p => ({ ...p, id: Date.now() + Math.random() }));
            return acc;
          }, {})
        }
      }
    }));
  };

  const [availabilityErrors, setAvailabilityErrors] = useState([]);

  const handleSaveAllAvailability = () => {
    const errors = validateAvailability();
    if (errors.length > 0) {
      setAvailabilityErrors(errors);
      return;
    }
    setAvailabilityErrors([]);
    setAvailabilitySaved(true);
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
                disabled={isSaved}
              />
              <select
                value={newEmployee.role}
                onChange={(e) => setNewEmployee({ ...newEmployee, role: e.target.value })}
                className="border rounded px-2 py-1"
                disabled={isSaved}
              >
                {roles.map((role) => (
                  <option key={role}>{role}</option>
                ))}
              </select>
              <Button onClick={handleAddEmployee} disabled={isSaved}>Add</Button>
            </div>
            
            {employees.length > 0 && (
              <div className="mt-4">
                <table className="min-w-full table-auto border-collapse">
                  <thead>
                    <tr className="bg-gray-100">
                      <th className="border px-4 py-2 text-left">Name</th>
                      <th className="border px-4 py-2 text-left">Role</th>
                      <th className="border px-4 py-2 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employees.map((emp, i) => (
                      <tr key={i} className="hover:bg-gray-50">
                        <td className="border px-4 py-2">
                          {editingIndex === i ? (
                            <Input
                              value={emp.name}
                              onChange={(e) => handleEditEmployee(i, 'name', e.target.value)}
                              className="w-full"
                            />
                          ) : (
                            emp.name
                          )}
                        </td>
                        <td className="border px-4 py-2">
                          {editingIndex === i ? (
                            <select
                              value={emp.role}
                              onChange={(e) => handleEditEmployee(i, 'role', e.target.value)}
                              className="border rounded px-2 py-1 w-full"
                            >
                              {roles.map((role) => (
                                <option key={role}>{role}</option>
                              ))}
                            </select>
                          ) : (
                            emp.role
                          )}
                        </td>
                        <td className="border px-4 py-2 text-center">
                          {!isSaved && (
                            <div className="flex gap-2 justify-center">
                              {editingIndex === i ? (
                                <Button
                                  onClick={() => handleSaveEdit(i)}
                                  className="bg-green-600 hover:bg-green-700 text-sm px-3 py-1"
                                >
                                  Save
                                </Button>
                              ) : (
                                <Button
                                  onClick={() => handleStartEdit(i)}
                                  className="bg-yellow-600 hover:bg-yellow-700 text-sm px-3 py-1"
                                >
                                  Edit
                                </Button>
                              )}
                              <Button
                                onClick={() => handleDeleteEmployee(i)}
                                className="bg-red-600 hover:bg-red-700 text-sm px-3 py-1"
                                disabled={editingIndex === i}
                              >
                                Delete
                              </Button>
                            </div>
                          )}
                          {isSaved && <span className="text-gray-400">Locked</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            
            <div className="mt-4 flex gap-2">
              {!isSaved && employees.length > 0 && (
                <Button 
                  onClick={handleSaveAll}
                  className="bg-green-600 hover:bg-green-700"
                >
                  Save All
                </Button>
              )}
              {isSaved && (
                <>
                  <Button onClick={() => setStep(2)}>Next: Shift Requirements</Button>
                  <Button 
                    onClick={() => setIsSaved(false)}
                    className="bg-gray-600 hover:bg-gray-700"
                  >
                    Edit List
                  </Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card>
          <CardContent className="space-y-4 p-4">
            <h2 className="text-xl font-semibold mb-4">Step 2: Staffing Requirements</h2>
            <p className="text-sm text-gray-600 mb-4">
              Define how many staff you need for each role during different times of the day. Group days together to avoid repetition.
            </p>
            
            {requirementsErrors.length > 0 && (
              <div className="mb-4 p-3 bg-red-50 border border-red-300 rounded-lg">
                <p className="text-sm font-medium text-red-800 mb-2">Please fix the following issues:</p>
                <ul className="text-sm text-red-700 list-disc list-inside space-y-1">
                  {requirementsErrors.map((error, idx) => (
                    <li key={idx}>{error}</li>
                  ))}
                </ul>
              </div>
            )}
            
            {allRequirementsSaved && (
              <div className="mb-4 p-3 bg-green-50 border border-green-300 rounded-lg">
                <p className="text-sm text-green-800 font-medium">
                  ✓ All requirements saved! Click "Next: Staff Availability" to continue or "Edit Requirements" to make changes.
                </p>
              </div>
            )}
            
            {staffingPatterns.length === 0 && (
              <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
                <p className="text-gray-600 mb-4">No staffing patterns defined yet</p>
                <Button onClick={addStaffingPattern} disabled={allRequirementsSaved}>
                  + Add Staffing Pattern
                </Button>
              </div>
            )}
            
            {staffingPatterns.map((pattern, patternIndex) => (
              <div key={pattern.id} className="border rounded-lg p-4 mb-4 bg-white shadow-sm">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-semibold text-lg">Pattern {patternIndex + 1}</h3>
                  {!allRequirementsSaved && (
                    <Button
                      onClick={() => removeStaffingPattern(pattern.id)}
                      className="bg-red-600 hover:bg-red-700 text-sm px-3 py-1"
                    >
                      Remove Pattern
                    </Button>
                  )}
                </div>
                
                {/* Day Selection */}
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-2">Select Days:</label>
                  <div className="flex gap-2 mb-2 flex-wrap">
                    <Button
                      onClick={() => updatePatternDays(pattern.id, ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'])}
                      className="text-xs px-2 py-1 bg-gray-600 hover:bg-gray-700"
                      disabled={allRequirementsSaved}
                    >
                      Weekdays
                    </Button>
                    <Button
                      onClick={() => updatePatternDays(pattern.id, ['Saturday', 'Sunday'])}
                      className="text-xs px-2 py-1 bg-gray-600 hover:bg-gray-700"
                      disabled={allRequirementsSaved}
                    >
                      Weekend
                    </Button>
                    <Button
                      onClick={() => updatePatternDays(pattern.id, days)}
                      className="text-xs px-2 py-1 bg-gray-600 hover:bg-gray-700"
                      disabled={allRequirementsSaved}
                    >
                      All Days
                    </Button>
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    {days.map(day => (
                      <label key={day} className="flex items-center gap-1 text-sm">
                        <input
                          type="checkbox"
                          checked={pattern.days.includes(day)}
                          onChange={(e) => {
                            const newDays = e.target.checked
                              ? [...pattern.days, day]
                              : pattern.days.filter(d => d !== day);
                            updatePatternDays(pattern.id, newDays);
                          }}
                          disabled={allRequirementsSaved}
                          className="rounded"
                        />
                        {day}
                      </label>
                    ))}
                  </div>
                  {pattern.days.length === 0 && (
                    <p className="text-xs text-red-600 mt-1">Please select at least one day</p>
                  )}
                </div>
                
                {/* Time Periods */}
                <div className="space-y-3">
                  <label className="block text-sm font-medium">Time Periods:</label>
                  {pattern.timePeriods.map((period, periodIndex) => (
                    <div key={period.id} className="border border-gray-200 rounded p-3 bg-gray-50">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-medium">Period {periodIndex + 1}</span>
                        {!allRequirementsSaved && pattern.timePeriods.length > 1 && (
                          <Button
                            onClick={() => removeTimePeriod(pattern.id, period.id)}
                            className="bg-red-500 hover:bg-red-600 text-xs px-2 py-1"
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                      
                      <div className="flex gap-2 items-center mb-3">
                        <label className="text-sm">From:</label>
                        <Input
                          type="time"
                          value={period.startTime}
                          onChange={(e) => updateTimePeriod(pattern.id, period.id, 'startTime', e.target.value)}
                          className="w-32"
                          disabled={allRequirementsSaved}
                        />
                        <label className="text-sm">To:</label>
                        <Input
                          type="time"
                          value={period.endTime}
                          onChange={(e) => updateTimePeriod(pattern.id, period.id, 'endTime', e.target.value)}
                          className="w-32"
                          disabled={allRequirementsSaved}
                        />
                      </div>
                      
                      <div className="space-y-2">
                        {roles.map(role => (
                          <div key={role} className="flex items-center gap-2">
                            <label className="w-32 text-sm">{role}:</label>
                            <Input
                              type="number"
                              min="0"
                              value={period.requirements[role] || ""}
                              onChange={(e) => updateTimePeriod(pattern.id, period.id, role, e.target.value)}
                              className="w-20"
                              placeholder="0"
                              disabled={allRequirementsSaved}
                            />
                            <span className="text-sm text-gray-500">staff needed</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                  
                  {!allRequirementsSaved && (
                    <Button
                      onClick={() => addTimePeriod(pattern.id)}
                      className="bg-blue-600 hover:bg-blue-700 text-sm w-full"
                    >
                      + Add Time Period
                    </Button>
                  )}
                </div>
              </div>
            ))}
            
            {staffingPatterns.length > 0 && !allRequirementsSaved && (
              <Button
                onClick={addStaffingPattern}
                className="bg-blue-600 hover:bg-blue-700 w-full"
              >
                + Add Another Staffing Pattern
              </Button>
            )}
            
            <div className="border-t pt-4 mt-6 flex gap-2 justify-between">
              <Button 
                onClick={() => setStep(1)}
                className="bg-gray-600 hover:bg-gray-700"
              >
                Back
              </Button>
              <div className="flex gap-2">
                {!allRequirementsSaved ? (
                  <Button 
                    onClick={handleSaveAllRequirements}
                    className="bg-green-600 hover:bg-green-700"
                    disabled={staffingPatterns.length === 0}
                  >
                    Save All
                  </Button>
                ) : (
                  <>
                    <Button onClick={() => setStep(3)}>Next: Staff Availability</Button>
                    <Button 
                      onClick={() => setAllRequirementsSaved(false)}
                      className="bg-gray-600 hover:bg-gray-700"
                    >
                      Edit Requirements
                    </Button>
                  </>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 3 && (
  <Card className="mb-4">
    <CardContent className="space-y-4 p-4">
      <h2 className="text-xl font-semibold mb-4">
        Step 3: Staff Availability
      </h2>
      <p className="text-sm text-gray-600 mb-4">
        Set weekly working hours and daily availability windows for each staff member.
      </p>
      
      {availabilityErrors.length > 0 && (
        <div className="mb-4 p-3 bg-red-50 border border-red-300 rounded-lg">
          <p className="text-sm font-medium text-red-800 mb-2">Please fix the following issues:</p>
          <ul className="text-sm text-red-700 list-disc list-inside space-y-1">
            {availabilityErrors.map((error, idx) => (
              <li key={idx}>{error}</li>
            ))}
          </ul>
        </div>
      )}
      
      {availabilitySaved && (
        <div className="mb-4 p-3 bg-green-50 border border-green-300 rounded-lg">
          <p className="text-sm text-green-800 font-medium">
            ✓ All availability saved! Click "Generate Rota" to continue or "Edit Availability" to make changes.
          </p>
        </div>
      )}
      
      {employees.map((emp) => {
        const empAvail = availability[emp.name] || { targetWeeklyHours: "", maxWeeklyHours: "", availability: {} };
        
        return (
          <div key={emp.name} className="border rounded-lg p-4 mb-4 bg-white shadow-sm">
            <div className="mb-4">
              <h3 className="font-semibold text-lg mb-3">{emp.name} ({emp.role})</h3>
              
              {/* Weekly Hours */}
              <div className="bg-blue-50 border border-blue-200 rounded p-3 mb-4">
                <h4 className="font-medium text-sm mb-2">Weekly Working Hours</h4>
                <div className="flex gap-4 items-center flex-wrap">
                  <div className="flex items-center gap-2">
                    <label className="text-sm">Target hours per week:</label>
                    <Input
                      type="number"
                      min="0"
                      max="168"
                      value={empAvail.targetWeeklyHours}
                      onChange={(e) => updateWeeklyHours(emp.name, 'targetWeeklyHours', e.target.value)}
                      className="w-20"
                      placeholder="0"
                      disabled={availabilitySaved}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-sm">Maximum hours per week:</label>
                    <Input
                      type="number"
                      min="0"
                      max="168"
                      value={empAvail.maxWeeklyHours}
                      onChange={(e) => updateWeeklyHours(emp.name, 'maxWeeklyHours', e.target.value)}
                      className="w-20"
                      placeholder="0"
                      disabled={availabilitySaved}
                    />
                  </div>
                </div>
              </div>
              
              {/* Daily Availability */}
              <h4 className="font-medium text-sm mb-2">Daily Availability</h4>
              <div className="space-y-2">
                {days.map(day => {
                  const dayKey = day.toLowerCase();
                  const dayPeriods = empAvail.availability[dayKey] || [];
                  
                  return (
                    <div key={day} className="border border-gray-200 rounded p-3 bg-gray-50">
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-medium text-sm">{day}</span>
                        {!availabilitySaved && dayPeriods.length === 0 && (
                          <div className="flex gap-2">
                            <Button
                              onClick={() => addAvailabilityPeriod(emp.name, dayKey)}
                              className="bg-green-600 hover:bg-green-700 text-xs px-2 py-1"
                            >
                              Mark Available
                            </Button>
                            {dayKey === 'monday' && (
                              <Button
                                onClick={() => copyAvailabilityToWeekdays(emp.name, dayKey)}
                                className="bg-blue-600 hover:bg-blue-700 text-xs px-2 py-1"
                              >
                                Copy to Weekdays
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                      
                      {dayPeriods.length === 0 && (
                        <p className="text-xs text-gray-500">Unavailable</p>
                      )}
                      
                      {dayPeriods.map((period, idx) => (
                        <div key={period.id || idx} className="flex items-center gap-2 mb-2">
                          <label className="text-sm">From:</label>
                          <Input
                            type="time"
                            value={period.startTime}
                            onChange={(e) => updateAvailabilityPeriod(emp.name, dayKey, period.id, 'startTime', e.target.value)}
                            className="w-32"
                            disabled={availabilitySaved}
                          />
                          <label className="text-sm">To:</label>
                          <Input
                            type="time"
                            value={period.endTime}
                            onChange={(e) => updateAvailabilityPeriod(emp.name, dayKey, period.id, 'endTime', e.target.value)}
                            className="w-32"
                            disabled={availabilitySaved}
                          />
                          {!availabilitySaved && (
                            <>
                              <Button
                                onClick={() => removeAvailabilityPeriod(emp.name, dayKey, period.id)}
                                className="bg-red-500 hover:bg-red-600 text-xs px-2 py-1"
                              >
                                Remove
                              </Button>
                              {dayKey === 'monday' && idx === 0 && (
                                <Button
                                  onClick={() => copyAvailabilityToWeekdays(emp.name, dayKey)}
                                  className="bg-blue-600 hover:bg-blue-700 text-xs px-2 py-1"
                                >
                                  Copy to Weekdays
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      ))}
                      
                      {!availabilitySaved && dayPeriods.length > 0 && dayPeriods.length < 3 && (
                        <Button
                          onClick={() => addAvailabilityPeriod(emp.name, dayKey)}
                          className="bg-green-600 hover:bg-green-700 text-xs px-2 py-1 mt-1"
                        >
                          + Add Another Period
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })}
      
      <div className="border-t pt-4 mt-6 flex gap-2 justify-between">
        <Button 
          onClick={() => setStep(2)}
          className="bg-gray-600 hover:bg-gray-700"
        >
          Back
        </Button>
        <div className="flex gap-2">
          {!availabilitySaved ? (
            <Button 
              onClick={handleSaveAllAvailability}
              className="bg-green-600 hover:bg-green-700"
            >
              Save All
            </Button>
          ) : (
            <>
              <Button onClick={() => onGenerate()} disabled={isGenerating}>
                {isGenerating ? 'Generating…' : 'Generate Rota'}
              </Button>
              <Button 
                onClick={() => setAvailabilitySaved(false)}
                className="bg-gray-600 hover:bg-gray-700"
              >
                Edit Availability
              </Button>
            </>
          )}
        </div>
      </div>
    </CardContent>
  </Card>
)}
      
      {generateError && (
        <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded text-red-800">
          {generateError}
        </div>
      )}

      {rotaWarnings.length > 0 && (
        <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded">
          <h3 className="text-lg font-semibold mb-2 text-amber-900">
            Staffing gaps
          </h3>
          <ul className="list-disc list-inside space-y-1 text-amber-900">
            {rotaWarnings.map((warning, idx) => (
              <li key={idx}>
                {warning.message ||
                  `${warning.day} ${warning.startTime}-${warning.endTime} needs ${warning.required} ${warning.roleId}${warning.required === 1 ? '' : 's'}, but only ${warning.assigned} available staff could be assigned.`}
              </li>
            ))}
          </ul>
        </div>
      )}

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

