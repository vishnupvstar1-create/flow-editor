import { expect, test } from '@playwright/test';

test.describe('Flowchart Editor E2E', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('dragging a node updates the connected SVG path d attribute deterministically', async ({
    page,
  }) => {
    const node1 = page.getByTestId('node-node-1');
    const edge1 = page.getByTestId('edge-edge-1');

    // Initial edge path between node-1 (120, 180) and node-2 (420, 180)
    await expect(edge1).toHaveAttribute(
      'd',
      'M 280 212 C 350 212, 350 212, 420 212'
    );

    const box = await node1.boundingBox();
    expect(box).not.toBeNull();

    const startX = Math.round(box!.x + box!.width / 2);
    const startY = Math.round(box!.y + box!.height / 2);

    // Drag node-1 by (+100px, +50px) -> new position (220, 230)
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 100, startY + 50, { steps: 10 });
    await page.mouse.up();

    // New output port: (380, 262), target input port: (420, 212), controlOffset: 50
    await expect(edge1).toHaveAttribute(
      'd',
      'M 380 262 C 430 262, 370 212, 420 212'
    );
  });

  test('blocks self-loop connections when dragging output port to own input port', async ({
    page,
  }) => {
    const edges = page.locator(
      'path[data-testid^="edge-"]:not([data-testid="edge-preview"])'
    );
    await expect(edges).toHaveCount(1);

    const outPort = page.getByTestId('port-out-node-1');
    const inPort = page.getByTestId('port-in-node-1');

    const outBox = await outPort.boundingBox();
    const inBox = await inPort.boundingBox();
    expect(outBox).not.toBeNull();
    expect(inBox).not.toBeNull();

    await page.mouse.move(
      outBox!.x + outBox!.width / 2,
      outBox!.y + outBox!.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(
      inBox!.x + inBox!.width / 2,
      inBox!.y + inBox!.height / 2,
      { steps: 8 }
    );

    await expect(page.getByTestId('edge-preview')).toBeAttached();
    await page.mouse.up();

    // Preview disappears and no self-loop edge is created
    await expect(page.getByTestId('edge-preview')).toHaveCount(0);
    await expect(edges).toHaveCount(1);
  });

  test('deletes a selected node with its attached edge and restores both on Ctrl+Z', async ({
    page,
  }) => {
    const node1 = page.getByTestId('node-node-1');
    const edge1 = page.getByTestId('edge-edge-1');

    await node1.click();
    await expect(node1).toHaveAttribute('data-selected', 'true');

    await page.keyboard.press('Delete');
    await expect(node1).toHaveCount(0);
    await expect(edge1).toHaveCount(0);

    await page.keyboard.press('ControlOrMeta+z');
    await expect(node1).toBeVisible();
    await expect(edge1).toBeAttached();
  });
});