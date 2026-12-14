import { expect, test, type Page } from '@playwright/test';

/**
 * The three judge journeys from the brief. Only the hour is pinned (to 1 PM) so the
 * late-night rule never changes the expected scores; timers and performance.now stay real,
 * so the latency badge shows true timings. Each test signs in under its own name: the server
 * trusts only the first device a user signs in from. Screenshots go to screenshots/.
 */
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `screenshots/${test.info().project.name}-${name}.png` });

async function signIn(page: Page) {
  await page.addInitScript(() => {
    Date.prototype.getHours = () => 13;
  });
  await page.goto('/app');
  await page.locator('#demo-name').fill(`Riya ${test.info().project.name} ${test.info().title.slice(8, 9)}`);
  await page.locator('#demo-name').press('Enter');
  await expect(page.getByTestId('balance')).toContainText('24,500');
  // Wait until the FastAPI engine is reachable so the journey runs through the API.
  await expect(page.getByText('AI guard ON').first()).toBeVisible();
}

async function startJourney(page: Page, id: 'a' | 'b' | 'c') {
  await page.goto(`/app/pay?demo=${id}`);
  await page.getByTestId('check-payment').click();
  await expect(page.getByTestId('risk-result')).toBeVisible();
  // The latency badge proves which engine answered and how fast.
  await expect(page.getByTestId('latency')).toContainText('ms');
  // Let the ring count-up and the BLOCK shake finish before any screenshot.
  await page.waitForTimeout(2200);
}

test('journey A: ₹120 to canteen@sbi is allowed', async ({ page }) => {
  await signIn(page);
  await startJourney(page, 'a');
  const result = page.getByTestId('risk-result');
  await expect(result).toHaveAttribute('data-decision', 'ALLOW');
  await expect(result).toHaveAttribute('data-score', '0');
  await shot(page, 'journey-a-result');

  await page.getByTestId('proceed').click();
  await expect(page.getByTestId('outcome')).toBeVisible();
  await expect(page.getByTestId('new-balance')).toContainText('24,380');
  await shot(page, 'journey-a-success');
});

test('journey B: ₹4,999 to a new payee needs VERIFY, then OTP succeeds', async ({ page }) => {
  await signIn(page);
  await startJourney(page, 'b');
  await expect(page.getByTestId('risk-result')).toHaveAttribute('data-decision', 'VERIFY');
  await expect(page.getByTestId('risk-result')).toHaveAttribute('data-score', '45');
  await expect(page.getByRole('img', { name: /risk score 45 out of 100/i })).toBeVisible();
  await shot(page, 'journey-b-verify');

  await page.getByTestId('proceed').click();
  // Pause & Think: 10-second countdown before "No, continue" unlocks.
  const pauseNo = page.getByTestId('pause-no');
  await expect(pauseNo).toBeVisible();
  await shot(page, 'journey-b-pause');
  await expect(pauseNo).toBeEnabled({ timeout: 15_000 });
  await pauseNo.click();

  await page.getByTestId('use-otp').click();
  await page.locator('#otp').fill('123456');
  await page.locator('#otp').press('Enter');
  await expect(page.getByTestId('outcome')).toBeVisible();
  await expect(page.getByTestId('new-balance')).toContainText('19,501');
  await shot(page, 'journey-b-success');
});

test('journey C: ₹15,000 to the Very-High FRI number is blocked and reported', async ({ page }) => {
  await signIn(page);
  await startJourney(page, 'c');
  await expect(page.getByTestId('risk-result')).toHaveAttribute('data-decision', 'BLOCK');
  await expect(page.getByTestId('risk-result')).toHaveAttribute('data-score', '100');
  await expect(page.getByTestId('risk-result')).toContainText(/very high risk number/i);
  await shot(page, 'journey-c-block');

  await page.getByTestId('block-report').click();
  await expect(page.getByTestId('outcome')).toBeVisible();
  await expect(page.locator('a[href="tel:1930"]').first()).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByTestId('complaint-pdf').click();
  const pdf = await download;
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/);
  // Let the download finish before the context closes.
  await pdf.saveAs(`test-results/${test.info().project.name}-complaint.pdf`);
  await shot(page, 'journey-c-report');
});

test('scam message scanner flags a fake KYC SMS', async ({ page }) => {
  await signIn(page);
  await page.goto('/app/scanner');
  await page
    .getByRole('textbox')
    .fill(
      'Dear customer, your SBI KYC expires today. Update at sbi-kyc-update.top or your account will be blocked.',
    );
  await page.getByTestId('scan-message').click();
  await expect(page.getByTestId('scan-verdict')).toContainText('SCAM');
  await expect(page.getByTestId('highlighted').locator('mark').first()).toBeVisible();
  await shot(page, 'scanner');
});

test('landing and analyst views render', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/UPI fraud/i);
  await shot(page, 'landing');
  await page.goto('/analyst');
  await expect(page.getByRole('img', { name: /mule-ring network/i })).toBeVisible();
  await shot(page, 'analyst');
});
