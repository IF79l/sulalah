import { num } from './demo-store';

type Forms = { one: string; two: string; few: string; many: string; hundred: string; none: string };

/**
 * Arabic count agreement: 1 فرد واحد, 2 فردان, 3 to 10 أفراد, 11 to 99 فردًا, and a round hundred
 * or 101/102 take the singular (100 فرد). Counts above 100 follow their last two digits.
 */
function count(n: number, f: Forms): string {
  if (n === 0) return f.none;
  if (n === 1) return f.one;
  if (n === 2) return f.two;
  const tail = n % 100;
  if (tail === 0 || tail === 1 || tail === 2) return `${num(n)} ${f.hundred}`;
  if (tail <= 10) return `${num(n)} ${f.few}`;
  return `${num(n)} ${f.many}`;
}

export const peopleCount = (n: number) =>
  count(n, {
    none: 'لا أفراد بعد',
    one: 'فرد واحد',
    two: 'فردان',
    few: 'أفراد',
    many: 'فردًا',
    hundred: 'فرد',
  });

export const generationsCount = (n: number) =>
  count(n, {
    none: 'لا أجيال بعد',
    one: 'جيل واحد',
    two: 'جيلان',
    few: 'أجيال',
    many: 'جيلًا',
    hundred: 'جيل',
  });
