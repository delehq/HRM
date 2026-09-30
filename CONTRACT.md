# HRM implementation contract

Backend: ASP.NET Core 10 on http://localhost:5080. Frontend: React/Vite on http://localhost:5173, proxy /api to backend. Production frontend built into backend/wwwroot and served by backend.

Auth: POST /api/auth/login {email,password} -> {token,user:{name,email,role}}. Demo admin: admin@peopleflow.local / Demo@12345. All /api except login/health require Authorization Bearer token. GET /api/health public. POST /api/auth/logout revokes token.

GET /api/bootstrap -> {employees:[],departments:[],designations:[],attendance:[],leaves:[],holidays:[],payroll:[],jobs:[],candidates:[],performance:[],training:[],assets:[],settings:{companyName,currency,workStart,workEnd,annualLeaveDays},activity:[]}.

All entity rows have string id. REST /api/{collection}: GET list, POST create row (server id), PUT /{id} update row, DELETE /{id}. Return saved row on writes, 204 on delete. Errors {message}. Collection validation required. Persist all data in SQLite; JSON columns acceptable with transactional synchronized access. For referenced employee use employeeId string. Server validates links and required fields. Prevent employee delete when referenced, department/designation deletion when used. Departments use departmentId in employees; designations use designationId.

Fields (dates yyyy-MM-dd, times HH:mm):
- employees: firstName,lastName,email,phone,departmentId,designationId,joinDate,salary(number),status (Active/Inactive),employmentType (Full-time/Part-time/Contract)
- departments: name,manager,description (optional)
- designations: name,departmentId,description (optional)
- attendance: employeeId,date,checkIn,checkOut,status (Present/Late/Absent/Remote). Unique employee/date.
- leaves: employeeId,type (Annual/Sick/Personal),startDate,endDate,reason,status (Pending/Approved/Rejected). PATCH /api/leaves/{id}/status {status} for approval/rejection. New leaves always Pending.
- holidays: name,date,type (Public/Company)
- payroll: employeeId,month (yyyy-MM),basic,allowances,deductions,net,status (Draft/Paid). POST /api/payroll/run {month} creates Draft payroll rows for all active employees not already included, basic=salary, allowances=0,deductions=0,net=basic. PATCH /api/payroll/{id}/status {status:Paid}. Direct create/update validates net calculation.
- jobs: title,departmentId,location,type (Full-time/Part-time/Contract),openings(number),status (Open/Closed),closingDate
- candidates: name,email,jobId,appliedDate,stage (Applied/Screening/Interview/Offer/Hired/Rejected)
- performance: employeeId,period,score(number 0-100),reviewer,notes (optional)
- training: title,trainer,date,duration(number hours),status (Scheduled/Completed/Cancelled),description (optional)
- assets: name,category,serialNumber,employeeId (optional),assignedDate (optional),status (Available/Assigned/Repair)
- activity: id,message,date (ISO timestamp) read-only newest first

PUT /api/settings {companyName,currency,workStart,workEnd,annualLeaveDays} -> settings. Settings validates currencies NGN/USD/GBP/EUR.

Frontend computes dashboard aggregates and report exports from bootstrap. Refresh bootstrap after writes. CSV report exported client-side. Payslip printable via new view or browser print. Show validation errors and network failures; never fake successful writes. Every sidebar item has useful UI and operational actions. Search/filter tables, create/edit/delete with confirmation dialogs, relevant workflow actions. Exactly 15 sidebar items.
