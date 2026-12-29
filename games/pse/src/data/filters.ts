import type { Element } from "./elements";

const METALS = ["alkali-metal", "alkaline-earth-metal", "transition-metal", "post-transition-metal", "lanthanide", "actinide"];
const unconfirmed = (e: Element) => e.atomicNumber >= 117; // Ts, Og: svojstva nisu eksperimentalno potvrđena

const GROUPS = ["alkalijski metali (bez vodika)", "zemnoalkalijski metali", "skandijeva", "titanijeva", "vanadijeva", "kromova", "manganova", "željezova", "kobaltova", "niklova", "bakrova", "cinkova", "borova", "ugljikova", "dušikova (pniktogeni)", "halkogeni (kisikova)", "halogeni", "plemeniti plinovi"];
export const groupOf = (e: Element) => e.group || 3; // lantanoidi i aktinoidi: 3. skupina

export function matches(id: string, e: Element): boolean {
  if (id === "metals") return METALS.includes(e.category);
  if (id === "nonmetal") return ["nonmetal", "halogen", "noble-gas"].includes(e.category) && !unconfirmed(e) && e.symbol !== "At";
  if (id === "metalloid") return e.category === "metalloid" || e.symbol === "At";
  if (id === "halogen") return e.group === 17;
  if (id === "noble-gas") return e.group === 18;
  if (id.startsWith("g")) return groupOf(e) === Number(id.slice(1)) && !(id === "g1" && e.symbol === "H");
  if (id.startsWith("b")) return (e.category === "lanthanide" || e.category === "actinide" ? "f" : e.block) === id.slice(1);
  return e.category === id;
}

export const EXTRA_FILTERS = [
  { title: "Osnovna podjela", items: [["metals", "Svi metali"], ["nonmetal", "Svi nemetali"], ["metalloid", "Polumetali"]] },
  { title: "Skupine", items: GROUPS.map((n, i) => [`g${i + 1}`, `${i + 1}. ${n}`]) },
  { title: "Blokovi", items: ["s", "p", "d", "f"].map(b => [`b${b}`, `${b}-blok`]) },
];
