import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../../components/common/DashboardLayout';
import FaceVerificationModal from '../../components/common/FaceVerificationModal';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const employerNavItems = [
  { to: '/employer', end: true, label: 'Overview', icon: 'bi-grid-1x2' },
  { to: '/employer/post-job', label: 'Post a New Vacancy', icon: 'bi-plus-circle' },
  { to: '/employer/jobs', label: 'Manage Jobs', icon: 'bi-briefcase' },
  { to: '/employer/applicants', label: 'Applicant Pipeline', icon: 'bi-people' },
  { to: '/employer/attendance', label: 'Employee Attendance', icon: 'bi-clock-history' },
  { to: '/employer/employees', label: 'Staff Directory', icon: 'bi-person-badge' },
  { to: '/employer/profile', label: 'Company Profile', icon: 'bi-building' },
];

const STATUS_LIST = [
  {
    key: 'PRESENT',
    label: 'Present',
    short: 'P',
    btnClass: 'btn-success',
    outlineClass: 'btn-outline-success',
    badgeClass: 'bg-success text-white',
    softClass: 'badge-soft-success',
  },
  {
    key: 'HALF_DAY',
    label: 'Half Day',
    short: 'HD',
    btnClass: 'btn-info text-dark',
    outlineClass: 'btn-outline-info',
    badgeClass: 'bg-info text-dark',
    softClass: 'badge-soft-primary',
  },
  {
    key: 'ABSENT',
    label: 'Absent',
    short: 'A',
    btnClass: 'btn-danger',
    outlineClass: 'btn-outline-danger',
    badgeClass: 'bg-danger text-white',
    softClass: 'badge-soft-danger',
  },
];

const STATUS_MAP = Object.fromEntries(STATUS_LIST.map((s) => [s.key, s]));
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const toLocalDateKey = (d = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const normalizeRecordDate = (rawDate) => {
  if (!rawDate) return '';
  const str = String(rawDate);
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? '' : toLocalDateKey(parsed);
};

const formatDisplayDate = (dateKey) => {
  if (!dateKey) return '-';
  const parsed = new Date(`${dateKey}T00:00:00`);
  return Number.isNaN(parsed.getTime())
    ? dateKey
    : parsed.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
};

const formatDisplayTime = (timeValue) => {
  if (!timeValue) return '-';
  const parsed = new Date(timeValue);
  if (Number.isNaN(parsed.getTime())) return String(timeValue);
  return parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const calcWorkedHours = (startStr, endStr) => {
  if (!startStr || !endStr) return 0;
  const [sh, sm] = String(startStr).split(':').map(Number);
  const [eh, em] = String(endStr).split(':').map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return 0;
  let diff = (eh * 60 + em - (sh * 60 + sm)) / 60;
  if (diff <= 0) diff += 24;
  return Math.round(diff * 100) / 100;
};

const computeRecordWorkedAndOt = (rec, emp) => {
  if (!rec || rec.status === 'ABSENT') {
    return { workedHours: 0, overtimeHours: 0, stdHours: Number(emp?.standardHours) || 9 };
  }
  const stdHours =
    Number(
      emp?.standardHours ??
        rec.standardHours ??
        calcWorkedHours(emp?.shiftStart || '09:30', emp?.shiftEnd || '18:30')
    ) || 9;
  let workedHours = Number(rec.workedHours) || 0;
  if (rec.checkInTime && rec.checkOutTime) {
    const diff = (new Date(rec.checkOutTime).getTime() - new Date(rec.checkInTime).getTime()) / 3600000;
    if (diff > 0) workedHours = Math.round(diff * 100) / 100;
  }
  const extraFromHours = workedHours > stdHours ? Math.round((workedHours - stdHours) * 100) / 100 : 0;
  const overtimeHours = Math.max(Number(rec.overtimeHours) || 0, extraFromHours);
  return { workedHours, overtimeHours, stdHours };
};

const formatINR = (amount) => `₹${Math.round(Number(amount) || 0).toLocaleString('en-IN')}`;

const EmployerAttendance = () => {
  const { user } = useAuth();
  const todayKey = toLocalDateKey();
  const currentYear = new Date().getFullYear();
  const yearOptions = useMemo(
    () => [currentYear - 3, currentYear - 2, currentYear - 1, currentYear, currentYear + 1],
    [currentYear]
  );

  const [records, setRecords] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  // Calendar & View State
  const [activeView, setActiveView] = useState('CALENDAR'); // 'CALENDAR' | 'LOGS'
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [filterEmployeeId, setFilterEmployeeId] = useState('ALL');
  const [markingKey, setMarkingKey] = useState('');
  const [otDraftByEmp, setOtDraftByEmp] = useState({});
  const [timeDraftByEmp, setTimeDraftByEmp] = useState({});

  // Salary Slip Modal
  const [activeSlip, setActiveSlip] = useState(null);

  // Modals
  const [showFaceModal, setShowFaceModal] = useState(false);
  const [selectedEmpForFace, setSelectedEmpForFace] = useState(null);
  const [faceAction, setFaceAction] = useState('PUNCH_IN');

  const [showManualModal, setShowManualModal] = useState(false);
  const [manualForm, setManualForm] = useState({
    employeeId: '',
    date: todayKey,
    checkInTime: '09:30',
    checkOutTime: '18:30',
    overtimeHours: '0',
    status: 'PRESENT',
    notes: '',
  });
  const [submittingManual, setSubmittingManual] = useState(false);

  // Correction Modal
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const [selectedRecordForCorrection, setSelectedRecordForCorrection] = useState(null);
  const [correctionForm, setCorrectionForm] = useState({
    correctedCheckIn: '',
    correctedCheckOut: '',
    reason: '',
  });
  const [submittingCorrection, setSubmittingCorrection] = useState(false);

  const { success, error, warning } = useToast();

  const fetchData = async () => {
    try {
      const [recRes, empRes] = await Promise.all([
        api.get('/employer/attendance'),
        api.get('/employer/employees'),
      ]);

      if (recRes.success) setRecords(recRes.data || []);
      if (empRes.success) setEmployees(empRes.data || []);
    } catch (err) {
      console.error('Error fetching attendance:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const isSelectedToday = selectedDate === todayKey;

  const currentMonthPrefix = useMemo(() => {
    const y = calendarMonth.getFullYear();
    const m = String(calendarMonth.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }, [calendarMonth]);

  const monthTitle = useMemo(
    () => `${MONTH_NAMES[calendarMonth.getMonth()]} ${calendarMonth.getFullYear()}`,
    [calendarMonth]
  );

  const scopedRecords = useMemo(() => {
    if (filterEmployeeId === 'ALL') return records;
    return records.filter((r) => String(r.employeeId) === String(filterEmployeeId));
  }, [records, filterEmployeeId]);

  const recordsByDate = useMemo(() => {
    const map = new Map();
    scopedRecords.forEach((rec) => {
      const key = normalizeRecordDate(rec.date);
      if (!key) return;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(rec);
    });
    return map;
  }, [scopedRecords]);

  const employeeMap = useMemo(
    () => new Map(employees.map((e) => [String(e.id), e])),
    [employees]
  );

  const monthSummary = useMemo(() => {
    const counts = { PRESENT: 0, HALF_DAY: 0, ABSENT: 0, overtimeHours: 0, total: 0 };
    scopedRecords.forEach((rec) => {
      const key = normalizeRecordDate(rec.date);
      if (!key.startsWith(currentMonthPrefix)) return;
      counts.total += 1;
      const mappedStatus = rec.status === 'LATE' ? 'PRESENT' : rec.status;
      if (counts[mappedStatus] !== undefined) counts[mappedStatus] += 1;
      const emp = employeeMap.get(String(rec.employeeId));
      const { overtimeHours } = computeRecordWorkedAndOt(rec, emp);
      counts.overtimeHours += overtimeHours;
    });
    counts.overtimeHours = Math.round(counts.overtimeHours * 100) / 100;
    return counts;
  }, [scopedRecords, currentMonthPrefix, employeeMap]);

  const calendarCells = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOffset = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < firstDayOffset; i++) {
      cells.push({ empty: true, key: `empty-start-${i}` });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      cells.push({ empty: false, day, dateKey });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ empty: true, key: `empty-end-${cells.length}` });
    }
    return cells;
  }, [calendarMonth]);

  const selectedDateRecordsByEmp = useMemo(() => {
    const map = new Map();
    records.forEach((rec) => {
      if (normalizeRecordDate(rec.date) !== selectedDate) return;
      map.set(String(rec.employeeId), rec);
    });
    return map;
  }, [records, selectedDate]);

  const visibleEmployees = useMemo(() => {
    if (filterEmployeeId === 'ALL') return employees;
    return employees.filter((e) => String(e.id) === String(filterEmployeeId));
  }, [employees, filterEmployeeId]);

  // Automatic Month-Wise Salary Slips (counts full-day hours & adds excess hours above full-day time as overtime)
  const monthlySalarySlips = useMemo(() => {
    const companyName = user?.employerProfile?.companyName || user?.fullName || 'NextHire Employer';
    return visibleEmployees.map((emp) => {
      const empMonthRecords = records.filter(
        (rec) =>
          String(rec.employeeId) === String(emp.id) &&
          normalizeRecordDate(rec.date).startsWith(currentMonthPrefix)
      );

      let presentDays = 0;
      let halfDays = 0;
      let absentDays = 0;
      let totalWorkedHours = 0;
      let totalOtHours = 0;

      empMonthRecords.forEach((rec) => {
        if (rec.status === 'PRESENT' || rec.status === 'LATE') presentDays += 1;
        else if (rec.status === 'HALF_DAY') halfDays += 1;
        else if (rec.status === 'ABSENT') absentDays += 1;

        const { workedHours, overtimeHours } = computeRecordWorkedAndOt(rec, emp);
        totalWorkedHours += workedHours;
        totalOtHours += overtimeHours;
      });
      totalWorkedHours = Math.round(totalWorkedHours * 100) / 100;
      totalOtHours = Math.round(totalOtHours * 100) / 100;

      const payableDays = presentDays + halfDays * 0.5;
      const dailyWage = Math.max(0, Number(emp.dailyWage) || 0);
      const overtimeRate = Math.max(0, Number(emp.overtimeRate) || 0);
      const basePay = Math.round(payableDays * dailyWage);
      const overtimePay = Math.round(totalOtHours * overtimeRate);
      const netSalary = basePay + overtimePay;

      return {
        employee: {
          ...emp,
          mobile: emp.mobile || emp.phone || '-',
          address: emp.address || 'Not provided',
          shiftStart: emp.shiftStart || '09:30',
          shiftEnd: emp.shiftEnd || '18:30',
          standardHours: Number(emp.standardHours || calcWorkedHours(emp.shiftStart || '09:30', emp.shiftEnd || '18:30')) || 9,
        },
        companyName,
        monthLabel: monthTitle,
        monthPrefix: currentMonthPrefix,
        presentDays,
        halfDays,
        absentDays,
        payableDays,
        totalWorkedHours,
        totalOtHours,
        dailyWage,
        overtimeRate,
        basePay,
        overtimePay,
        netSalary,
        totalMarkedDays: empMonthRecords.length,
      };
    });
  }, [visibleEmployees, records, currentMonthPrefix, monthTitle, user]);

  const totalMonthlyPayroll = useMemo(
    () => monthlySalarySlips.reduce((sum, slip) => sum + slip.netSalary, 0),
    [monthlySalarySlips]
  );

  const selectedManualEmployee = useMemo(
    () => employees.find((e) => String(e.id) === String(manualForm.employeeId)) || null,
    [employees, manualForm.employeeId]
  );

  const manualWorkedHours = useMemo(() => {
    if (manualForm.status === 'ABSENT') return 0;
    return calcWorkedHours(manualForm.checkInTime, manualForm.checkOutTime);
  }, [manualForm.checkInTime, manualForm.checkOutTime, manualForm.status]);

  const manualTodayPayPreview = useMemo(() => {
    if (!selectedManualEmployee || manualForm.status === 'ABSENT') return 0;
    const dayFactor = manualForm.status === 'HALF_DAY' ? 0.5 : 1;
    const dayWage = Math.round((Number(selectedManualEmployee.dailyWage) || 0) * dayFactor);
    const otHrs = Math.max(0, Number(manualForm.overtimeHours) || 0);
    const otPay = Math.round(otHrs * (Number(selectedManualEmployee.overtimeRate) || 0));
    return dayWage + otPay;
  }, [selectedManualEmployee, manualForm.status, manualForm.overtimeHours]);

  const handleOpenFaceModal = (emp, action) => {
    if (!isSelectedToday) {
      warning(`Real-time attendance only allows punching for today (${formatDisplayDate(todayKey)}).`);
      return;
    }
    setSelectedEmpForFace(emp);
    setFaceAction(action);
    setShowFaceModal(true);
  };

  const openManualModalFor = (empId = '', existingRec = null) => {
    const targetEmpId = empId || employees[0]?.id || '';
    const empObj = employees.find((e) => String(e.id) === String(targetEmpId));
    const todayRec =
      existingRec ||
      records.find(
        (r) =>
          normalizeRecordDate(r.date) === todayKey &&
          String(r.employeeId) === String(targetEmpId)
      );
    const defaultStart = empObj?.shiftStart || '09:30';
    const defaultEnd = empObj?.shiftEnd || '18:30';

    setManualForm({
      employeeId: targetEmpId,
      date: todayKey,
      checkInTime: todayRec?.checkInTime
        ? new Date(todayRec.checkInTime).toTimeString().slice(0, 5)
        : defaultStart,
      checkOutTime: todayRec?.checkOutTime
        ? new Date(todayRec.checkOutTime).toTimeString().slice(0, 5)
        : defaultEnd,
      overtimeHours: String(todayRec?.overtimeHours ?? 0),
      status: todayRec?.status || 'PRESENT',
      notes: todayRec?.notes || '',
    });
    setShowManualModal(true);
  };

  const handleManualTimeOrEmployeeChange = (updates) => {
    setManualForm((prev) => {
      const next = { ...prev, ...updates };
      const emp = employees.find((e) => String(e.id) === String(next.employeeId));
      if (updates.employeeId !== undefined && emp) {
        const rec = records.find(
          (r) => normalizeRecordDate(r.date) === todayKey && String(r.employeeId) === String(emp.id)
        );
        next.checkInTime = rec?.checkInTime
          ? new Date(rec.checkInTime).toTimeString().slice(0, 5)
          : emp.shiftStart || '09:30';
        next.checkOutTime = rec?.checkOutTime
          ? new Date(rec.checkOutTime).toTimeString().slice(0, 5)
          : emp.shiftEnd || '18:30';
      }
      if (next.status === 'ABSENT') {
        next.overtimeHours = '0';
      } else if (
        updates.checkInTime !== undefined ||
        updates.checkOutTime !== undefined ||
        updates.employeeId !== undefined
      ) {
        const stdHrs = Number(emp?.standardHours) || calcWorkedHours(emp?.shiftStart || '09:30', emp?.shiftEnd || '18:30') || 9;
        const worked = calcWorkedHours(next.checkInTime, next.checkOutTime);
        const autoOt = worked > stdHrs ? Math.round((worked - stdHrs) * 100) / 100 : 0;
        next.overtimeHours = String(autoOt);
      }
      return next;
    });
  };

  const getEmployeeTimes = (emp, existingRec) => {
    const draft = timeDraftByEmp[emp.id];
    const checkIn =
      draft?.checkIn ??
      (existingRec?.checkInTime
        ? new Date(existingRec.checkInTime).toTimeString().slice(0, 5)
        : emp.shiftStart || '09:30');
    const checkOut =
      draft?.checkOut ??
      (existingRec?.checkOutTime
        ? new Date(existingRec.checkOutTime).toTimeString().slice(0, 5)
        : emp.shiftEnd || '18:30');
    return { checkIn, checkOut };
  };

  const getEmployeeOtInput = (emp, existingRec) => {
    if (otDraftByEmp[emp.id] !== undefined) return otDraftByEmp[emp.id];
    const { overtimeHours } = computeRecordWorkedAndOt(existingRec, emp);
    return String(overtimeHours);
  };

  const handleCardTimeChange = (emp, existingRec, field, value) => {
    const prevTimes = getEmployeeTimes(emp, existingRec);
    const nextTimes = { ...prevTimes, [field]: value };
    setTimeDraftByEmp((prev) => ({ ...prev, [emp.id]: nextTimes }));

    const stdHours =
      Number(emp.standardHours || calcWorkedHours(emp.shiftStart || '09:30', emp.shiftEnd || '18:30')) || 9;
    const worked = calcWorkedHours(nextTimes.checkIn, nextTimes.checkOut);
    const autoOt = worked > stdHours ? Math.round((worked - stdHours) * 100) / 100 : 0;
    setOtDraftByEmp((prev) => ({ ...prev, [emp.id]: String(autoOt) }));
  };

  const handleQuickMark = async (emp, statusKey) => {
    if (selectedDate !== todayKey) {
      warning(`Real-time attendance lock: you can only mark attendance for today (${formatDisplayDate(todayKey)}).`);
      return;
    }

    const reqKey = `${emp.id}_${todayKey}_${statusKey}`;
    setMarkingKey(reqKey);
    try {
      const existingRec = selectedDateRecordsByEmp.get(String(emp.id));
      const { checkIn, checkOut } = getEmployeeTimes(emp, existingRec);
      const stdHours =
        Number(emp.standardHours || calcWorkedHours(emp.shiftStart || '09:30', emp.shiftEnd || '18:30')) || 9;
      const worked = statusKey === 'ABSENT' ? 0 : calcWorkedHours(checkIn, checkOut);
      const extraFromTime = worked > stdHours ? Math.round((worked - stdHours) * 100) / 100 : 0;
      const rawOt = Number(getEmployeeOtInput(emp, existingRec));
      const overtimeHours =
        statusKey === 'ABSENT' ? 0 : Math.max(Number.isFinite(rawOt) ? rawOt : 0, extraFromTime);

      const payload = {
        employeeId: emp.id,
        date: todayKey,
        status: statusKey,
        overtimeHours,
        checkInTime: statusKey === 'ABSENT' ? '' : checkIn,
        checkOutTime: statusKey === 'ABSENT' ? '' : checkOut,
        notes: existingRec?.notes || 'Marked from Real-Time Attendance Calendar',
      };
      const res = await api.post('/employer/attendance/manual', payload);
      if (res.success) {
        success(
          `${emp.fullName}: ${STATUS_MAP[statusKey]?.label || statusKey}${overtimeHours > 0 ? ` (+${overtimeHours}h OT)` : ''} saved — salary slip updated!`
        );
        await fetchData();
      }
    } catch (err) {
      error(err.data?.message || err.message || 'Failed to mark attendance.');
    } finally {
      setMarkingKey('');
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!manualForm.employeeId) {
      warning('Please choose an employee.');
      return;
    }
    if (manualForm.date !== todayKey) {
      warning(`Real-time attendance can only be recorded for today (${todayKey}).`);
      return;
    }

    setSubmittingManual(true);
    try {
      const res = await api.post('/employer/attendance/manual', {
        ...manualForm,
        date: todayKey,
        overtimeHours:
          manualForm.status === 'ABSENT' ? 0 : Math.max(0, Number(manualForm.overtimeHours) || 0),
      });
      if (res.success) {
        success(res.message || 'Today attendance & auto payroll saved.');
        setSelectedDate(todayKey);
        setShowManualModal(false);
        fetchData();
      }
    } catch (err) {
      error(err.data?.message || err.message || 'Failed to record attendance.');
    } finally {
      setSubmittingManual(false);
    }
  };

  const handleCorrectionSubmit = async (e) => {
    e.preventDefault();
    if (!correctionForm.reason) {
      warning('Reason for attendance correction is required.');
      return;
    }

    setSubmittingCorrection(true);
    try {
      const res = await api.post('/employer/attendance/correction', {
        attendanceRecordId: selectedRecordForCorrection.id,
        ...correctionForm,
      });

      if (res.success) {
        success('Attendance correction recorded with audit history.');
        setShowCorrectionModal(false);
        fetchData();
      }
    } catch (err) {
      error(err.data?.message || err.message || 'Failed to submit correction.');
    } finally {
      setSubmittingCorrection(false);
    }
  };

  const openCorrection = (record) => {
    setSelectedRecordForCorrection(record);
    setCorrectionForm({
      correctedCheckIn: record.checkInTime ? new Date(record.checkInTime).toISOString().slice(0, 16) : '',
      correctedCheckOut: record.checkOutTime ? new Date(record.checkOutTime).toISOString().slice(0, 16) : '',
      reason: '',
    });
    setShowCorrectionModal(true);
  };

  const shiftMonth = (delta) => {
    setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const handleMonthSelect = (monthIndex) => {
    setCalendarMonth((prev) => new Date(prev.getFullYear(), Number(monthIndex), 1));
  };

  const handleYearSelect = (yearVal) => {
    setCalendarMonth((prev) => new Date(Number(yearVal), prev.getMonth(), 1));
  };

  const jumpToToday = () => {
    const now = new Date();
    setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDate(toLocalDateKey(now));
  };

  const handleDownloadSlip = (slip) => {
    const lines = [
      '================================================================',
      `                    OFFICIAL MONTHLY SALARY SLIP                `,
      '================================================================',
      `Employer / Company : ${slip.companyName}`,
      `Pay Period         : ${slip.monthLabel}`,
      `Generated Date     : ${formatDisplayDate(todayKey)}`,
      '----------------------------------------------------------------',
      `EMPLOYEE DETAILS`,
      `  Employee Name    : ${slip.employee.fullName}`,
      `  Employee Code    : ${slip.employee.employeeCode}`,
      `  Mobile No.       : ${slip.employee.mobile}`,
      `  Address          : ${slip.employee.address}`,
      `  Department/Role  : ${slip.employee.department || 'Operations'} / ${slip.employee.designation || 'Staff'}`,
      `  Duty Shift Time  : ${slip.employee.shiftStart} to ${slip.employee.shiftEnd} (${slip.employee.standardHours} hrs/day)`,
      '----------------------------------------------------------------',
      `ATTENDANCE & OVERTIME SUMMARY`,
      `  Present Days     : ${slip.presentDays}`,
      `  Half Days        : ${slip.halfDays} (0.5 day each)`,
      `  Absent Days      : ${slip.absentDays}`,
      `  Total Payable    : ${slip.payableDays} day(s)`,
      `  Overtime Hours   : ${slip.totalOtHours} hr(s)`,
      '----------------------------------------------------------------',
      `EARNINGS BREAKDOWN`,
      `  Full-Day Payment : ${formatINR(slip.dailyWage)} / day`,
      `  Overtime Rate    : ${formatINR(slip.overtimeRate)} / hr`,
      `  Base Wages Pay   : ${formatINR(slip.basePay)}`,
      `  Overtime Pay     : ${formatINR(slip.overtimePay)}`,
      '================================================================',
      `NET PAYABLE SALARY : ${formatINR(slip.netSalary)}`,
      '================================================================',
    ].join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Salary_Slip_${slip.employee.employeeCode}_${slip.monthPrefix}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const monthLogs = useMemo(
    () =>
      scopedRecords.filter((rec) =>
        normalizeRecordDate(rec.date).startsWith(currentMonthPrefix)
      ),
    [scopedRecords, currentMonthPrefix]
  );

  return (
    <DashboardLayout title="Real-Time Attendance, Overtime & Auto Salary Slips" navItems={employerNavItems}>
      {/* Top Action Bar & View Switcher */}
      <div className="card p-4 border-0 shadow-sm mb-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
              <h5 className="fw-bold mb-0">Real-Time Workforce Attendance &amp; Auto Salary Slips</h5>
              <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25">
                <i className="bi bi-broadcast me-1"></i>Live Today: {formatDisplayDate(todayKey)}
              </span>
            </div>
            <p className="text-muted small mb-0">
              Attendance can only be marked on today&apos;s date ({formatDisplayDate(todayKey)}). Check-in/out vs shift timing automatically calculates overtime and builds each employee&apos;s salary slip below.
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2 align-items-center">
            <div className="d-flex p-1 bg-light rounded-pill border gap-1">
              <button
                type="button"
                className={`btn btn-sm rounded-pill px-3 ${activeView === 'CALENDAR' ? 'btn-navy' : 'text-muted'}`}
                onClick={() => setActiveView('CALENDAR')}
              >
                <i className="bi bi-calendar3 me-1"></i>Calendar &amp; Salary Slips
              </button>
              <button
                type="button"
                className={`btn btn-sm rounded-pill px-3 ${activeView === 'LOGS' ? 'btn-navy' : 'text-muted'}`}
                onClick={() => setActiveView('LOGS')}
              >
                <i className="bi bi-table me-1"></i>{monthTitle} Logs ({monthLogs.length})
              </button>
            </div>

            <button
              className="btn btn-outline-navy btn-sm"
              onClick={() => openManualModalFor(employees[0]?.id || '')}
              disabled={employees.length === 0}
              title="Mark today's attendance with check-in/out & auto overtime"
            >
              <i className="bi bi-pencil-square me-1"></i>Today Entry &amp; OT
            </button>
            {employees.length > 0 && (
              <button
                className="btn btn-navy btn-sm"
                onClick={() => {
                  setSelectedDate(todayKey);
                  setShowFaceModal(true);
                  setSelectedEmpForFace(employees[0]);
                  setFaceAction('PUNCH_IN');
                }}
              >
                <i className="bi bi-camera me-1"></i>Today Face / PIN
              </button>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="card p-5 border-0 shadow-sm text-center">
          <div className="spinner-border text-primary mx-auto" role="status"></div>
        </div>
      ) : activeView === 'CALENDAR' ? (
        <>
          <div className="row g-4 mb-4">
            {/* Monthly Interactive Calendar */}
            <div className="col-lg-7">
              <div className="card p-4 border-0 shadow-sm h-100">
                {/* Calendar Month/Year Dropdown Header & Employee Filter */}
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      onClick={() => shiftMonth(-1)}
                      title="Previous Month"
                    >
                      <i className="bi bi-chevron-left"></i>
                    </button>

                    <select
                      className="form-select form-select-sm fw-bold"
                      style={{ width: '132px' }}
                      value={calendarMonth.getMonth()}
                      onChange={(e) => handleMonthSelect(e.target.value)}
                      aria-label="Select Month"
                    >
                      {MONTH_NAMES.map((mName, idx) => (
                        <option key={mName} value={idx}>
                          {mName}
                        </option>
                      ))}
                    </select>

                    <select
                      className="form-select form-select-sm fw-bold"
                      style={{ width: '92px' }}
                      value={calendarMonth.getFullYear()}
                      onChange={(e) => handleYearSelect(e.target.value)}
                      aria-label="Select Year"
                    >
                      {yearOptions.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      onClick={() => shiftMonth(1)}
                      title="Next Month"
                    >
                      <i className="bi bi-chevron-right"></i>
                    </button>
                    <button type="button" className="btn btn-info bg-opacity-25 text-dark btn-sm fw-semibold border" onClick={jumpToToday}>
                      Today
                    </button>
                  </div>

                  <select
                    className="form-select form-select-sm"
                    style={{ maxWidth: '210px' }}
                    value={filterEmployeeId}
                    onChange={(e) => setFilterEmployeeId(e.target.value)}
                  >
                    <option value="ALL">All Employees ({employees.length})</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.fullName} ({emp.employeeCode})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Monthly KPI Strip */}
                <div className="d-flex flex-wrap gap-2 mb-3">
                  {STATUS_LIST.map((s) => (
                    <span key={s.key} className={`badge ${s.softClass} px-3 py-2`}>
                      {s.label}: <strong>{monthSummary[s.key]}</strong>
                    </span>
                  ))}
                  <span className="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 px-3 py-2">
                    Overtime: <strong>{monthSummary.overtimeHours} hrs</strong>
                  </span>
                </div>

                {/* 7-Column Calendar Grid */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                    gap: '6px',
                  }}
                >
                  {WEEKDAYS.map((day) => (
                    <div
                      key={day}
                      className="text-center text-muted fw-semibold small py-1"
                      style={{ fontSize: '0.75rem' }}
                    >
                      {day}
                    </div>
                  ))}

                  {calendarCells.map((cell) => {
                    if (cell.empty) {
                      return <div key={cell.key} className="rounded-3 bg-light opacity-50" style={{ minHeight: '76px' }} />;
                    }

                    const dayRecords = recordsByDate.get(cell.dateKey) || [];
                    const isToday = cell.dateKey === todayKey;
                    const isFuture = cell.dateKey > todayKey;
                    const isSelected = cell.dateKey === selectedDate;
                    const statusCounts = STATUS_LIST.map((s) => ({
                      ...s,
                      count: dayRecords.filter((r) => r.status === s.key).length,
                    })).filter((s) => s.count > 0);
                    const dayOtTotal = Math.round(
                      dayRecords.reduce(
                        (acc, r) =>
                          acc +
                          computeRecordWorkedAndOt(r, employeeMap.get(String(r.employeeId)))
                            .overtimeHours,
                        0
                      ) * 100
                    ) / 100;

                    return (
                      <button
                        key={cell.dateKey}
                        type="button"
                        disabled={isFuture}
                        onClick={() => setSelectedDate(cell.dateKey)}
                        title={
                          isFuture
                            ? 'Future dates cannot be marked'
                            : isToday
                              ? 'Today — Real-time attendance active'
                              : 'Past date — Read-only history'
                        }
                        className={`text-start p-2 rounded-3 border position-relative d-flex flex-column justify-content-between ${
                          isFuture
                            ? 'border-light bg-light text-muted opacity-50'
                            : isSelected
                              ? 'border-primary bg-primary bg-opacity-10 shadow-sm'
                              : isToday
                                ? 'border-info bg-light'
                                : 'border-light-subtle bg-white'
                        }`}
                        style={{
                          minHeight: '76px',
                          cursor: isFuture ? 'not-allowed' : 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <div className="d-flex justify-content-between align-items-center w-100">
                          <span
                            className={`small fw-bold ${
                              isFuture
                                ? 'text-muted'
                                : isSelected
                                  ? 'text-primary'
                                  : isToday
                                    ? 'text-info'
                                    : 'text-main'
                            }`}
                          >
                            {cell.day}
                          </span>
                          {isToday ? (
                            <span
                              className="badge bg-info text-dark"
                              style={{ fontSize: '0.6rem', padding: '2px 5px' }}
                            >
                              Today
                            </span>
                          ) : isFuture ? (
                            <i className="bi bi-lock text-muted" style={{ fontSize: '0.68rem' }}></i>
                          ) : null}
                        </div>

                        <div className="d-flex flex-wrap gap-1 mt-1">
                          {statusCounts.map((s) => (
                            <span
                              key={s.key}
                              className={`badge ${s.badgeClass}`}
                              style={{ fontSize: '0.64rem', padding: '2px 5px' }}
                              title={`${s.count} ${s.label}`}
                            >
                              {filterEmployeeId === 'ALL' ? `${s.count}${s.short}` : s.short}
                            </span>
                          ))}
                          {dayOtTotal > 0 && (
                            <span
                              className="badge bg-dark text-white"
                              style={{ fontSize: '0.6rem', padding: '2px 4px' }}
                              title={`${dayOtTotal} hrs Overtime`}
                            >
                              +{dayOtTotal}h OT
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Panel: Selected Date Roll Call */}
            <div className="col-lg-5">
              <div className="card p-4 border-0 shadow-sm h-100">
                <div className="d-flex justify-content-between align-items-start gap-2 mb-3 pb-3 border-bottom">
                  <div>
                    <span className={`badge mb-1 ${isSelectedToday ? 'badge-soft-success' : 'badge-soft-warning'}`}>
                      {isSelectedToday ? 'Real-Time Today Roll Call' : 'Read-Only Historical Date'}
                    </span>
                    <h6 className="fw-bold mb-0">{formatDisplayDate(selectedDate)}</h6>
                  </div>
                  {employees.length > 0 && isSelectedToday && (
                    <button
                      type="button"
                      className="btn btn-navy btn-sm"
                      onClick={() => openManualModalFor(employees[0]?.id, selectedDateRecordsByEmp.get(String(employees[0]?.id)))}
                    >
                      <i className="bi bi-plus-circle me-1"></i>Custom Time &amp; OT
                    </button>
                  )}
                </div>

                {!isSelectedToday && (
                  <div className="alert alert-warning border-0 py-2 px-3 small d-flex justify-content-between align-items-center gap-2 mb-3">
                    <span>
                      <i className="bi bi-lock-fill me-1"></i>
                      Real-time rule: Attendance can only be marked for <strong>Today ({formatDisplayDate(todayKey)})</strong>.
                    </span>
                    <button type="button" className="btn btn-warning btn-sm py-0 px-2 flex-shrink-0 fw-semibold" onClick={jumpToToday}>
                      Go to Today
                    </button>
                  </div>
                )}

                {employees.length === 0 ? (
                  <div className="text-center py-5 text-muted">
                    <i className="bi bi-person-plus fs-1 mb-2 d-block"></i>
                    <h6>No employees in staff directory</h6>
                    <p className="small mb-3">Activate a plan and add employee Name, Mobile, Address, Shift Timing, Full-Day Pay &amp; OT Rate.</p>
                    <Link to="/employer/employees" className="btn btn-navy btn-sm">
                      Go to Staff Directory
                    </Link>
                  </div>
                ) : (
                  <div className="d-flex flex-column gap-3" style={{ maxHeight: '540px', overflowY: 'auto' }}>
                    {visibleEmployees.map((emp) => {
                      const existing = selectedDateRecordsByEmp.get(String(emp.id));
                      const activeStatus = existing ? STATUS_MAP[existing.status] : null;
                      const { checkIn, checkOut } = getEmployeeTimes(emp, existing);
                      const stdHours =
                        Number(
                          emp.standardHours ||
                            calcWorkedHours(emp.shiftStart || '09:30', emp.shiftEnd || '18:30')
                        ) || 9;
                      const workedNow = calcWorkedHours(checkIn, checkOut);
                      const otVal = getEmployeeOtInput(emp, existing);
                      const nextPunchAction =
                        existing?.checkInTime && !existing?.checkOutTime ? 'PUNCH_OUT' : 'PUNCH_IN';

                      return (
                        <div key={emp.id} className="p-3 rounded-3 border bg-light">
                          <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                            <div>
                              <div className="fw-bold text-main">
                                {emp.fullName}{' '}
                                <span className="badge bg-white text-navy border ms-1">{emp.employeeCode}</span>
                              </div>
                              <small className="text-muted d-block">
                                <i className="bi bi-telephone me-1"></i>{emp.mobile || emp.phone || '-'}
                                {emp.address ? ` • ${emp.address}` : ''}
                              </small>
                              <small className="text-muted d-block">
                                Full-Day Shift: <strong>{emp.shiftStart || '09:30'}&ndash;{emp.shiftEnd || '18:30'}</strong> ({stdHours}h)
                              </small>
                              <small className="text-success fw-semibold">
                                Full Day: {formatINR(emp.dailyWage || 0)} &bull; OT: {formatINR(emp.overtimeRate || 0)}/hr
                              </small>
                            </div>

                            {activeStatus ? (
                              <span className={`badge ${activeStatus.badgeClass}`}>
                                {activeStatus.label}
                                {Number(computeRecordWorkedAndOt(existing, emp).overtimeHours) > 0
                                  ? ` (+${computeRecordWorkedAndOt(existing, emp).overtimeHours}h OT)`
                                  : ''}
                              </span>
                            ) : (
                              <span className="badge bg-secondary bg-opacity-25 text-dark">Unmarked</span>
                            )}
                          </div>

                          {existing && (existing.checkInTime || existing.checkOutTime) && (
                            <div className="small text-muted mb-2">
                              <i className="bi bi-clock me-1"></i>
                              Saved In: <strong>{formatDisplayTime(existing.checkInTime)}</strong> &bull; Saved Out:{' '}
                              <strong>{formatDisplayTime(existing.checkOutTime)}</strong>
                            </div>
                          )}

                          {/* Real-Time In/Out & Auto Overtime Calculator on Today Roll Call */}
                          {isSelectedToday && (
                            <div className="p-2 rounded-3 bg-white border mb-2">
                              <div className="row g-1 align-items-end">
                                <div className="col-4">
                                  <label className="form-label mb-0 text-muted fw-semibold" style={{ fontSize: '0.7rem' }}>
                                    In Time
                                  </label>
                                  <input
                                    type="time"
                                    className="form-control form-control-sm px-1"
                                    value={checkIn}
                                    onChange={(e) => handleCardTimeChange(emp, existing, 'checkIn', e.target.value)}
                                  />
                                </div>
                                <div className="col-4">
                                  <label className="form-label mb-0 text-muted fw-semibold" style={{ fontSize: '0.7rem' }}>
                                    Out Time
                                  </label>
                                  <input
                                    type="time"
                                    className="form-control form-control-sm px-1"
                                    value={checkOut}
                                    onChange={(e) => handleCardTimeChange(emp, existing, 'checkOut', e.target.value)}
                                  />
                                </div>
                                <div className="col-4">
                                  <label className="form-label mb-0 text-primary fw-bold" style={{ fontSize: '0.7rem' }}>
                                    Overtime (hrs)
                                  </label>
                                  <input
                                    type="number"
                                    min="0"
                                    max="16"
                                    step="0.25"
                                    className="form-control form-control-sm px-1"
                                    value={otVal}
                                    onChange={(e) =>
                                      setOtDraftByEmp((prev) => ({ ...prev, [emp.id]: e.target.value }))
                                    }
                                  />
                                </div>
                              </div>
                              <div className="d-flex justify-content-between align-items-center mt-1" style={{ fontSize: '0.72rem' }}>
                                <span className="text-muted">
                                  Worked: <strong>{workedNow}h</strong> (Full Day: {stdHours}h)
                                </span>
                                <span className="text-primary fw-bold">
                                  OT Pay: {formatINR((Number(otVal) || 0) * (Number(emp.overtimeRate) || 0))}
                                </span>
                              </div>
                            </div>
                          )}

                          {/* 1-Click Manual Attendance Status Buttons (Today Only) */}
                          <div className="d-flex flex-wrap gap-1 align-items-center">
                            {STATUS_LIST.map((s) => {
                              const isCurrent = existing?.status === s.key;
                              const isBusy = markingKey === `${emp.id}_${todayKey}_${s.key}`;
                              return (
                                <button
                                  key={s.key}
                                  type="button"
                                  disabled={!isSelectedToday || Boolean(markingKey)}
                                  onClick={() => handleQuickMark(emp, s.key)}
                                  className={`btn btn-sm py-1 px-2 ${
                                    isCurrent ? s.btnClass : s.outlineClass
                                  }`}
                                  style={{ fontSize: '0.75rem' }}
                                >
                                  {isBusy ? '...' : s.label}
                                </button>
                              );
                            })}

                            <button
                              type="button"
                              disabled={!isSelectedToday}
                              className="btn btn-sm btn-outline-secondary py-1 px-2 ms-auto"
                              style={{ fontSize: '0.75rem' }}
                              onClick={() => openManualModalFor(emp.id, existing)}
                              title={isSelectedToday ? 'Edit In/Out times & auto overtime' : 'Only available for today'}
                            >
                              <i className="bi bi-clock-history"></i>
                            </button>
                            <button
                              type="button"
                              disabled={!isSelectedToday}
                              className={`btn btn-sm py-1 px-2 ${
                                nextPunchAction === 'PUNCH_OUT' ? 'btn-warning text-dark' : 'btn-outline-navy'
                              }`}
                              style={{ fontSize: '0.75rem' }}
                              onClick={() => handleOpenFaceModal(emp, nextPunchAction)}
                              title={
                                nextPunchAction === 'PUNCH_OUT'
                                  ? 'Punch Out now (auto-counts overtime)'
                                  : 'Face or PIN Punch In'
                              }
                            >
                              <i className={`bi ${nextPunchAction === 'PUNCH_OUT' ? 'bi-box-arrow-right' : 'bi-camera'}`}></i>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Automatic Month-Wise Salary Slip & Payroll Generator (Directly Below Calendar) */}
          <div className="card p-4 border-0 shadow-sm">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-3 pb-3 border-bottom">
              <div>
                <h5 className="fw-bold mb-1">
                  <i className="bi bi-receipt-cutoff text-primary me-2"></i>
                  Automatic Monthly Salary Slips &mdash; {monthTitle}
                </h5>
                <p className="text-muted small mb-0">
                  Auto-calculated from employee details, shift timing, attendance days (Present = 1 day, Half Day = 0.5 day), full-day wage &amp; overtime amount.
                </p>
              </div>
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <div className="px-3 py-2 rounded-3 bg-success bg-opacity-10 border border-success border-opacity-25 text-success small fw-bold">
                  Total {monthTitle} Payroll: {formatINR(totalMonthlyPayroll)}
                </div>
                <Link to="/employer/employees" className="btn btn-outline-navy btn-sm">
                  <i className="bi bi-sliders me-1"></i>Edit Employee / Rates
                </Link>
              </div>
            </div>

            {monthlySalarySlips.length === 0 ? (
              <div className="text-center py-4 text-muted small">
                Add employees in Staff Directory to automatically generate monthly salary slips.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr style={{ fontSize: '0.82rem' }}>
                      <th>Employee Details</th>
                      <th>Shift Timing</th>
                      <th>P / HD / A</th>
                      <th>Payable Days</th>
                      <th>Full-Day Pay</th>
                      <th>Overtime</th>
                      <th>Net Auto Salary</th>
                      <th className="text-end">Salary Slip</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthlySalarySlips.map((slip) => (
                      <tr key={slip.employee.id}>
                        <td>
                          <div className="fw-bold text-main">
                            {slip.employee.fullName}{' '}
                            <span className="badge bg-light text-navy border">{slip.employee.employeeCode}</span>
                          </div>
                          <small className="text-primary d-block">
                            <i className="bi bi-telephone me-1"></i>{slip.employee.mobile}
                          </small>
                          <small className="text-muted d-block" style={{ maxWidth: '210px' }}>
                            {slip.employee.address}
                          </small>
                        </td>
                        <td>
                          <div className="small fw-semibold">
                            {slip.employee.shiftStart} &ndash; {slip.employee.shiftEnd}
                          </div>
                          <small className="text-muted">{slip.employee.standardHours} hrs/day</small>
                        </td>
                        <td>
                          <span className="badge badge-soft-success me-1">{slip.presentDays}P</span>
                          <span className="badge badge-soft-primary me-1">{slip.halfDays}HD</span>
                          <span className="badge badge-soft-danger">{slip.absentDays}A</span>
                        </td>
                        <td className="fw-semibold">{slip.payableDays} days</td>
                        <td>
                          <div className="small fw-semibold">{formatINR(slip.basePay)}</div>
                          <small className="text-muted">{formatINR(slip.dailyWage)}/day</small>
                        </td>
                        <td>
                          <div className="small fw-semibold">
                            {slip.totalOtHours} OT hrs
                            {slip.totalWorkedHours > 0 ? ` (${slip.totalWorkedHours}h worked)` : ''}
                          </div>
                          <small className="text-primary">
                            +{formatINR(slip.overtimePay)} ({formatINR(slip.overtimeRate)}/hr)
                          </small>
                        </td>
                        <td>
                          <span className="fw-bold text-success fs-6">{formatINR(slip.netSalary)}</span>
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex gap-1">
                            <button
                              type="button"
                              className="btn btn-navy btn-sm"
                              onClick={() => setActiveSlip(slip)}
                            >
                              <i className="bi bi-file-earmark-text me-1"></i>View Slip
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm"
                              onClick={() => handleDownloadSlip(slip)}
                              title="Download Payslip"
                            >
                              <i className="bi bi-download"></i>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        /* Attendance Records Table */
        <div className="card p-4 border-0 shadow-sm">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <h6 className="fw-bold mb-0">Attendance Logs &amp; Corrections &mdash; {monthTitle}</h6>
            <div className="d-flex align-items-center gap-2">
              <select
                className="form-select form-select-sm"
                style={{ width: '130px' }}
                value={calendarMonth.getMonth()}
                onChange={(e) => handleMonthSelect(e.target.value)}
              >
                {MONTH_NAMES.map((mName, idx) => (
                  <option key={mName} value={idx}>
                    {mName}
                  </option>
                ))}
              </select>
              <select
                className="form-select form-select-sm"
                style={{ width: '90px' }}
                value={calendarMonth.getFullYear()}
                onChange={(e) => handleYearSelect(e.target.value)}
              >
                {yearOptions.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {monthLogs.length === 0 ? (
            <div className="text-center py-5 text-muted">
              <i className="bi bi-clock-history fs-1 mb-2 d-block"></i>
              <h6>No attendance logs recorded for {monthTitle}</h6>
              <p className="small mb-3">Switch Month/Year above or mark today&apos;s attendance in Calendar &amp; Salary Slips.</p>
              <button className="btn btn-navy btn-sm" onClick={() => setActiveView('CALENDAR')}>
                Go to Calendar
              </button>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr style={{ fontSize: '0.85rem' }}>
                    <th>Employee</th>
                    <th>Date</th>
                    <th>Check In</th>
                    <th>Check Out</th>
                    <th>Overtime</th>
                    <th>Method</th>
                    <th>Status</th>
                    <th>Recorded By</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {monthLogs.map((rec) => {
                    const meta = STATUS_MAP[rec.status];
                    const { overtimeHours: recOt } = computeRecordWorkedAndOt(
                      rec,
                      employeeMap.get(String(rec.employeeId))
                    );
                    return (
                      <tr key={rec.id}>
                        <td>
                          <div className="fw-bold text-main">{rec.employee?.fullName}</div>
                          <small className="text-muted">Code: {rec.employee?.employeeCode}</small>
                        </td>
                        <td>
                          <small className="fw-semibold">
                            {formatDisplayDate(normalizeRecordDate(rec.date))}
                          </small>
                        </td>
                        <td>
                          {rec.checkInTime ? (
                            <span className="badge badge-soft-success">
                              {formatDisplayTime(rec.checkInTime)}
                            </span>
                          ) : (
                            <span className="text-muted small">-</span>
                          )}
                        </td>
                        <td>
                          {rec.checkOutTime ? (
                            <span className="badge badge-soft-primary">
                              {formatDisplayTime(rec.checkOutTime)}
                            </span>
                          ) : (
                            <span className="text-muted small">-</span>
                          )}
                        </td>
                        <td>
                          {recOt > 0 ? (
                            <span className="badge bg-dark text-white">{recOt} hrs</span>
                          ) : (
                            <span className="text-muted small">0 hrs</span>
                          )}
                        </td>
                        <td>
                          <span className="badge badge-soft-secondary font-monospace" style={{ fontSize: '0.75rem' }}>
                            {rec.method}
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${meta?.badgeClass || 'bg-secondary'}`}>
                            {rec.status}
                          </span>
                        </td>
                        <td>
                          <small className="text-muted">{rec.recordedBy || 'Manager'}</small>
                          {rec.corrections && rec.corrections.length > 0 && (
                            <span className="badge bg-info text-dark ms-1" title="Correction applied">
                              Corrected
                            </span>
                          )}
                        </td>
                        <td className="text-end">
                          <button
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => openCorrection(rec)}
                            title="Request or Log Attendance Correction"
                          >
                            <i className="bi bi-pencil-square me-1"></i>Correct
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Formatted Monthly Salary Slip Modal (All Employee, Time & Pay Records Included) */}
      {activeSlip && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.55)', zIndex: 1070 }}>
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header border-bottom px-4 py-3 d-print-none">
                <h5 className="modal-title fw-bold">
                  <i className="bi bi-file-earmark-check text-success me-2"></i>
                  Automatic Salary Slip &mdash; {activeSlip.monthLabel}
                </h5>
                <button type="button" className="btn-close" onClick={() => setActiveSlip(null)}></button>
              </div>

              <div className="modal-body p-4">
                <div className="border rounded-4 p-4 bg-white">
                  <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 border-bottom pb-3 mb-3">
                    <div>
                      <h5 className="fw-bold text-navy mb-1">{activeSlip.companyName}</h5>
                      <div className="small text-muted">Official Monthly Salary Slip &bull; {activeSlip.monthLabel}</div>
                    </div>
                    <span className="badge bg-primary bg-opacity-10 text-primary px-3 py-2">
                      Pay Period: {activeSlip.monthLabel}
                    </span>
                  </div>

                  <div className="row g-3 mb-4 small">
                    <div className="col-sm-4">
                      <div className="text-muted">Employee Name</div>
                      <div className="fw-bold">{activeSlip.employee.fullName}</div>
                    </div>
                    <div className="col-sm-4">
                      <div className="text-muted">Employee ID / Code</div>
                      <div className="fw-bold">{activeSlip.employee.employeeCode}</div>
                    </div>
                    <div className="col-sm-4">
                      <div className="text-muted">Mobile Number</div>
                      <div className="fw-bold">{activeSlip.employee.mobile}</div>
                    </div>
                    <div className="col-sm-6">
                      <div className="text-muted">Residential Address</div>
                      <div className="fw-semibold">{activeSlip.employee.address}</div>
                    </div>
                    <div className="col-sm-3">
                      <div className="text-muted">Department &amp; Role</div>
                      <div className="fw-semibold">
                        {activeSlip.employee.department || 'Operations'} / {activeSlip.employee.designation || 'Staff'}
                      </div>
                    </div>
                    <div className="col-sm-3">
                      <div className="text-muted">Duty Shift Time</div>
                      <div className="fw-semibold">
                        {activeSlip.employee.shiftStart} &ndash; {activeSlip.employee.shiftEnd} ({activeSlip.employee.standardHours}h)
                      </div>
                    </div>
                    <div className="col-12">
                      <div className="text-muted">Monthly Attendance Summary</div>
                      <div className="fw-semibold">
                        {activeSlip.presentDays} Present &bull; {activeSlip.halfDays} Half Day &bull; {activeSlip.absentDays} Absent
                        <span className="text-primary ms-2">(= {activeSlip.payableDays} Payable Days &amp; {activeSlip.totalOtHours} OT Hours)</span>
                      </div>
                    </div>
                  </div>

                  <table className="table table-bordered align-middle mb-3 small">
                    <thead className="table-light">
                      <tr>
                        <th>Earnings Component</th>
                        <th>Auto Calculation Formula</th>
                        <th className="text-end">Amount (INR)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="fw-semibold">Full-Day Wage Earnings</td>
                        <td className="text-muted">
                          {activeSlip.payableDays} payable day(s) &times; {formatINR(activeSlip.dailyWage)}/day
                        </td>
                        <td className="text-end fw-semibold">{formatINR(activeSlip.basePay)}</td>
                      </tr>
                      <tr>
                        <td className="fw-semibold">Overtime Earnings</td>
                        <td className="text-muted">
                          {activeSlip.totalOtHours} hr(s) &times; {formatINR(activeSlip.overtimeRate)}/hr
                        </td>
                        <td className="text-end fw-semibold text-primary">{formatINR(activeSlip.overtimePay)}</td>
                      </tr>
                      <tr className="table-success">
                        <td colSpan={2} className="fw-bold fs-6">Net Payable Salary</td>
                        <td className="text-end fw-bold fs-5 text-success">{formatINR(activeSlip.netSalary)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="modal-footer border-top px-4 py-3 d-print-none">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setActiveSlip(null)}>
                  Close
                </button>
                <button type="button" className="btn btn-outline-navy btn-sm" onClick={() => handleDownloadSlip(activeSlip)}>
                  <i className="bi bi-download me-1"></i>Download Slip
                </button>
                <button type="button" className="btn btn-navy btn-sm" onClick={() => window.print()}>
                  <i className="bi bi-printer me-1"></i>Print Salary Slip
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manual Attendance Entry Modal (Real-Time Today Only + Auto OT & Pay Preview) */}
      {showManualModal && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header border-bottom px-4 py-3">
                <h5 className="modal-title fw-bold">Today&apos;s Time, Attendance &amp; Auto Overtime</h5>
                <button type="button" className="btn-close" onClick={() => setShowManualModal(false)}></button>
              </div>

              <form onSubmit={handleManualSubmit}>
                <div className="modal-body p-4">
                  <div className="alert alert-info py-2 px-3 small border-0 mb-3">
                    <i className="bi bi-clock-fill me-1"></i>
                    Real-time lock: <strong>{formatDisplayDate(todayKey)}</strong> &bull; Overtime auto-calculates when Out-Time exceeds shift hours.
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Select Employee *</label>
                    <select
                      className="form-select form-select-sm"
                      value={manualForm.employeeId}
                      onChange={(e) => handleManualTimeOrEmployeeChange({ employeeId: e.target.value })}
                      required
                    >
                      <option value="">Choose Employee...</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.fullName} ({emp.employeeCode}) &mdash; Shift {emp.shiftStart || '09:30'}-{emp.shiftEnd || '18:30'}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedManualEmployee && (
                    <div className="p-2 px-3 rounded-3 bg-light border small mb-3">
                      <div className="d-flex justify-content-between flex-wrap gap-1">
                        <span><strong>Shift:</strong> {selectedManualEmployee.shiftStart || '09:30'}&ndash;{selectedManualEmployee.shiftEnd || '18:30'} ({selectedManualEmployee.standardHours || 9}h)</span>
                        <span><strong>Pay:</strong> {formatINR(selectedManualEmployee.dailyWage || 0)}/day &bull; {formatINR(selectedManualEmployee.overtimeRate || 0)}/hr OT</span>
                      </div>
                    </div>
                  )}

                  <div className="row g-2 mb-3">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Attendance Date (Today)</label>
                      <input
                        type="date"
                        className="form-control form-control-sm bg-light"
                        value={todayKey}
                        min={todayKey}
                        max={todayKey}
                        readOnly
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Status</label>
                      <select
                        className="form-select form-select-sm"
                        value={manualForm.status}
                        onChange={(e) => handleManualTimeOrEmployeeChange({ status: e.target.value })}
                      >
                        <option value="PRESENT">Present (Full Day)</option>
                        <option value="HALF_DAY">Half Day (0.5 Day)</option>
                        <option value="ABSENT">Absent (0 Pay)</option>
                      </select>
                    </div>
                  </div>

                  <div className="row g-2 mb-3">
                    <div className="col-4">
                      <label className="form-label small fw-semibold">Check-In</label>
                      <input
                        type="time"
                        className="form-control form-control-sm"
                        value={manualForm.checkInTime}
                        onChange={(e) => handleManualTimeOrEmployeeChange({ checkInTime: e.target.value })}
                      />
                    </div>
                    <div className="col-4">
                      <label className="form-label small fw-semibold">Check-Out</label>
                      <input
                        type="time"
                        className="form-control form-control-sm"
                        value={manualForm.checkOutTime}
                        onChange={(e) => handleManualTimeOrEmployeeChange({ checkOutTime: e.target.value })}
                      />
                    </div>
                    <div className="col-4">
                      <label className="form-label small fw-semibold text-primary">Overtime (hrs)</label>
                      <input
                        type="number"
                        min="0"
                        max="16"
                        step="0.25"
                        className="form-control form-control-sm"
                        value={manualForm.overtimeHours}
                        onChange={(e) => setManualForm({ ...manualForm, overtimeHours: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="alert alert-success py-2 px-3 small border-0 mb-3 d-flex justify-content-between align-items-center">
                    <span>Worked: <strong>{manualWorkedHours} hrs</strong></span>
                    <span>Today Auto Earning: <strong>{formatINR(manualTodayPayPreview)}</strong></span>
                  </div>

                  <div className="mb-2">
                    <label className="form-label small fw-semibold">Notes / Reason</label>
                    <textarea
                      className="form-control form-control-sm"
                      rows={2}
                      placeholder="e.g. Shift duty + overtime work"
                      value={manualForm.notes}
                      onChange={(e) => setManualForm({ ...manualForm, notes: e.target.value })}
                    />
                  </div>
                </div>

                <div className="modal-footer border-top px-4 py-3">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowManualModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-navy btn-sm" disabled={submittingManual}>
                    {submittingManual ? 'Saving...' : 'Save Today Attendance'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Attendance Correction Modal */}
      {showCorrectionModal && selectedRecordForCorrection && (
        <div className="modal show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header border-bottom px-4 py-3">
                <h5 className="modal-title fw-bold">Attendance Correction Request</h5>
                <button type="button" className="btn-close" onClick={() => setShowCorrectionModal(false)}></button>
              </div>

              <form onSubmit={handleCorrectionSubmit}>
                <div className="modal-body p-4">
                  <div className="p-3 bg-light rounded-3 mb-3 small">
                    <div><strong>Employee:</strong> {selectedRecordForCorrection.employee?.fullName}</div>
                    <div><strong>Date:</strong> {formatDisplayDate(normalizeRecordDate(selectedRecordForCorrection.date))}</div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Corrected Check-In Time</label>
                    <input
                      type="datetime-local"
                      className="form-control form-control-sm"
                      value={correctionForm.correctedCheckIn}
                      onChange={(e) => setCorrectionForm({ ...correctionForm, correctedCheckIn: e.target.value })}
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Corrected Check-Out Time</label>
                    <input
                      type="datetime-local"
                      className="form-control form-control-sm"
                      value={correctionForm.correctedCheckOut}
                      onChange={(e) => setCorrectionForm({ ...correctionForm, correctedCheckOut: e.target.value })}
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Audit Reason for Correction *</label>
                    <textarea
                      className="form-control form-control-sm"
                      rows={3}
                      placeholder="e.g. Employee forgot to punch out due to late client deployment meeting..."
                      value={correctionForm.reason}
                      onChange={(e) => setCorrectionForm({ ...correctionForm, reason: e.target.value })}
                      required
                    />
                    <small className="text-muted">Required for compliance audit trail.</small>
                  </div>
                </div>

                <div className="modal-footer border-top px-4 py-3">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setShowCorrectionModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-navy btn-sm" disabled={submittingCorrection}>
                    {submittingCorrection ? 'Applying...' : 'Apply Correction'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Face & PIN Attendance Modal */}
      {showFaceModal && selectedEmpForFace && (
        <FaceVerificationModal
          show={showFaceModal}
          onClose={() => setShowFaceModal(false)}
          employeeId={selectedEmpForFace.id}
          employeeName={selectedEmpForFace.fullName}
          action={faceAction}
          onCompleted={() => {
            fetchData();
          }}
        />
      )}
    </DashboardLayout>
  );
};

export default EmployerAttendance;
