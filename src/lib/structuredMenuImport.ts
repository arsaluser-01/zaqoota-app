import type { DishOptionGroup } from '../types/menu';
import { validateDishOptionGroups } from './dishOptions';

export type StructuredDishRow = {
  import_source: 'structured';
  category: string;
  category_ur: string | null;
  name: string;
  name_ur: string | null;
  description: string | null;
  description_ur: string | null;
  price: number;
  currency: 'PKR';
  dietary: string | null;
  order_options: DishOptionGroup[];
};

export const structuredMenuTemplate = {
  version: 1,
  categories: [{
    name: 'Drinks', name_ur: 'مشروبات', dishes: [{
      name: 'Mineral Water', name_ur: 'منرل واٹر', description: 'Still mineral water', description_ur: 'سادہ منرل واٹر',
      price: 80, currency: 'PKR', dietary: null,
      variants: [{ name: 'Bottle size', name_ur: 'بوتل کا سائز', choices: [
        { name: '500 ml', name_ur: '500 ملی لیٹر', price: 80 },
        { name: '1.5 L', name_ur: '1.5 لیٹر', price: 160 },
      ] }],
      modifiers: [{ name: 'Extras', name_ur: 'اضافی چیزیں', required: false, max_select: 2, choices: [
        { name: 'Extra ice', name_ur: 'اضافی برف', price_adjustment: 0 },
        { name: 'Lemon', name_ur: 'لیموں', price_adjustment: 20 },
      ] }],
    }],
  }],
};

export const structuredMenuInstructions = `Prepare a JSON menu using version 1 of the attached Zaqoota template. Keep every printed price and spelling exact; use PKR amounts, preserve English and Urdu in separate fields, and do not invent ingredients, prices, availability, sizes, or modifiers. Put each dish in its category. Use variants for required portion/size prices and modifiers for optional paid extras. Return JSON only; the restaurant owner will review every item before saving.`;

const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected an object.');
  return value as Record<string, unknown>;
};
const text = (value: unknown, label: string, max: number, optional = false): string | null => {
  if (value == null && optional) return null;
  if (typeof value !== 'string') throw new Error(`${label} must be text.`);
  const clean = value.trim();
  if ((!clean && !optional) || clean.length > max) throw new Error(`${label} must be ${optional ? 'at most' : '1–'}${max} characters.`);
  return clean || null;
};
const amount = (value: unknown, label: string): number => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 10000000 || Math.round(value * 100) !== value * 100) {
    throw new Error(`${label} must be a non-negative PKR amount with up to two decimals.`);
  }
  return value;
};
const id = () => globalThis.crypto.randomUUID();

export function parseStructuredMenu(value: unknown): StructuredDishRow[] {
  if (typeof value === 'string' && new TextEncoder().encode(value).length > 220000) throw new Error('Menu JSON must be 220 KB or smaller.');
  const root = object(value);
  if (root.version !== 1 || !Array.isArray(root.categories) || root.categories.length < 1 || root.categories.length > 40) {
    throw new Error('Use template version 1 with 1–40 categories.');
  }
  const rows: StructuredDishRow[] = [];
  const seen = new Set<string>();
  for (const rawCategory of root.categories) {
    const category = object(rawCategory);
    const categoryName = text(category.name, 'Category name', 100) as string;
    const categoryUr = text(category.name_ur, 'Urdu category name', 120, true);
    if (!Array.isArray(category.dishes) || category.dishes.length > 80) throw new Error(`${categoryName}: dishes must be a list.`);
    for (const rawDish of category.dishes) {
      const dish = object(rawDish);
      if (rows.length >= 80) throw new Error('A menu import can contain at most 80 dishes.');
      const name = text(dish.name, 'Dish name', 120) as string;
      const key = `${categoryName.normalize('NFKC').trim().toLowerCase()}|${name.normalize('NFKC').trim().toLowerCase()}`;
      if (seen.has(key)) throw new Error(`Duplicate dish in file: ${name}.`);
      seen.add(key);
      if (dish.currency !== 'PKR') throw new Error(`${name}: currency must be PKR.`);
      const groups: DishOptionGroup[] = [];
      for (const [kind, rawGroups] of [['size', dish.variants], ['modifier', dish.modifiers]] as const) {
        if (rawGroups == null) continue;
        if (!Array.isArray(rawGroups) || rawGroups.length > 12) throw new Error(`${name}: invalid ${kind} groups.`);
        for (const rawGroup of rawGroups) {
          const group = object(rawGroup);
          const groupName = text(group.name, 'Option group name', 80) as string;
          if (!Array.isArray(group.choices) || group.choices.length < 1 || group.choices.length > 24) throw new Error(`${groupName}: include 1–24 choices.`);
          const required = kind === 'size' || group.required === true;
          const maxSelect = kind === 'size' ? 1 : group.max_select ?? 1;
          if (!Number.isInteger(maxSelect) || Number(maxSelect) < 1 || Number(maxSelect) > group.choices.length) throw new Error(`${groupName}: invalid max_select.`);
          groups.push({
            id: id(), name: groupName, name_ur: text(group.name_ur, 'Urdu option name', 120, true), kind,
            required, min_select: required ? 1 : 0, max_select: Number(maxSelect), is_available: true,
            choices: group.choices.map(rawChoice => {
              const choice = object(rawChoice);
              const choiceName = text(choice.name, 'Choice name', 80) as string;
              return { id: id(), name: choiceName, name_ur: text(choice.name_ur, 'Urdu choice name', 120, true), is_available: true,
                ...(kind === 'size' ? { price_override: amount(choice.price, `${choiceName} price`) }
                  : { price_adjustment: amount(choice.price_adjustment ?? 0, `${choiceName} add-on`) }) };
            }),
          });
        }
      }
      const errors = validateDishOptionGroups(groups);
      if (errors.length) throw new Error(`${name}: ${errors[0]}`);
      rows.push({ import_source: 'structured', category: categoryName, category_ur: categoryUr,
        name, name_ur: text(dish.name_ur, 'Urdu dish name', 120, true),
        description: text(dish.description, 'Dish description', 1000, true),
        description_ur: text(dish.description_ur, 'Urdu dish description', 1000, true),
        price: amount(dish.price, `${name} price`), currency: 'PKR',
        dietary: text(dish.dietary, 'Dietary information', 240, true), order_options: groups });
    }
  }
  if (!rows.length) throw new Error('The file contains no dishes.');
  return rows;
}
