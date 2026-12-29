import { useState, useMemo } from "react";
import { elements, type Element } from "@/data/elements";
import { categoryColors } from "@/data/categoryColors";
import { EXTRA_FILTERS, matches, groupOf } from "@/data/filters";
import { Input } from "@/components/ui/input";
import { Search, Info } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/useTheme";

export default function PeriodicTable() {
  const [search, setSearch] = useState("");
  const [selectedElement, setSelectedElement] = useState<Element | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const { isDark } = useTheme();

  const filteredElements = useMemo(() => {
    if (!search.trim()) return elements;
    const lowerSearch = search.toLowerCase();
    return elements.filter(
      (e) =>
        e.nameCroatian.toLowerCase().includes(lowerSearch) ||
        e.symbol.toLowerCase().includes(lowerSearch) ||
        e.atomicNumber.toString().includes(lowerSearch)
    );
  }, [search]);

  const mainTable = elements.filter((e) => e.period <= 7 && e.category !== "lanthanide" && e.category !== "actinide");
  const lanthanides = elements.filter((e) => e.category === "lanthanide");
  const actinides = elements.filter((e) => e.category === "actinide");

  const getElementStyle = (category: string) => {
    const style = categoryColors[category];
    if (!style) {
      return isDark
        ? { backgroundColor: "#1e1e1e", color: "#d4d4d4", borderColor: "#3a3a3a" }
        : { backgroundColor: "#f3f4f6", color: "#1f2937", borderColor: "#d1d5db" };
    }
    return isDark
      ? { backgroundColor: style.darkBg, color: style.darkText, borderColor: style.darkBorder, boxShadow: `0 0 8px 2px ${style.darkBorder}55` }
      : { backgroundColor: style.bg, color: style.text, borderColor: style.border, boxShadow: `0 0 8px 2px ${style.border}70` };
  };

  const renderCell = (el: Element) => {
    const style = getElementStyle(el.category);
    const isMuted = (search && !filteredElements.includes(el)) || (selectedCategory && !matches(selectedCategory, el));

    return (
      <div
        key={el.atomicNumber}
        data-testid={`el-${el.symbol}`}
        onClick={() => setSelectedElement(el)}
        style={{
          gridColumn: el.category === "lanthanide" || el.category === "actinide" ? "auto" : (el.group || 0) + 1,
          gridRow: el.category === "lanthanide" ? 11 : el.category === "actinide" ? 12 : el.period + 1,
          ...style,
        }}
        className={cn(
          "relative flex flex-col justify-between p-1 cursor-pointer transition-all border rounded-md shadow-sm overflow-hidden",
          "hover:scale-110 hover:z-10 hover:shadow-md",
          isMuted ? "opacity-30 grayscale saturate-50" : "opacity-100"
        )}
      >
        <span className="text-[10px] leading-none font-semibold">{el.atomicNumber}</span>
        <span className="text-lg font-bold leading-none text-center block mt-1">{el.symbol}</span>
        <span className="text-[9px] leading-none text-center truncate mt-1">{el.nameCroatian}</span>
        <span className="text-[9px] leading-none opacity-80 mt-auto">{el.atomicMass.toFixed(2)}</span>
      </div>
    );
  };

  const labelCell = "flex items-center justify-center text-[11px] font-semibold text-muted-foreground select-none";

  return (
    <div className="container mx-auto py-8 px-4 flex flex-col gap-8 min-h-[calc(100vh-4rem)]">
      <div className="flex flex-col md:flex-row items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Periodni sustav elemenata</h1>
          <p className="text-muted-foreground mt-1 text-sm">Istražite svih 118 kemijskih elemenata</p>
        </div>
        <div className="relative w-full md:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Pretraži (npr. Vodik, H, 1)..."
            className="pl-9 bg-card"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="input-search-elements"
          />
        </div>
      </div>

      <div className="overflow-x-auto pb-6 -mx-4 px-4">
        {/*
          Grid layout:
          - Column 1 (2rem): period number labels
          - Columns 2–19 (18×): element cells for groups 1–18
          - Row 1 (1.5rem): group number labels
          - Rows 2–8 (7×): periods 1–7
          - Row 9: gap (empty spacer row)
          - Rows 10–11: f-block * / ** labels in col 1, and lanthanide/actinide sub-grids
        */}
        <p className="text-xs font-semibold text-muted-foreground mb-1">Skupine →  ·  Periode ↓</p>
        <div
          className="min-w-[1060px] w-full grid gap-1.5 mx-auto"
          style={{
            gridTemplateColumns: "2rem repeat(18, minmax(0, 1fr))",
            gridTemplateRows: "1.5rem repeat(7, minmax(64px, 1fr)) 12px minmax(64px,1fr) minmax(64px,1fr)",
          }}
        >
          {/* ── Group number headers (row 1, columns 2–19) ── */}
          {Array.from({ length: 18 }, (_, i) => (
            <div
              key={`g${i + 1}`}
              style={{ gridColumn: i + 2, gridRow: 1 }}
              className={labelCell}
            >
              {i + 1}
            </div>
          ))}

          {/* ── Period number labels (column 1, rows 2–8) ── */}
          {[1, 2, 3, 4, 5, 6, 7].map((period) => (
            <div
              key={`p${period}`}
              style={{ gridColumn: 1, gridRow: period + 1 }}
              className={labelCell}
            >
              {period}
            </div>
          ))}

          {/* ── Main table elements ── */}
          {mainTable.map(renderCell)}

          {/* ── F-block placeholder stars (col 4 = group 3+1, rows 7 and 8 = periods 6 and 7) ── */}
          <div className="col-start-4 row-start-7 flex items-center justify-center text-xs font-medium text-muted-foreground">*</div>
          <div className="col-start-4 row-start-8 flex items-center justify-center text-xs font-medium text-muted-foreground">**</div>

          {/* ── Lanthanide row label (col 2 = label col, row 10) ── */}
          <div className="col-start-2 row-start-10 flex items-center justify-end pr-1 text-xs font-medium text-muted-foreground">*</div>
          {/* ── Lanthanide sub-grid (col 4–18 = groups 3–17, row 10) ── */}
          <div
            className="col-start-4 col-span-15 row-start-10 grid gap-1.5"
            style={{ gridTemplateColumns: "repeat(15, minmax(0, 1fr))" }}
          >
            {lanthanides.map((el) => (
              <div key={el.atomicNumber} style={{ gridColumn: el.atomicNumber - 56 }}>
                {renderCell(el)}
              </div>
            ))}
          </div>

          {/* ── Actinide row label (col 2, row 11) ── */}
          <div className="col-start-2 row-start-11 flex items-center justify-end pr-1 text-xs font-medium text-muted-foreground">**</div>
          {/* ── Actinide sub-grid (col 4–18, row 11) ── */}
          <div
            className="col-start-4 col-span-15 row-start-11 grid gap-1.5"
            style={{ gridTemplateColumns: "repeat(15, minmax(0, 1fr))" }}
          >
            {actinides.map((el) => (
              <div key={el.atomicNumber} style={{ gridColumn: el.atomicNumber - 88 }}>
                {renderCell(el)}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Category legend */}
      <div className="flex flex-wrap gap-3 justify-center max-w-4xl mx-auto mt-4">
        {Object.entries(categoryColors).filter(([k]) => k !== "unknown").map(([key, value]) => {
          const isActive = selectedCategory === key;
          const isDimmed = selectedCategory && selectedCategory !== key;
          return (
            <button
              key={key}
              onClick={() => setSelectedCategory(isActive ? null : key)}
              className={cn(
                "flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-full border transition-all cursor-pointer",
                isActive
                  ? "scale-105 bg-card"
                  : isDimmed
                    ? "opacity-40 bg-card shadow-sm"
                    : "bg-card shadow-sm hover:scale-105"
              )}
              style={isActive ? {
                boxShadow: `0 0 0 2px ${isDark ? value.darkBorder : value.border}`,
                borderColor: isDark ? value.darkBorder : value.border,
              } : {}}
            >
              <div
                className="w-3 h-3 rounded-sm border"
                style={{
                  backgroundColor: isDark ? value.darkBg : value.bg,
                  borderColor: isDark ? value.darkBorder : value.border,
                }}
              />
              <span className="font-medium text-muted-foreground">{value.label}</span>
            </button>
          );
        })}
      </div>
      {EXTRA_FILTERS.map(section => (
        <div key={section.title} className="max-w-4xl mx-auto mt-6 text-center">
          <h3 className="text-sm font-semibold text-muted-foreground mb-2">{section.title}</h3>
          <div className="flex flex-wrap gap-2 justify-center">
            {section.items.map(([id, label]) => (
              <button key={id} onClick={() => setSelectedCategory(selectedCategory === id ? null : id)}
                className={cn("text-xs font-medium text-muted-foreground px-2.5 py-1.5 rounded-full border bg-card shadow-sm transition-all cursor-pointer",
                  selectedCategory === id ? "scale-105 ring-2 ring-primary" : selectedCategory ? "opacity-40" : "hover:scale-105")}>
                {label}
              </button>
            ))}
          </div>
        </div>
      ))}

      {/* Element detail modal — single close button (shadcn default) */}
      <Dialog open={!!selectedElement} onOpenChange={(open) => !open && setSelectedElement(null)}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden gap-0 bg-background border-none shadow-2xl">
          {selectedElement && (
            <>
              <div
                className="px-6 py-8 relative"
                style={getElementStyle(selectedElement.category)}
              >
                <div className="flex items-start gap-6">
                  <div className="flex-shrink-0 w-32 h-32 bg-white/40 backdrop-blur-md rounded-2xl flex flex-col items-center justify-center border border-white/20 shadow-lg">
                    <span className="text-sm font-bold opacity-80 self-start ml-3 -mt-2 w-full">{selectedElement.atomicNumber}</span>
                    <span className="text-6xl font-bold leading-none tracking-tighter -mt-2">{selectedElement.symbol}</span>
                    <span className="text-sm font-medium mt-1">{selectedElement.atomicMass.toFixed(3)}</span>
                  </div>
                  <div>
                    <DialogTitle className="text-3xl font-black mb-1">
                      {selectedElement.nameCroatian}
                    </DialogTitle>
                    <DialogDescription className="text-base font-medium opacity-90 text-inherit mb-4">
                      {selectedElement.name} (Latinski)
                    </DialogDescription>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline" className="bg-white/40 border-white/20 text-inherit hover:bg-white/50">
                        {categoryColors[selectedElement.category]?.label || selectedElement.category}
                      </Badge>
                      <Badge variant="outline" className="bg-white/40 border-white/20 text-inherit hover:bg-white/50">
                        Blok {selectedElement.block.toUpperCase()}
                      </Badge>
                      {selectedElement.state && (
                        <Badge variant="outline" className="bg-white/40 border-white/20 text-inherit hover:bg-white/50">
                          {selectedElement.state === "solid" ? "Čvrsto" : selectedElement.state === "liquid" ? "Tekuće" : selectedElement.state === "gas" ? "Plin" : "Nepoznato"}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              <ScrollArea className="h-[50vh] px-6 py-6 bg-card text-card-foreground">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <div>
                      <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
                        <Info className="h-4 w-4" /> Opće informacije
                      </h4>
                      <div className="space-y-3 bg-muted/30 p-4 rounded-xl border border-muted">
                        <div className="flex justify-between items-center border-b border-border/50 pb-2">
                          <span className="text-sm text-muted-foreground">Perioda</span>
                          <span className="font-medium">{selectedElement.period}</span>
                        </div>
                        <div className="flex justify-between items-center border-b border-border/50 pb-2">
                          <span className="text-sm text-muted-foreground">Skupina</span>
                          <span className="font-medium">{groupOf(selectedElement)}</span>
                        </div>
                        <div className="flex justify-between items-center border-b border-border/50 pb-2">
                          <span className="text-sm text-muted-foreground">Elektronska konf.</span>
                          <span className="font-medium font-mono text-sm">{selectedElement.electronConfiguration}</span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-3">Fizička svojstva</h4>
                      <div className="space-y-3 bg-muted/30 p-4 rounded-xl border border-muted">
                        <div className="flex justify-between items-center border-b border-border/50 pb-2">
                          <span className="text-sm text-muted-foreground">Talište</span>
                          <span className="font-medium">{selectedElement.meltingPoint ? `${selectedElement.meltingPoint} K` : "-"}</span>
                        </div>
                        <div className="flex justify-between items-center border-b border-border/50 pb-2">
                          <span className="text-sm text-muted-foreground">Vrelište</span>
                          <span className="font-medium">{selectedElement.boilingPoint ? `${selectedElement.boilingPoint} K` : "-"}</span>
                        </div>
                        <div className="flex justify-between items-center border-b border-border/50 pb-2">
                          <span className="text-sm text-muted-foreground">Gustoća</span>
                          <span className="font-medium">{selectedElement.density ? `${selectedElement.density} g/cm³` : "-"}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div>
                      <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-3">Otkriće i povijest</h4>
                      <div className="space-y-3 bg-muted/30 p-4 rounded-xl border border-muted">
                        <div className="flex justify-between items-center border-b border-border/50 pb-2">
                          <span className="text-sm text-muted-foreground">Otkrio</span>
                          <span className="font-medium text-right">{selectedElement.discoverer || "Od antike"}</span>
                        </div>
                        <div className="flex justify-between items-center border-b border-border/50 pb-2">
                          <span className="text-sm text-muted-foreground">Godina otkrića</span>
                          <span className="font-medium">{selectedElement.discoveryYear || "-"}</span>
                        </div>
                        <div className="flex justify-between items-center border-b border-border/50 pb-2">
                          <span className="text-sm text-muted-foreground">Država / Nacionalnost</span>
                          <span className="font-medium text-right">
                            {selectedElement.discoveryCountry ? `${selectedElement.discoveryCountry} (${selectedElement.discovererNationality})` : "-"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="col-span-1 md:col-span-2 space-y-6 mt-2">
                    <div>
                      <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-2">Opis</h4>
                      <p className="text-sm leading-relaxed bg-background p-4 rounded-xl border shadow-sm">
                        {selectedElement.description}
                      </p>
                    </div>

                    {selectedElement.funFact && (
                      <div
                        className="p-4 rounded-xl border"
                        style={{
                          backgroundColor: isDark
                            ? `${categoryColors[selectedElement.category]?.darkBg ?? "#1e1e1e"}cc`
                            : `${categoryColors[selectedElement.category]?.bg}40`,
                          borderColor: isDark
                            ? categoryColors[selectedElement.category]?.darkBorder
                            : categoryColors[selectedElement.category]?.border,
                        }}
                      >
                        <h4
                          className="font-semibold text-sm uppercase tracking-wider mb-1 flex items-center gap-2"
                          style={{
                            color: isDark
                              ? categoryColors[selectedElement.category]?.darkText
                              : categoryColors[selectedElement.category]?.text,
                          }}
                        >
                          💡 Zanimljivost
                        </h4>
                        <p className="text-sm font-medium leading-relaxed">
                          {selectedElement.funFact}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </ScrollArea>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
