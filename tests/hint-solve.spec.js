import { test, expect } from '@playwright/test';
import { openFreshGame } from './test-utils.js';

// No cell here has only one candidate, and the lowest number that fits in the
// first empty cell is wrong. A guessed hint fails on this puzzle.
const PUZZLE = '400000000010000740059000021800200003070000000000400210000006000908104030041000090';
const SOLUTION = '487321965213965748659748321894217653172653489536489217325896174968174532741532896';
const toGrid = digits => Array.from({ length: 9 }, (_, r) => [...digits.slice(r * 9, r * 9 + 9)].map(Number));

async function loadBoard(page, grid) {
  await openFreshGame(page);
  await page.evaluate(
    ([current, start]) => window.__shandokuTest.setBoardState({ grid: current, startingGrid: start }),
    [grid, toGrid(PUZZLE)]
  );
}

const press = (page, id) => page.evaluate(buttonId => document.getElementById(buttonId).click(), id);
const filled = page => page.evaluate(() => window.__shandokuTest.getStateSummary().filled);

test.describe('Hint and Solve', () => {
  test('hint gives the number from the real solution', async ({ page }) => {
    await loadBoard(page, toGrid(PUZZLE));
    await press(page, 'hintBtn');
    await expect(page.locator('#status')).toHaveText('Hint: try a 8 in this cell.');
    await expect(page.locator('.cell[data-r="0"][data-c="1"]')).toHaveClass(/selected/);
  });

  test('solve fills in the real solution', async ({ page }) => {
    await loadBoard(page, toGrid(PUZZLE));
    await press(page, 'solveBtn');
    await expect(page.locator('#status')).toHaveText('Solved.');
    for (const [i, digit] of [...SOLUTION].entries()) {
      await expect(page.locator(`.cell[data-r="${Math.floor(i / 9)}"][data-c="${i % 9}"]`)).toHaveText(digit);
    }
  });

  for (const [name, value, message] of [
    ['wrong number', 2, 'One of your numbers is wrong. Undo or clear it first.'],
    ['conflicting number', 4, 'Some numbers conflict. Fix the red cells first.']
  ]) {
    test(`a ${name} stops hint and solve without changing the board`, async ({ page }) => {
      const grid = toGrid(PUZZLE);
      grid[0][1] = value;
      await loadBoard(page, grid);
      const before = await filled(page);
      await press(page, 'hintBtn');
      await expect(page.locator('#status')).toHaveText(message);
      await press(page, 'solveBtn');
      await expect(page.locator('#status')).toHaveText(`Could not solve. ${message}`);
      expect(await filled(page)).toBe(before);
    });
  }
});
