import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: {
    dir: 'docs',
    size: { width: 1280, height: 720 },
  },
});

const page = await context.newPage();
await page.goto('http://localhost:5173');
await page.waitForTimeout(700);

// 1. Add a third node and drag it below the second node
await page.getByRole('button', { name: 'Add Node' }).click();
await page.waitForTimeout(400);

const nodes = page.locator('[data-testid^="node-"]');
const thirdNode = nodes.nth(2);
const box = await thirdNode.boundingBox();
if (box) {
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 260, box.y + 130, { steps: 15 });
  await page.mouse.up();
}
await page.waitForTimeout(400);

// 2. Wire bottom output port of node-2 to top input port of the new node
const outBottom = page.getByTestId('port-out-bottom-node-2');
const inTop = page.locator('[data-testid^="port-in-top-"]').nth(2);
await outBottom.dragTo(inTop);
await page.waitForTimeout(600);

// 3. Save to the TypeScript backend via Saved Flows
await page.getByRole('button', { name: 'Saved Flows' }).click();
await page.waitForTimeout(400);
const nameInput = page.getByPlaceholder('Flowchart name...');
await nameInput.fill('ETL Pipeline');
await page.getByRole('button', { name: 'Save', exact: true }).click();
await page.waitForTimeout(700);
await page.getByLabel('Close').click();
await page.waitForTimeout(500);

// 4. Start a New blank flow, then reopen the saved diagram
await page.getByRole('button', { name: 'New' }).click();
await page.waitForTimeout(700);
await page.getByRole('button', { name: 'Saved Flows' }).click();
await page.waitForTimeout(500);
await page.getByRole('button', { name: 'Open' }).first().click();
await page.waitForTimeout(1000);

const videoPath = await page.video().path();
await context.close();
await browser.close();

const rawOutput = path.join('docs', 'demo-raw.webm');
await fs.rename(videoPath, rawOutput);
console.log(`Recorded raw video to ${rawOutput}`);