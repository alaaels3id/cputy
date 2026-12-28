import { ar } from './ar';
import { en } from './en';

export type Language = 'en' | 'ar';

export type Translations = typeof en;

/** Keys of plain text. Text that takes values is a function, read through `text`. */
export type TextKey = { [K in keyof Translations]: Translations[K] extends string ? K : never }[keyof Translations];

export const translations: Record<Language, Translations> = { en, ar };
