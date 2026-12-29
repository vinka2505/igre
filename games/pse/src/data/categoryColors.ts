export const categoryColors: Record<string, {
  bg: string; text: string; border: string; label: string;
  darkBg: string; darkText: string; darkBorder: string;
}> = {
  "alkali-metal":          { bg: "#FFD6E0", text: "#9B1D3C", border: "#F4A7B9", label: "Alkalijski metali",       darkBg: "#3a1c28", darkText: "#e8a8bc", darkBorder: "#c0607a" },
  "alkaline-earth-metal":  { bg: "#FFE8C8", text: "#7D4E00", border: "#FFCBA4", label: "Zemnoalkalijski metali",  darkBg: "#382408", darkText: "#e8c888", darkBorder: "#c09050" },
  "transition-metal":      { bg: "#E8F5E9", text: "#1B5E20", border: "#A8E6CF", label: "Prijelazni metali",    darkBg: "#182e1c", darkText: "#88d898", darkBorder: "#4aaa70" },
  "post-transition-metal": { bg: "#E3F2FD", text: "#0D47A1", border: "#90CAF9", label: "Ostali metali",        darkBg: "#101e38", darkText: "#88b8e8", darkBorder: "#4a90d0" },
  "metalloid":             { bg: "#F3E5F5", text: "#4A148C", border: "#CE93D8", label: "Polumetali",            darkBg: "#241430", darkText: "#c098e0", darkBorder: "#9050b8" },
  "nonmetal":              { bg: "#FFF9C4", text: "#827717", border: "#FFF176", label: "Nemetali",             darkBg: "#302800", darkText: "#e0d060", darkBorder: "#b8a830" },
  "halogen":               { bg: "#B2EBF2", text: "#006064", border: "#26C6DA", label: "Halogeni",             darkBg: "#083038", darkText: "#58d0e0", darkBorder: "#30a8b8" },
  "noble-gas":             { bg: "#EDE7F6", text: "#311B92", border: "#B39DDB", label: "Plemeniti plinovi",    darkBg: "#180e30", darkText: "#a888d8", darkBorder: "#7855b8" },
  "lanthanide":            { bg: "#FCE4EC", text: "#880E4F", border: "#F48FB1", label: "Lantanoidi",            darkBg: "#380820", darkText: "#e898b8", darkBorder: "#c05080" },
  "actinide":              { bg: "#FBE9E7", text: "#BF360C", border: "#FFAB91", label: "Aktinoidi",             darkBg: "#341000", darkText: "#e0a870", darkBorder: "#c07040" },
  "unknown":               { bg: "#F5F5F5", text: "#424242", border: "#E0E0E0", label: "Nepoznato",            darkBg: "#202020", darkText: "#b0b0b0", darkBorder: "#505050" },
};

export const SPRING_COLORS = [
  "#7bc67e","#c3b1e1","#f4a7b9","#90caf9","#ffe082",
  "#ffcba4","#80deea","#ce93d8","#f48fb1","#a5d6a7","#b39ddb"
];
