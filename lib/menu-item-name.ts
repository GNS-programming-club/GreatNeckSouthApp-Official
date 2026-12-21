const TRAILING_SERVING_SIZE = /\s+(?:\(\d+\)|\d+(?:[./]\d+)?\s*(?:oz|pc|cup|c)?)$/i;
const ELEMENTARY_PRODUCT_LABEL = /\s+Elementary$/i;

export function tidyMenuItemName(name: string): string {
  return name.trim().replace(TRAILING_SERVING_SIZE, '').replace(ELEMENTARY_PRODUCT_LABEL, '');
}
