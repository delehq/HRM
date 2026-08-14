import assert from 'node:assert/strict';

const base = process.env.HRM_TEST_URL || 'http://localhost:5081';
let token = '';
let checks = 0;
async function request(path, method = 'GET', body, expected = 200) {
  const response = await fetch(`${base}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  let data;
  try { data = text ? JSON.parse(text) : null; } catch { throw new Error(`Non-JSON response ${method} ${path}: ${text.slice(0, 150)}`); }
  assert.equal(response.status, expected, `${method} ${path}: ${response.status} ${text}`);
  checks++;
  return data;
}
await request('/health');
await request('/bootstrap', 'GET', undefined, 401);
await request('/auth/login', 'POST', { email: 'admin@peopleflow.local', password: 'wrong' }, 401);
const auth = await request('/auth/login', 'POST', { email: 'admin@peopleflow.local', password: 'Demo@12345' });
assert.ok(auth.token);
token = auth.token;
const initial = await request('/bootstrap');
for (const key of ['employees', 'departments', 'designations', 'attendance', 'leaves', 'holidays', 'payroll', 'jobs', 'candidates', 'performance', 'training', 'assets', 'activity']) assert.ok(Array.isArray(initial[key]), key);
assert.ok(initial.employees.length >= 20, 'Demo workforce should be seeded');

// Use an isolated database when running this suite: it deliberately exercises payroll and approvals.
const department = await request('/departments', 'POST', { name: 'QA Studio', manager: 'QA Manager', description: 'Integration test department' }, 201);
const designation = await request('/designations', 'POST', { name: 'QA Engineer', departmentId: department.id, description: 'Integration test role' }, 201);
const input = { firstName: 'Test', lastName: 'Colleague', email: `test-${Date.now()}@example.com`, phone: '08012345678', departmentId: department.id, designationId: designation.id, joinDate: '2026-10-01', salary: 450000, status: 'Active', employmentType: 'Full-time' };
const employee = await request('/employees', 'POST', input, 201);
assert.ok(employee.id);
await request('/employees', 'POST', input, 409);
await request(`/departments/${department.id}`, 'DELETE', undefined, 409);
await request('/unknown-collection', 'GET', undefined, 404);
await request('/unknown/endpoint/path', 'GET', undefined, 404);
await request('/employees', 'POST', { ...input, firstName: '' }, 400);
await request('/employees', 'POST', { ...input, departmentId: 'does-not-exist' }, 400);
const updated = await request(`/employees/${employee.id}`, 'PUT', { ...input, salary: 475000 });
assert.equal(updated.salary, 475000);
assert.equal((await request('/bootstrap')).employees.find(x => x.id === employee.id).salary, 475000);

const attendance = { employeeId: employee.id, date: '2026-10-15', checkIn: '08:55', checkOut: '17:00', status: 'Present' };
await request('/attendance', 'POST', attendance, 201);
const duplicateAttendance = await fetch(`${base}/api/attendance`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(attendance) });
assert.ok([400, 409].includes(duplicateAttendance.status), 'Duplicate employee/date must be rejected'); checks++;
await request('/attendance', 'POST', { ...attendance, date: '2026-10-16', checkOut: '08:00' }, 400);

const leave = await request('/leaves', 'POST', { employeeId: employee.id, type: 'Annual', startDate: '2026-11-02', endDate: '2026-11-04', reason: 'Family break' }, 201);
assert.equal(leave.status, 'Pending');
assert.equal((await request(`/leaves/${leave.id}/status`, 'PATCH', { status: 'Approved' })).status, 'Approved');
await request(`/leaves/${leave.id}`, 'PUT', { ...leave, reason: 'Should be immutable' }, 400);
await request('/leaves', 'POST', { employeeId: employee.id, type: 'Annual', startDate: '2026-11-03', endDate: '2026-11-05', reason: 'Overlaps existing leave' }, 409);
await request('/leaves', 'POST', { employeeId: employee.id, type: 'Annual', startDate: '2027-01-01', endDate: '2027-04-30', reason: 'Exceeds allowance' }, 400);
await request('/leaves', 'POST', { employeeId: employee.id, type: 'Annual', startDate: '2026-12-05', endDate: '2026-12-01', reason: 'Invalid range' }, 400);

await request('/holidays', 'POST', { name: 'QA Day', date: '2026-12-07', type: 'Company' }, 201);
const job = await request('/jobs', 'POST', { title: 'QA Developer', departmentId: department.id, location: 'Lagos', type: 'Full-time', openings: 2, status: 'Open', closingDate: '2026-12-31' }, 201);
const candidate = await request('/candidates', 'POST', { name: 'QA Applicant', email: 'applicant@example.com', jobId: job.id, appliedDate: '2026-10-15', stage: 'Applied' }, 201);
assert.equal((await request(`/candidates/${candidate.id}`, 'PUT', { ...candidate, stage: 'Interview' })).stage, 'Interview');
await request('/performance', 'POST', { employeeId: employee.id, period: 'Q4 2026', score: 92, reviewer: 'QA Manager', notes: 'Great progress' }, 201);
await request('/performance', 'POST', { employeeId: employee.id, period: 'Q4 2026', score: 101, reviewer: 'QA Manager', notes: 'Invalid' }, 400);
await request('/training', 'POST', { title: 'QA Workshop', trainer: 'QA Manager', date: '2026-11-05', duration: 3, status: 'Scheduled', description: 'Testing workshop' }, 201);
await request('/assets', 'POST', { name: 'QA Laptop', category: 'Laptop', serialNumber: `QA-${Date.now()}`, employeeId: employee.id, assignedDate: '2026-10-15', status: 'Assigned' }, 201);

const month = '2027-03';
await request('/payroll/run', 'POST', { month });
const run = await request('/bootstrap');
const payslip = run.payroll.find(x => x.employeeId === employee.id && x.month === month);
assert.ok(payslip, 'New employee must appear in payroll');
assert.equal(payslip.basic, 475000);
const revisedPay = await request(`/payroll/${payslip.id}`, 'PUT', { ...payslip, allowances: 25000, deductions: 10000, net: 490000 });
assert.equal(revisedPay.net, 490000);
assert.equal((await request(`/payroll/${payslip.id}/status`, 'PATCH', { status: 'Paid' })).status, 'Paid');
await request(`/payroll/${payslip.id}`, 'PUT', { ...revisedPay, deductions: 0, net: 500000 }, 400);
await request(`/payroll/${payslip.id}`, 'DELETE', undefined, 400);
await request('/payroll/run', 'POST', { month });
assert.equal((await request('/bootstrap')).payroll.filter(x => x.employeeId === employee.id && x.month === month).length, 1, 'Payroll generation must be idempotent');

const settings = { ...initial.settings, companyName: 'QA PeopleFlow', currency: 'NGN' };
assert.equal((await request('/settings', 'PUT', settings)).companyName, settings.companyName);
assert.equal((await request('/bootstrap')).settings.companyName, settings.companyName);
await request('/settings', 'PUT', initial.settings);
const removable = await request('/departments', 'POST', { name: 'Disposable QA', manager: 'QA', description: 'Delete test' }, 201);
await request(`/departments/${removable.id}`, 'DELETE', undefined, 204);
assert.ok(!(await request('/departments')).some(x => x.id === removable.id));

await request('/auth/logout', 'POST', undefined, 204);
await request('/bootstrap', 'GET', undefined, 401);
console.log(`API smoke passed: ${checks} HTTP assertions plus data integrity and calculation checks.`);
