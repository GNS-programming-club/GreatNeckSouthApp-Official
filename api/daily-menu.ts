import { createMenuCache } from '@/lib/daily-menu-cache';
import { tidyMenuItemName } from '@/lib/menu-item-name';

const API_URL = 'https://api.schoolnutritionandfitness.com/graphql';
const REQUEST_TIMEOUT_MILLISECONDS = 15_000;
const EMPTY_MONTH_RECHECK_MILLISECONDS = 5 * 60 * 1000;

const DISTRICT_ORG_ID = '1593474504123';
const HIGH_SCHOOL_LUNCH_NAME = 'High School Lunch';

const FILLER_WORDS = new Set(['or', 'choice of:', 'choice of', 'days of menu:', 'days of menu']);

function isFillerText(text: string): boolean {
  const normalized = text.toLowerCase().trim();
  return FILLER_WORDS.has(normalized) || normalized.length === 0;
}

export interface MenuItem {
  id: string;
  name: string;
  meal?: string;
  food_group?: string;
  nutrients?: {
    calories?: number;
    total_fat?: number;
    protein?: number;
    carbs?: number;
  };
}

export interface DayMenu {
  id: string;
  day: number;
  items: MenuItem[];
}

export interface ParsedMenu {
  menuId: string;
  month: number;
  year: number;
  days: DayMenu[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function postMenuQuery(query: string, variables: Record<string, unknown>) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MILLISECONDS);

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Menu server answered ${response.status}`);
    }

    const result: unknown = await response.json();

    if (!isRecord(result) || result.errors || !isRecord(result.data)) {
      throw new Error('Menu server sent an unusable answer');
    }

    return result.data;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchMenuIdForMonth(year: number, month: number): Promise<string | null> {
  const apiMonth = month - 1;

  const query = `
    query GetMenuTypes($organization_id: String!, $month: Int!, $year: Int!) {
      menuTypes(organization_id: $organization_id) {
        id
        name
        menu(month: $month, year: $year) {
          id
          month
          year
        }
      }
    }
  `;

  const variables = {
    organization_id: DISTRICT_ORG_ID,
    month: apiMonth,
    year: year,
  };

  const data = await postMenuQuery(query, variables);

  if (!Array.isArray(data.menuTypes)) {
    throw new Error('Menu server sent no menu types');
  }

  const highSchoolLunch: unknown = data.menuTypes.find(
    (menuType: unknown) => isRecord(menuType) && menuType.name === HIGH_SCHOOL_LUNCH_NAME
  );

  if (isRecord(highSchoolLunch) && isRecord(highSchoolLunch.menu)) {
    const menuId = highSchoolLunch.menu.id;

    if (typeof menuId === 'string' && menuId.length > 0) {
      return menuId;
    }
  }

  return null;
}

async function fetchMenuById(menuId: string) {
  const query = `
    query GetMenu($id: String!) {
      menu(id: $id) {
        id
        month
        year
        items {
          day
          product {
            id
            name
            meal
            food_group
          }
          nutrients {
            calories
            total_fat
            protein
            carbs
          }
        }
      }
    }
  `;

  const variables = {
    id: menuId,
  };

  const data = await postMenuQuery(query, variables);

  return isRecord(data.menu) ? data.menu : null;
}

async function fetchMenuForMonth(year: number, month: number) {
  const menuId = await fetchMenuIdForMonth(year, month);

  if (!menuId) {
    return null;
  }

  return await fetchMenuById(menuId);
}

function toFiniteNumber(value: unknown): number | undefined {
  const number = Number(value);

  return value !== null && value !== '' && Number.isFinite(number) ? number : undefined;
}

function toOptionalText(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

export function parseMenuData(rawMenu: Record<string, unknown>): ParsedMenu {
  const items: unknown[] = Array.isArray(rawMenu.items) ? rawMenu.items : [];

  const dayMap = new Map<number, MenuItem[]>();

  items.forEach((item) => {
    if (!isRecord(item) || !isRecord(item.product)) {
      return;
    }

    const day = toFiniteNumber(item.day);

    const product = item.product;

    if (day === undefined || typeof product.name !== 'string' || !product.name) {
      return;
    }

    const name = tidyMenuItemName(product.name);

    if (isFillerText(name)) {
      return;
    }

    if (!dayMap.has(day)) {
      dayMap.set(day, []);
    }

    const nutrients = item.nutrients;

    const menuItem: MenuItem = {
      id: toOptionalText(product.id) || `item-${day}-${dayMap.get(day)!.length}`,
      name: name,
      meal: toOptionalText(product.meal),
      food_group: toOptionalText(product.food_group),
      nutrients: isRecord(nutrients)
        ? {
            calories: toFiniteNumber(nutrients.calories),
            total_fat: toFiniteNumber(nutrients.total_fat),
            protein: toFiniteNumber(nutrients.protein),
            carbs: toFiniteNumber(nutrients.carbs),
          }
        : undefined,
    };

    dayMap.get(day)!.push(menuItem);
  });

  const days: DayMenu[] = Array.from(dayMap.entries())
    .sort(([dayA], [dayB]) => dayA - dayB)
    .map(([day, items]) => ({
      id: `day-${day}`,
      day: day,
      items: items,
    }));

  return {
    menuId: toOptionalText(rawMenu.id) ?? '',
    month: Number(rawMenu.month) + 1,
    year: Number(rawMenu.year),
    days: days,
  };
}

const getCachedMenuForMonth = createMenuCache<ParsedMenu>({
  load: async (year, month) => {
    const rawMenu = await fetchMenuForMonth(year, month);

    return rawMenu ? parseMenuData(rawMenu) : null;
  },
  now: Date.now,
  emptyResultLifetimeMilliseconds: EMPTY_MONTH_RECHECK_MILLISECONDS,
});

export function getParsedMenuForMonth(year: number, month: number): Promise<ParsedMenu | null> {
  return getCachedMenuForMonth(year, month);
}

export function getMenuItemsForDay(parsedMenu: ParsedMenu, day: number): string[] {
  const dayMenu = parsedMenu.days.find((d) => d.day === day);
  return dayMenu ? dayMenu.items.map((item) => item.name) : [];
}
