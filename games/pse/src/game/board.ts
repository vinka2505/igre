import { elements, type Element } from "@/data/elements";

export const getElementKey = (el: Element): string => {
  if (el.category === "lanthanide") return `6|${el.atomicNumber}`;
  if (el.category === "actinide") return `7|${el.atomicNumber}`;
  return `${el.period}|${el.group}`;
};

// Build a map of key -> element
export const elementByKey = new Map<string, Element>(
  elements.map(e => [getElementKey(e), e])
);

// Get all keys adjacent (including diagonal) to a given key
export function getAdjacentKeys(key: string): string[] {
  const el = elementByKey.get(key);
  if (!el) return [];
  const adjacents: string[] = [];

  if (el.category === "lanthanide") {
    // lanthanides: atomicNumber 57-71, key = 6|atomicNumber
    const an = el.atomicNumber;
    for (const dan of [-1, 0, 1]) {
      for (const dp of [-1, 0, 1]) {
        if (dan === 0 && dp === 0) continue;
        const newPeriod = 6 + dp;
        const newAN = an + dan;
        let nkey: string;
        if (newPeriod === 6) {
          // same lanthanide row
          nkey = `6|${newAN}`;
        } else if (newPeriod === 5 && newAN >= 57 && newAN <= 57) {
          // above La (which is in period 6 group 3): Ba is 6|2... hmm complex
          // Skip cross-zone adjacency for simplicity
          continue;
        } else {
          continue;
        }
        if (elementByKey.has(nkey)) adjacents.push(nkey);
      }
    }
  } else if (el.category === "actinide") {
    const an = el.atomicNumber;
    for (const dan of [-1, 0, 1]) {
      const newAN = an + dan;
      if (dan === 0) continue;
      const nkey = `7|${newAN}`;
      if (elementByKey.has(nkey)) adjacents.push(nkey);
    }
  } else {
    // Regular element
    const p = el.period;
    const g = el.group!;
    for (let dp = -1; dp <= 1; dp++) {
      for (let dg = -1; dg <= 1; dg++) {
        if (dp === 0 && dg === 0) continue;
        const nkey = `${p + dp}|${g + dg}`;
        if (elementByKey.has(nkey)) adjacents.push(nkey);
      }
    }
  }
  return adjacents;
}

