import assert from 'node:assert/strict';
import { test } from 'node:test';

import { tidyMenuItemName } from './menu-item-name.ts';

test('drops a trailing piece count', () => {
  assert.equal(tidyMenuItemName('Breaded Chicken Poppers 20'), 'Breaded Chicken Poppers');
});

test('drops a trailing piece count in parentheses', () => {
  assert.equal(tidyMenuItemName('Cheezy Bread  (3)'), 'Cheezy Bread');
});

test('drops a trailing ounce size', () => {
  assert.equal(tidyMenuItemName('Marinara Dipping Cup 2.5oz'), 'Marinara Dipping Cup');
});

test('drops a trailing ounce size written with a space', () => {
  assert.equal(tidyMenuItemName('Beef Burger 4 oz'), 'Beef Burger');
});

test('drops a trailing cup fraction', () => {
  assert.equal(tidyMenuItemName('Premium Beef Taco Meat 3/4c'), 'Premium Beef Taco Meat');
});

test('drops a trailing cup size written as a word', () => {
  assert.equal(tidyMenuItemName('Chicken Fajita Strips 3/4 cup'), 'Chicken Fajita Strips');
});

test('drops a trailing single cup written with a space', () => {
  assert.equal(tidyMenuItemName('Woodles Ramen Noodles 1 c'), 'Woodles Ramen Noodles');
});

test('drops a trailing piece count marked pc', () => {
  assert.equal(tidyMenuItemName('Oven Roasted BBQ Chicken 2pc'), 'Oven Roasted BBQ Chicken');
});

test('drops the elementary product label with its count', () => {
  assert.equal(
    tidyMenuItemName('Of Tov Kosher Chicken Nuggets Elementary 8'),
    'Of Tov Kosher Chicken Nuggets'
  );
});

test('keeps a count that sits in the middle of a name', () => {
  assert.equal(
    tidyMenuItemName('Whole Grain Cheese Lasagna Rollup (2) with Sauce'),
    'Whole Grain Cheese Lasagna Rollup (2) with Sauce'
  );
});

test('keeps a name with no size', () => {
  assert.equal(tidyMenuItemName('  Fresh Steamed Broccoli '), 'Fresh Steamed Broccoli');
});
