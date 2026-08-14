import { chromium, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.env.HRM_TEST_URL || 'http://localhost:5081';
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
await mkdir('artifacts', { recursive: true });
const suffix = Date.now();
let assertions = 0;
async function nav(name) {
  console.log(`Browser: ${name}`);
  await page.locator('nav').getByRole('button', { name: new RegExp(`^${name}(?:\\s+\\d+)?$`) }).click();
  await expect(page.locator('main h1')).toBeVisible();
  assertions++;
}
async function fill(label, value) { await page.getByRole('dialog').getByLabel(label).fill(value); }
async function selectFirst(label) {
  const field = page.getByRole('dialog').getByLabel(label);
  const value = await field.locator('option').nth(1).getAttribute('value');
  await field.selectOption(value);
}
async function submit(name) {
  await page.getByRole('dialog').getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  assertions++;
}
try {
  await page.goto(base);
  await expect(page.getByRole('heading', { name: 'Welcome to PeopleFlow' })).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill('wrong-password');
  await page.getByRole('button', { name: 'Sign in to workspace' }).click();
  await expect(page.getByRole('alert')).toContainText(/incorrect|invalid/i);
  await page.getByLabel('Password', { exact: true }).fill('Demo@12345');
  await page.getByRole('button', { name: 'Sign in to workspace' }).click();
  await expect(page.getByRole('heading', { name: 'HR dashboard' })).toBeVisible();
  await expect(page.locator('nav button')).toHaveCount(15);
  await expect(page.locator('.kpi').first()).toBeVisible();
  await page.screenshot({ path: 'artifacts/dashboard-desktop.png', fullPage: true, animations: 'disabled' });
  assertions += 4;

  for (const name of ['Employees', 'Departments', 'Designations', 'Attendance', 'Leave management', 'Holidays', 'Payroll', 'Job openings', 'Candidates', 'Performance', 'Training', 'Assets', 'Reports', 'Settings', 'Dashboard']) await nav(name);

  await nav('Employees');
  await page.getByRole('button', { name: 'Add employee', exact: true }).first().click();
  await fill('First name', 'Browser');
  await fill('Last name', `Colleague${suffix}`);
  await fill('Email', `browser-${suffix}@example.com`);
  await fill('Phone', '08087654321');
  await selectFirst('Department');
  await selectFirst('Designation');
  await fill('Joining date', '2026-10-15');
  await fill('Monthly salary', '500000');
  await submit('Create employee');
  await page.getByRole('textbox', { name: 'Search employees' }).fill(`Colleague${suffix}`);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('button', { name: 'Edit employee', exact: true }).click();
  await fill('Phone', '08099999999');
  await submit('Save changes');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'HR dashboard' })).toBeVisible();
  await nav('Employees');
  await page.getByRole('textbox', { name: 'Search employees' }).fill(`Colleague${suffix}`);
  await page.getByRole('button', { name: 'Edit employee', exact: true }).click();
  await expect(page.getByRole('dialog').getByLabel('Phone')).toHaveValue('08099999999');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  assertions += 2;

  await nav('Attendance');
  await page.getByRole('button', { name: 'Add attendance record', exact: true }).first().click();
  await page.getByRole('dialog').getByLabel('Employee').selectOption({ label: `Browser Colleague${suffix}` });
  await fill('Date', '2026-10-15');
  await fill('Check in', '08:45');
  await fill('Check out', '17:00');
  await submit('Create attendance record');

  await nav('Leave management');
  await page.getByRole('button', { name: 'Add leave request', exact: true }).first().click();
  await page.getByRole('dialog').getByLabel('Employee').selectOption({ label: `Browser Colleague${suffix}` });
  await fill('Start date', '2026-12-14');
  await fill('End date', '2026-12-16');
  await fill('Reason', 'Browser presentation workflow');
  await submit('Create leave request');
  await page.getByRole('textbox', { name: 'Search leave management' }).fill(`Colleague${suffix}`);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('button', { name: 'Approve leave', exact: true }).click();
  await expect(page.locator('tbody tr')).toContainText('Approved');
  assertions++;

  await nav('Payroll');
  await page.getByLabel('Payroll month', { exact: true }).fill('2027-04');
  await page.getByRole('button', { name: 'Run payroll', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Payroll generated');
  await page.getByRole('textbox', { name: 'Search payroll' }).fill(`Colleague${suffix}`);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('button', { name: 'Edit payroll record', exact: true }).click();
  await fill('Allowances', '20000');
  await fill('Deductions', '5000');
  await submit('Save changes');
  await expect(page.locator('tbody tr')).toContainText('515,000');
  await page.getByRole('button', { name: 'Mark paid', exact: true }).click();
  await expect(page.locator('tbody tr')).toContainText('Paid');
  await page.getByRole('button', { name: 'View payslip', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Employee payslip' })).toContainText(`Browser Colleague${suffix}`);
  await page.screenshot({ path: 'artifacts/payslip.png' });
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.sidebar')).toBeHidden();
  await expect(page.getByRole('dialog', { name: 'Employee payslip' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print payslip' })).toBeHidden();
  await page.screenshot({ path: 'artifacts/payslip-print.png', animations: 'disabled' });
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('button', { name: 'Close payslip', exact: true }).click();
  assertions += 7;

  await nav('Candidates');
  await page.getByRole('button', { name: 'Add candidate', exact: true }).first().click();
  await fill('Full name', `Browser Applicant${suffix}`);
  await fill('Email', `candidate-${suffix}@example.com`);
  await selectFirst('Job opening');
  await fill('Application date', '2026-10-15');
  await page.getByRole('dialog').getByLabel('Pipeline stage').selectOption('Interview');
  await submit('Create candidate');
  await page.getByRole('textbox', { name: 'Search candidates' }).fill(`Applicant${suffix}`);
  await expect(page.locator('tbody tr')).toContainText('Interview');
  assertions++;

  await nav('Holidays');
  await page.getByRole('button', { name: 'Add holiday', exact: true }).first().click();
  await fill('Holiday name', `Browser Holiday${suffix}`);
  await fill('Date', '2026-12-24');
  await submit('Create holiday');
  await page.getByRole('textbox', { name: 'Search holidays' }).fill(`Browser Holiday${suffix}`);
  await page.getByRole('button', { name: 'Delete holiday', exact: true }).click();
  await submit('Delete record');
  await expect(page.locator('tbody tr')).toHaveCount(0);
  assertions++;

  await nav('Reports');
  const downloadEvent = page.waitForEvent('download');
  await page.locator('.report-card').filter({ hasText: 'Employees report' }).getByRole('button', { name: 'Download CSV' }).click();
  const download = await downloadEvent;
  if (!download.suggestedFilename().endsWith('.csv')) throw new Error('Report did not download as CSV');
  await download.saveAs('artifacts/employees-report.csv');
  assertions++;

  await nav('Settings');
  const settingsName = `PeopleFlow QA ${suffix}`;
  await page.getByLabel('Organization name').fill(settingsName);
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByRole('status')).toContainText('saved');
  await page.reload();
  await nav('Settings');
  await expect(page.getByLabel('Organization name')).toHaveValue(settingsName);
  assertions++;

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await nav('Dashboard');
  await expect(page.locator('main h1')).toContainText('HR dashboard');
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('Mobile viewport overflows horizontally');
  await page.screenshot({ path: 'artifacts/dashboard-mobile.png', fullPage: true, animations: 'disabled' });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome to PeopleFlow' })).toBeVisible();
  assertions += 2;
  if (errors.length) throw new Error(`Browser runtime errors: ${errors.join('\n')}`);
  console.log(`Browser E2E passed: ${assertions} navigation/workflow checks; no browser runtime errors; desktop and mobile screenshots saved.`);
} catch (error) {
  await page.screenshot({ path: 'artifacts/e2e-failure.png', fullPage: true });
  await writeFile('artifacts/e2e-failure.txt', `${error.stack}\nRuntime errors: ${errors.join('\n')}\n\n${await page.locator('body').innerText()}`);
  throw error;
} finally { await browser.close(); }
