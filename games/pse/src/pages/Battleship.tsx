import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MonitorSmartphone, Globe, RefreshCcw, Anchor, Copy, Check, Wifi, WifiOff, RotateCcw } from "lucide-react";
import { elements, type Element } from "@/data/elements";
import { categoryColors } from "@/data/categoryColors";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { useTheme } from "@/hooks/useTheme";
import { getElementKey, elementByKey, getAdjacentKeys } from "@/game/board";
import { createSocket, type GameSocket } from "@/game/net";

interface ShipCell {
  period: number;
  group: number;
  key: string;
}

interface Ship {
  type: "battleship" | "cruiser" | "destroyer" | "submarine";
  cells: ShipCell[];
  sunk: boolean;
  all?: string[];
}

interface ShotRecord {
  key: string;
  period: number;
  group: number;
  elName: string;
  elSymbol: string;
  elAtomicNumber: number;
  result: "hit" | "miss" | "sunk";
  by: 1 | 2;
}

interface ServerState {
  code: string;
  type: "state";
  phase: "waiting" | "p1-place" | "p2-place" | "battle" | "game-over";
  playerId: 1 | 2;
  attacker: 1 | 2;
  lastShot: ShotRecord | null;
  winner: 1 | 2 | null;
  myName: string;
  opponentName: string;
  opponentConnected: boolean;
  myShips: Ship[];
  opponentShips: Ship[];
  myReceivedShots: [string, "hit" | "miss" | "sunk"][];
  opponentReceivedShots: [string, "hit" | "miss" | "sunk"][];
  myFired: ShotRecord[];
  opponentFired: ShotRecord[];
  myReady: boolean;
  opponentReady: boolean;
  rematch: (1 | 2)[];
}

const SHIPS_CONFIG = [
  { type: "battleship" as const, size: 4, count: 1, name: "Bojni brod" },
  { type: "cruiser" as const, size: 3, count: 2, name: "Krstarica" },
  { type: "destroyer" as const, size: 2, count: 3, name: "Razarač" },
  { type: "submarine" as const, size: 1, count: 4, name: "Podmornica" },
];

// Get all consecutive keys from a starting element in a direction for a given size
function getShipCells(startKey: string, size: number, direction: "horizontal" | "vertical"): ShipCell[] | null {
  const startEl = elementByKey.get(startKey);
  if (!startEl) return null;

  const cells: ShipCell[] = [];

  if (startEl.category === "lanthanide" || startEl.category === "actinide") {
    // Only horizontal allowed in f-block rows
    if (direction === "vertical") return null;
    const baseAN = startEl.atomicNumber;
    for (let i = 0; i < size; i++) {
      const an = baseAN + i;
      const zone = startEl.category === "lanthanide" ? 6 : 7;
      const key = `${zone}|${an}`;
      const el = elementByKey.get(key);
      if (!el || el.category !== startEl.category) return null;
      cells.push({ period: el.period, group: el.group ?? 0, key });
    }
  } else {
    const p = startEl.period;
    const g = startEl.group!;
    for (let i = 0; i < size; i++) {
      let nkey: string;
      if (direction === "horizontal") {
        nkey = `${p}|${g + i}`;
      } else {
        nkey = `${p + i}|${g}`;
      }
      const el = elementByKey.get(nkey);
      if (!el || el.category === "lanthanide" || el.category === "actinide") return null;
      cells.push({ period: el.period, group: el.group ?? 0, key: nkey });
    }
  }
  return cells;
}

// Validate a set of ships (for online mode sending to server)
function validatePlacement(ships: Ship[]): boolean {
  const expected: Record<string, number> = { battleship: 1, cruiser: 2, destroyer: 3, submarine: 4 };
  const counts: Record<string, number> = {};
  for (const s of ships) {
    counts[s.type] = (counts[s.type] ?? 0) + 1;
  }
  for (const [type, count] of Object.entries(expected)) {
    if ((counts[type] ?? 0) !== count) return false;
  }
  return true;
}

// Check if placing a ship conflicts with existing ships (overlap + buffer)
function hasConflict(newCells: ShipCell[], existingShips: Ship[]): boolean {
  const occupiedKeys = new Set<string>();
  const bufferKeys = new Set<string>();

  for (const ship of existingShips) {
    for (const cell of ship.cells) {
      occupiedKeys.add(cell.key);
      for (const adj of getAdjacentKeys(cell.key)) {
        bufferKeys.add(adj);
      }
      bufferKeys.add(cell.key);
    }
  }

  for (const cell of newCells) {
    if (occupiedKeys.has(cell.key)) return true;
    if (bufferKeys.has(cell.key)) return true;
  }
  return false;
}

// ─── Board Component ──────────────────────────────────────────────────────────

interface BoardProps {
  ships: Ship[];
  receivedShots: [string, "hit" | "miss" | "sunk"][];
  onCellClick?: (key: string, el: Element) => void;
  highlightCells?: string[];
  highlightConflict?: boolean;
  showShips?: boolean;
  disabled?: boolean;
  compact?: boolean;
}

function Board({ ships, receivedShots, onCellClick, highlightCells, highlightConflict, showShips = true, disabled, compact }: BoardProps) {
  const { isDark } = useTheme();
  const receivedMap = new Map(receivedShots);
  const shipKeys = new Set(ships.flatMap(s => s.cells.map(c => c.key)));
  const sunkKeys = new Set(ships.filter(s => s.sunk).flatMap(s => s.cells.map(c => c.key)));
  const highlightSet = new Set(highlightCells ?? []);

  const mainElements = elements.filter(
    e => e.category !== "lanthanide" && e.category !== "actinide"
  );
  const lanthanides = elements.filter(e => e.category === "lanthanide");
  const actinides = elements.filter(e => e.category === "actinide");

  const cellSize = compact ? "min-w-[22px] min-h-[22px] text-[9px]" : "min-w-[28px] min-h-[28px] text-[10px]";

  const renderCell = (el: Element) => {
    const key = getElementKey(el);
    const shotResult = receivedMap.get(key);
    const isShip = showShips && shipKeys.has(key);
    const isSunk = sunkKeys.has(key);
    const isHighlight = highlightSet.has(key);
    const colors = categoryColors[el.category];

    let cellClass = "";
    let style: React.CSSProperties = {};

    if (shotResult === "sunk" || isSunk) {
      cellClass = "bg-purple-500 border-purple-700 text-white";
    } else if (shotResult === "hit") {
      cellClass = "bg-red-400 border-red-600 text-white";
    } else if (shotResult === "miss") {
      cellClass = isDark
        ? "bg-slate-700 border-slate-600 text-slate-400 opacity-60"
        : "bg-slate-200 border-slate-300 text-slate-400 opacity-60";
    } else if (isHighlight) {
      cellClass = highlightConflict
        ? (isDark ? "bg-red-900 border-red-700 text-red-200" : "bg-red-200 border-red-400 text-red-900")
        : (isDark ? "bg-emerald-900 border-emerald-600 text-emerald-200 ring-2 ring-emerald-600" : "bg-emerald-200 border-emerald-500 text-emerald-900 ring-2 ring-emerald-400");
    } else if (isShip) {
      cellClass = "bg-blue-400 border-blue-600 text-white";
    } else {
      style = isDark
        ? { backgroundColor: colors?.darkBg ?? "#1e1e1e", borderColor: colors?.darkBorder ?? "#3a3a3a", color: colors?.darkText ?? "#d4d4d4" }
        : { backgroundColor: colors?.bg ?? "#f5f5f5", borderColor: colors?.border ?? "#e0e0e0", color: colors?.text ?? "#333" };
    }

    return (
      <div
        key={el.atomicNumber}
        data-testid={`cell-${key}`}
        onClick={() => !disabled && !shotResult && onCellClick?.(key, el)}
        className={cn(
          "relative border rounded-[3px] flex items-center justify-center font-bold transition-all select-none",
          cellSize,
          cellClass,
          !disabled && !shotResult && onCellClick ? "cursor-pointer hover:opacity-80 hover:scale-105" : "",
          disabled ? "opacity-50 cursor-not-allowed" : ""
        )}
        style={style}
        title={`${el.nameCroatian} (${el.symbol})`}
      >
        {el.symbol}
        {shotResult === "sunk" && (() => {
          const [p, g] = key.split("|").map(Number);
          const horizontal = [g - 1, g + 1].some(n => receivedMap.get(`${p}|${n}`) === "sunk");
          const vertical = !horizontal && [p - 1, p + 1].some(n => receivedMap.get(`${n}|${g}`) === "sunk");
          return <span data-testid="strike" className={cn("absolute bg-slate-900 pointer-events-none", vertical ? "w-[2px] -top-[2px] -bottom-[2px] left-1/2" : "h-[2px] -left-[2px] -right-[2px] top-1/2")} />;
        })()}
      </div>
    );
  };

  const gap = compact ? "gap-[2px]" : "gap-[3px]";
  const cellWH = cn("flex-shrink-0", compact ? "w-[22px] h-[22px]" : "w-[28px] h-[28px]");
  const labelCls = cn(cellWH, "flex items-center justify-center font-semibold text-muted-foreground select-none");

  return (
    <div className="overflow-x-auto">
      <div className="w-max mx-auto flex gap-[4px]">

        {/* Left column: period number labels */}
        <div className={cn("flex flex-col", gap)}>
          {/* Corner — aligns with the group header row */}
          <div className={cellWH} />
          {/* Period labels 1–7 */}
          {[1, 2, 3, 4, 5, 6, 7].map(p => (
            <div key={p} className={cn(labelCls, "text-[8px]")}>{p}</div>
          ))}
          {/* Gap spacer — aligns with the h-[6px] separator */}
          <div className="h-[6px]" />
          {/* f-block row labels */}
          <div className={cn(labelCls, "text-[7px]")}>*</div>
          <div className={cn(labelCls, "text-[7px]")}>**</div>
        </div>

        {/* Right: group header + main table + f-block rows */}
        <div className="col-span-full text-center text-[9px] font-semibold text-muted-foreground">Skupine →  ·  Periode ↓</div>
        <div className={cn("flex flex-col", gap)}>
          {/* Group number header row */}
          <div className={cn("flex", gap)}>
            {Array.from({ length: 18 }, (_, i) => (
              <div key={i} className={cn(labelCls, "text-[8px]")}>{i + 1}</div>
            ))}
          </div>

          {/* Main table: periods 1–7 */}
          {[1, 2, 3, 4, 5, 6, 7].map(period => {
            const rowEls = mainElements.filter(e => e.period === period);
            return (
              <div key={period} className={cn("flex", gap)}>
                {Array.from({ length: 18 }, (_, i) => {
                  const group = i + 1;
                  const el = rowEls.find(e => e.group === group);
                  if (!el) {
                    const fLabel = (period === 6 && group === 3) ? "*" : (period === 7 && group === 3) ? "**" : null;
                    return <div key={`empty-${period}-${group}`} className={cn(cellWH, fLabel ? "flex items-center justify-center text-[7px] font-medium text-muted-foreground" : "")}>{fLabel}</div>;
                  }
                  return renderCell(el);
                })}
              </div>
            );
          })}

          {/* Gap */}
          <div className="h-[6px]" />

          {/* Lanthanide row */}
          <div className={cn("flex", gap)}>
            <div className={cellWH} />
            <div className={cellWH} />
            {lanthanides.map(el => renderCell(el))}
          </div>

          {/* Actinide row */}
          <div className={cn("flex", gap)}>
            <div className={cellWH} />
            <div className={cellWH} />
            {actinides.map(el => renderCell(el))}
          </div>
        </div>

      </div>
    </div>
  );
}

// ─── Ship Placement Component ─────────────────────────────────────────────────

interface PlacementState {
  ships: Ship[];
  selectedShipType: string | null;
  direction: "horizontal" | "vertical";
  hoverKey: string | null;
}

function randomFleet(): Ship[] {
  const keys = Array.from(elementByKey.keys());
  for (;;) {
    const ships: Ship[] = [];
    for (const cfg of SHIPS_CONFIG) {
      for (let n = 0; n < cfg.count; n++) {
        for (let attempt = 0; attempt < 500; attempt++) {
          const cells = getShipCells(keys[Math.floor(Math.random() * keys.length)], cfg.size, Math.random() < 0.5 ? "horizontal" : "vertical");
          if (cells && !hasConflict(cells, ships)) { ships.push({ type: cfg.type, cells, sunk: false }); break; }
        }
      }
    }
    if (ships.length === SHIPS_CONFIG.reduce((a, c) => a + c.count, 0)) return ships;
  }
}

function ShipPlacement({ onConfirm, playerLabel }: { onConfirm: (ships: Ship[]) => void; playerLabel: string }) {
  const [state, setState] = useState<PlacementState>({
    ships: [],
    selectedShipType: SHIPS_CONFIG[0].type,
    direction: "horizontal",
    hoverKey: null,
  });
  const { toast } = useToast();

  const remaining = SHIPS_CONFIG.map(cfg => ({
    ...cfg,
    remaining: cfg.count - state.ships.filter(s => s.type === cfg.type).length,
  }));

  const nextShip = remaining.find(r => r.remaining > 0);

  const previewCells = state.selectedShipType && state.hoverKey
    ? ((): string[] => {
        const cfg = SHIPS_CONFIG.find(c => c.type === state.selectedShipType);
        if (!cfg) return [];
        const cells = getShipCells(state.hoverKey, cfg.size, state.direction);
        return cells ? cells.map(c => c.key) : [];
      })()
    : [];

  const previewConflict = previewCells.length > 0
    ? hasConflict(previewCells.map(k => ({ key: k, period: 0, group: 0 })), state.ships)
    : false;

  const handleCellClick = useCallback((key: string) => {
    if (!state.selectedShipType) return;
    const cfg = SHIPS_CONFIG.find(c => c.type === state.selectedShipType);
    if (!cfg) return;

    const cells = getShipCells(key, cfg.size, state.direction);
    if (!cells) {
      toast({ title: "Nevažeće postavljanje", description: "Brod ne stane na tom mjestu u tom smjeru.", variant: "destructive" });
      return;
    }
    if (hasConflict(cells, state.ships)) {
      toast({ title: "Konflikt", description: "Brodovi se ne smiju doticati ni preklapati.", variant: "destructive" });
      return;
    }

    const newShip: Ship = { type: cfg.type, cells, sunk: false };
    const newShips = [...state.ships, newShip];
    const nextType = SHIPS_CONFIG.find(c => {
      const count = newShips.filter(s => s.type === c.type).length;
      return count < c.count;
    });

    setState(prev => ({
      ...prev,
      ships: newShips,
      selectedShipType: nextType?.type ?? null,
      hoverKey: null,
    }));
  }, [state, toast]);

  const handleUndo = () => {
    setState(prev => {
      const newShips = prev.ships.slice(0, -1);
      const nextType = SHIPS_CONFIG.find(c => {
        const count = newShips.filter(s => s.type === c.type).length;
        return count < c.count;
      });
      return { ...prev, ships: newShips, selectedShipType: nextType?.type ?? null };
    });
  };

  const handleReset = () => {
    setState({ ships: [], selectedShipType: SHIPS_CONFIG[0].type, direction: "horizontal", hoverKey: null });
  };

  const allPlaced = validatePlacement(state.ships);

  const highlightCells = previewCells.length > 0 ? previewCells
    : (state.hoverKey && !state.selectedShipType ? [state.hoverKey] : []);

  return (
    <div className="flex flex-col items-center gap-6">
      <div>
        <h2 className="text-xl font-bold text-center">{playerLabel} — Postavljanje brodova</h2>
        <p className="text-muted-foreground text-sm text-center mt-1">Kliknite na element za postavljanje broda</p>
      </div>

      {/* Ship selector */}
      <div className="flex flex-wrap gap-2 justify-center">
        {remaining.map(cfg => (
          <button
            key={cfg.type}
            data-testid={`ship-select-${cfg.type}`}
            onClick={() => setState(prev => ({ ...prev, selectedShipType: cfg.remaining > 0 ? cfg.type : prev.selectedShipType }))}
            disabled={cfg.remaining === 0}
            className={cn(
              "px-3 py-1.5 rounded-lg border text-sm font-medium transition-all",
              state.selectedShipType === cfg.type
                ? "bg-primary text-primary-foreground border-primary shadow"
                : cfg.remaining > 0
                ? "bg-card hover:border-primary text-foreground"
                : "opacity-40 bg-card text-muted-foreground line-through"
            )}
          >
            {cfg.name} {cfg.size > 1 ? `(×${cfg.size})` : ""} — {cfg.remaining} ostalo
          </button>
        ))}
      </div>

      {/* Direction toggle */}
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted-foreground">Smjer:</span>
        <button
          data-testid="direction-horizontal"
          onClick={() => setState(prev => ({ ...prev, direction: "horizontal" }))}
          className={cn("px-3 py-1.5 rounded-lg border text-sm font-medium transition-all", state.direction === "horizontal" ? "bg-primary text-primary-foreground" : "bg-card hover:border-primary")}
        >
          Horizontalno →
        </button>
        <button
          data-testid="direction-vertical"
          onClick={() => setState(prev => ({ ...prev, direction: "vertical" }))}
          className={cn("px-3 py-1.5 rounded-lg border text-sm font-medium transition-all", state.direction === "vertical" ? "bg-primary text-primary-foreground" : "bg-card hover:border-primary")}
        >
          Vertikalno ↓
        </button>
      </div>

      {/* Board */}
      <div
        className="bg-card rounded-xl border shadow-sm p-3"
        onMouseLeave={() => setState(prev => ({ ...prev, hoverKey: null }))}
      >
        <div
          onMouseMove={(e) => {
            const target = (e.target as HTMLElement).closest("[data-testid^='cell-']");
            if (target) {
              const key = target.getAttribute("data-testid")?.replace("cell-", "") ?? null;
              setState(prev => prev.hoverKey !== key ? { ...prev, hoverKey: key } : prev);
            }
          }}
          onClick={(e) => {
            const target = (e.target as HTMLElement).closest("[data-testid^='cell-']");
            if (target) {
              const key = target.getAttribute("data-testid")?.replace("cell-", "") ?? null;
              if (key) handleCellClick(key);
            }
          }}
        >
          <Board
            ships={state.ships}
            receivedShots={[]}
            highlightCells={highlightCells}
            highlightConflict={previewConflict}
            showShips
            compact
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <Button variant="outline" size="sm" onClick={handleUndo} disabled={state.ships.length === 0}>
          <RotateCcw className="w-4 h-4 mr-1" /> Poništi
        </Button>
        <Button variant="outline" size="sm" onClick={handleReset} disabled={state.ships.length === 0}>
          Resetiraj
        </Button>
        <Button variant="outline" size="sm" data-testid="auto-place"
          onClick={() => setState(prev => ({ ...prev, ships: randomFleet(), hoverKey: null }))}>
          Postavi automatski
        </Button>
        <Button
          data-testid="confirm-placement"
          disabled={!allPlaced}
          onClick={() => onConfirm(state.ships)}
          className="px-6"
        >
          {allPlaced ? "Potvrdi postavljanje" : nextShip ? `Postavi ${nextShip.name}` : "Postavljanje..."}
        </Button>
      </div>
    </div>
  );
}

// ─── Gađanje upisom koordinata ────────────────────────────────────────────────

function FireForm({ disabled, shots, onFire }: { disabled: boolean; shots: [string, "hit" | "miss" | "sunk"][]; onFire: (key: string, el: Element) => void }) {
  const [row, setRow] = useState("");
  const [col, setCol] = useState("");
  const { toast } = useToast();
  const [choices, setChoices] = useState<[string, Element][]>([]);

  const shoot = (key: string, el: Element) => {
    if (shots.some(s => s[0] === key)) {
      toast({ title: "Već gađano", description: "Na to mjesto ste već pucali.", variant: "destructive" });
      return;
    }
    onFire(key, el);
    setCol(""); setChoices([]);
  };
  const fire = () => {
    const found = Array.from(elementByKey).filter(([, e]) => e.period === Number(row) && (e.group || 3) === Number(col));
    if (!found.length) toast({ title: "Tu nema elementa", description: "Provjerite periodu i skupinu.", variant: "destructive" });
    else if (found.length === 1) shoot(...found[0]);
    else setChoices(found);
  };

  return (
    <div className="flex flex-wrap items-end justify-center gap-3 mt-2">
      <label className="text-sm font-medium">
        Perioda
        <select data-testid="fire-period" value={row} onChange={e => { setRow(e.target.value); setChoices([]); }} className="block h-9 rounded-md border bg-background px-2">
          <option value="">–</option>
          {[1, 2, 3, 4, 5, 6, 7].map(p => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
      <label className="text-sm font-medium">
        Skupina (1–18)
        <Input data-testid="fire-group" type="number" min={1} max={18} value={col} className="w-32"
          onChange={e => { setCol(e.target.value); setChoices([]); }} onKeyDown={e => e.key === "Enter" && !disabled && fire()} />
      </label>
      <Button data-testid="fire-button" disabled={disabled || !row || !col} onClick={fire}>Gađaj</Button>
      {choices.length > 0 && !disabled && (
        <div className="basis-full flex flex-wrap justify-center gap-1">
          <p className="basis-full text-center text-sm">U 3. skupini ove periode ima 15 elemenata. Odaberite element:</p>
          {choices.map(([k, e]) => <Button key={k} size="sm" variant="outline" data-testid={`choice-${e.symbol}`} disabled={shots.some(s => s[0] === k)} onClick={() => shoot(k, e)}>{e.symbol}</Button>)}
        </div>
      )}
    </div>
  );
}

// ─── Battle Board View ────────────────────────────────────────────────────────

interface BattleViewProps {
  myShips: Ship[];
  opponentShips: Ship[];
  myReceivedShots: [string, "hit" | "miss" | "sunk"][];
  opponentReceivedShots: [string, "hit" | "miss" | "sunk"][];
  isMyTurn: boolean;
  onFire: (key: string, el: Element) => void;
  myName: string;
  opponentName: string;
  lastShot: ShotRecord | null;
}

function BattleView({ myShips, opponentShips, myReceivedShots, opponentReceivedShots, isMyTurn, onFire, myName, opponentName, lastShot }: BattleViewProps) {
  // Only show sunk ships on opponent board
  const visibleOpponentShips = opponentShips.filter(s => s.sunk);

  return (
    <div className="flex flex-col gap-6 items-center w-full">
      {/* Turn indicator */}
      <div className={cn(
        "px-6 py-3 rounded-full font-bold text-lg transition-all",
        isMyTurn ? "bg-emerald-100 text-emerald-800 ring-2 ring-emerald-400" : "bg-slate-100 text-slate-500"
      )}>
        {isMyTurn ? "Vaš je red — napadajte!" : `Red je na ${opponentName}...`}
      </div>

      {lastShot && (
        <div className={cn(
          "text-sm px-4 py-2 rounded-lg font-medium",
          lastShot.result === "sunk" ? "bg-purple-100 text-purple-800" :
          lastShot.result === "hit" ? "bg-red-100 text-red-800" :
          "bg-slate-100 text-slate-600"
        )}>
          {lastShot.result === "sunk" ? `Potopljeno! ${lastShot.elName} (${lastShot.elSymbol})` :
           lastShot.result === "hit" ? `Pogodak! ${lastShot.elName} (${lastShot.elSymbol})` :
           `Promašaj — ${lastShot.elName} (${lastShot.elSymbol})`}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 w-full">
        {/* Opponent board — attack here */}
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold text-center text-sm text-muted-foreground uppercase tracking-wide">
            Protivnička ploča ({opponentName}) — napadajte ovdje
          </h3>
          <div className="bg-card rounded-xl border shadow-sm p-3">
            <Board
              ships={visibleOpponentShips}
              receivedShots={opponentReceivedShots}
              showShips={false}
              onCellClick={isMyTurn ? onFire : undefined}
              disabled={!isMyTurn}
              compact
            />
          </div>
          <FireForm disabled={!isMyTurn} shots={opponentReceivedShots} onFire={onFire} />
        </div>

        {/* My board — defense */}
        <div className="flex flex-col gap-2">
          <h3 className="font-semibold text-center text-sm text-muted-foreground uppercase tracking-wide">
            Vaša ploča ({myName})
          </h3>
          <div className="bg-card rounded-xl border shadow-sm p-3 opacity-90">
            <Board
              ships={myShips}
              receivedShots={myReceivedShots}
              showShips
              compact
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Local Game Logic ─────────────────────────────────────────────────────────

type LocalPhase = "p1-place" | "pass-to-p2" | "p2-place" | "pass-to-battle" | "battle" | "pass-after-shot" | "game-over";

interface LocalState {
  phase: LocalPhase;
  p1Ships: Ship[];
  p2Ships: Ship[];
  p1ReceivedShots: [string, "hit" | "miss" | "sunk"][];
  p2ReceivedShots: [string, "hit" | "miss" | "sunk"][];
  attacker: 1 | 2;
  winner: 1 | 2 | null;
  lastShot: ShotRecord | null;
}

function processLocalShot(state: LocalState, key: string, el: Element): LocalState {
  const defender = state.attacker === 1 ? state.p2Ships : state.p1Ships;
  const setDefReceivedShots = state.attacker === 1 ? "p2ReceivedShots" : "p1ReceivedShots";

  // Clone defender ships
  const newDefShips: Ship[] = defender.map(s => ({
    ...s,
    cells: [...s.cells],
    all: s.all ?? s.cells.map(c => c.key),
  }));

  let result: "hit" | "miss" | "sunk" = "miss";
  let sunkAll: string[] = [];
  for (const ship of newDefShips) {
    if (ship.sunk) continue;
    const idx = ship.cells.findIndex(c => c.key === key);
    if (idx !== -1) {
      ship.cells.splice(idx, 1);
      result = ship.cells.length === 0 ? "sunk" : "hit";
      if (result === "sunk") { ship.sunk = true; sunkAll = ship.all!; }
      break;
    }
  }

  const shot: ShotRecord = {
    key, period: el.period, group: el.group ?? 0,
    elName: el.nameCroatian, elSymbol: el.symbol, elAtomicNumber: el.atomicNumber,
    result, by: state.attacker,
  };

  const newReceivedShots: [string, "hit" | "miss" | "sunk"][] = [
    ...(state[setDefReceivedShots] as [string, "hit" | "miss" | "sunk"][]),
    [key, result],
  ];
  newReceivedShots.forEach((r, i) => { if (sunkAll.includes(r[0])) newReceivedShots[i] = [r[0], "sunk"]; });

  const allSunk = newDefShips.every(s => s.sunk);

  return {
    ...state,
    [state.attacker === 1 ? "p2Ships" : "p1Ships"]: newDefShips,
    [setDefReceivedShots]: newReceivedShots,
    lastShot: shot,
    attacker: state.attacker === 1 ? 2 : 1,
    phase: allSunk ? "game-over" : "pass-after-shot",
    winner: allSunk ? state.attacker : null,
  };
}

// ─── Session helpers for online room rejoin ───────────────────────────────────

const REJOIN_KEY = "pse_batt_session";

function saveSession(code: string, playerId: 1 | 2, name: string) {
  try { sessionStorage.setItem(REJOIN_KEY, JSON.stringify({ code, playerId, name })); } catch {}
}
function loadSession(): { code: string; playerId: 1 | 2; name: string } | null {
  try { return JSON.parse(sessionStorage.getItem(REJOIN_KEY) ?? "null"); } catch { return null; }
}
function clearSession() {
  try { sessionStorage.removeItem(REJOIN_KEY); } catch {}
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Battleship() {
  const [screen, setScreen] = useState<"menu" | "local" | "online">("menu");

  // Local game
  const [localState, setLocalState] = useState<LocalState>({
    phase: "p1-place",
    p1Ships: [],
    p2Ships: [],
    p1ReceivedShots: [],
    p2ReceivedShots: [],
    attacker: 1,
    winner: null,
    lastShot: null,
  });

  // Online game
  const wsRef = useRef<GameSocket | null>(null);
  const pendingNameRef = useRef<string>("");
  const [onlinePhase, setOnlinePhase] = useState<"setup" | "connecting" | "waiting" | "placing" | "battle" | "game-over">("setup");
  const [serverState, setServerState] = useState<ServerState | null>(null);
  const [playerName, setPlayerName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [myPlayerId, setMyPlayerId] = useState<1 | 2 | null>(null);
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [savedSession, setSavedSession] = useState<{ code: string; playerId: 1 | 2; name: string } | null>(() => loadSession());

  const { toast } = useToast();

  const resetLocal = () => {
    setLocalState({
      phase: "p1-place",
      p1Ships: [],
      p2Ships: [],
      p1ReceivedShots: [],
      p2ReceivedShots: [],
      attacker: 1,
      winner: null,
      lastShot: null,
    });
    setScreen("local");
  };

  // WebSocket connect
  const connectWs = useCallback((onOpen: (ws: GameSocket) => void) => {
    if (wsRef.current?.readyState === 1) {
      onOpen(wsRef.current);
      return;
    }
    const ws = createSocket();
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      onOpen(ws);
    };
    ws.onclose = () => {
      setWsConnected(false);
    };
    ws.onerror = () => {
      toast({ title: "Greška veze", description: "Veza s drugim uređajem nije uspjela.", variant: "destructive" });
      setOnlinePhase("setup");
    };
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.type === "room_created") {
        setCreatedCode(msg.code);
        setMyPlayerId(1);
        setOnlinePhase("waiting");
        saveSession(msg.code, 1, pendingNameRef.current);
        setSavedSession({ code: msg.code, playerId: 1, name: pendingNameRef.current });
      } else if (msg.type === "room_joined") {
        setMyPlayerId(2);
        saveSession(msg.code, 2, pendingNameRef.current);
        setSavedSession({ code: msg.code, playerId: 2, name: pendingNameRef.current });
      } else if (msg.type === "error") {
        toast({ title: "Greška", description: msg.message, variant: "destructive" });
        setOnlinePhase(p => (p === "connecting" ? "setup" : p));
      } else if (msg.type === "state") {
        const state = msg as ServerState;
        setServerState(state);
        setMyPlayerId(state.playerId);
        setCreatedCode(state.code);
        if (state.phase === "waiting") setOnlinePhase("waiting");
        if (state.phase === "p1-place" || state.phase === "p2-place") {
          setOnlinePhase("placing");
        } else if (state.phase === "battle") {
          setOnlinePhase("battle");
        } else if (state.phase === "game-over") {
          setOnlinePhase("game-over");
        }
      }
    };
  }, [toast]);

  const handleCreateRoom = () => {
    if (!playerName.trim()) {
      toast({ title: "Unesite ime", description: "Unesite svoje ime.", variant: "destructive" });
      return;
    }
    pendingNameRef.current = playerName.trim();
    setOnlinePhase("connecting");
    connectWs((ws) => {
      ws.send(JSON.stringify({ action: "create_room", name: playerName.trim() }));
    });
  };

  const handleJoinRoom = () => {
    if (!playerName.trim() || !roomCode.trim()) {
      toast({ title: "Unesite podatke", description: "Unesite ime i kod sobe.", variant: "destructive" });
      return;
    }
    pendingNameRef.current = playerName.trim();
    setOnlinePhase("connecting");
    connectWs((ws) => {
      ws.send(JSON.stringify({ action: "join_room", code: roomCode.toUpperCase(), name: playerName.trim() }));
    });
  };

  const handleRejoin = () => {
    const session = savedSession;
    if (!session) return;
    pendingNameRef.current = session.name;
    setPlayerName(session.name);
    setOnlinePhase("connecting");
    connectWs((ws) => {
      ws.send(JSON.stringify({ action: "rejoin_room", code: session.code, playerId: session.playerId }));
    });
  };

  const handleOnlinePlaceShips = (ships: Ship[]) => {
    wsRef.current?.send(JSON.stringify({ action: "place_ships", ships }));
  };

  const handleOnlineFire = (key: string, el: Element) => {
    wsRef.current?.send(JSON.stringify({
      action: "fire",
      targetKey: key,
      period: el.period,
      skupina: el.group ?? 0,
      elName: el.nameCroatian,
      elSymbol: el.symbol,
      elAtomicNumber: el.atomicNumber,
    }));
  };

  const handleRematch = () => {
    wsRef.current?.send(JSON.stringify({ action: "rematch" }));
  };

  const resetOnline = () => {
    clearSession();
    setSavedSession(null);
    wsRef.current?.close();
    wsRef.current = null;
    setOnlinePhase("setup");
    setServerState(null);
    setMyPlayerId(null);
    setCreatedCode(null);
    setRoomCode("");
  };

  // Cleanup WS on unmount
  useEffect(() => {
    return () => { wsRef.current?.close(); };
  }, []);

  // ─── MENU ──────────────────────────────────────────────────────────────────

  if (screen === "menu") {
    return (
      <div className="container mx-auto py-16 px-4 max-w-3xl flex flex-col items-center text-center">
        <Anchor className="w-16 h-16 text-primary mb-4" />
        <h1 className="text-4xl font-bold mb-3 text-primary">Potapanje brodova</h1>
        <p className="text-lg text-muted-foreground mb-12">
          Klasična igra potapanja brodova — Periodni sustav elemenata kao polje bitke!
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
          <Card
            className="hover:border-primary transition-all cursor-pointer group hover:shadow-md"
            onClick={() => { resetLocal(); }}
            data-testid="btn-local-mode"
          >
            <CardHeader className="pb-4">
              <div className="rounded-full bg-primary/10 w-20 h-20 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                <MonitorSmartphone className="h-10 w-10 text-primary" />
              </div>
              <CardTitle className="text-2xl">Lokalno igranje</CardTitle>
              <p className="text-muted-foreground text-sm mt-2">Igrajte s prijateljem na istom uređaju — izmjenjujte poteze</p>
            </CardHeader>
          </Card>

          <Card
            className="hover:border-primary transition-all cursor-pointer group hover:shadow-md"
            onClick={() => { setScreen("online"); setOnlinePhase("setup"); }}
            data-testid="btn-online-mode"
          >
            <CardHeader className="pb-4">
              <div className="rounded-full bg-emerald-100 w-20 h-20 flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                <Globe className="h-10 w-10 text-emerald-600" />
              </div>
              <CardTitle className="text-2xl">Online igranje</CardTitle>
              <p className="text-muted-foreground text-sm mt-2">Igrajte s prijateljem na dva odvojena uređaja putem interneta</p>
            </CardHeader>
          </Card>
        </div>

        {/* Rules */}
        <Card className="mt-10 text-left w-full max-w-2xl">
          <CardHeader><CardTitle className="text-base">Brodovi</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2">
              {SHIPS_CONFIG.map(cfg => (
                <div key={cfg.type} className="flex items-center gap-2 text-sm">
                  <div className="flex gap-1">
                    {Array.from({ length: cfg.size }).map((_, i) => (
                      <div key={i} className="w-6 h-6 bg-blue-400 rounded-[3px]" />
                    ))}
                  </div>
                  <span>{cfg.name} ×{cfg.count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ─── LOCAL GAME ────────────────────────────────────────────────────────────

  if (screen === "local") {
    const ls = localState;

    if (ls.phase === "p1-place") {
      return (
        <div className="container mx-auto py-8 px-4">
          <Button variant="ghost" className="mb-4" onClick={() => setScreen("menu")} data-testid="btn-back-menu">← Natrag</Button>
          <ShipPlacement
            playerLabel="Igrač 1"
            onConfirm={(ships) => {
              setLocalState(prev => ({ ...prev, p1Ships: ships, phase: "pass-to-p2" }));
            }}
          />
        </div>
      );
    }

    if (ls.phase === "pass-to-p2") {
      return (
        <div className="container mx-auto py-24 px-4 flex flex-col items-center text-center">
          <RefreshCcw className="w-24 h-24 text-primary mb-8" />
          <h2 className="text-4xl font-bold mb-4">Proslijedi uređaj</h2>
          <p className="text-xl text-muted-foreground mb-2">Igrač 1 završio s postavljanjem.</p>
          <p className="text-muted-foreground mb-10">Neka Igrač 2 preuzme uređaj i postavi brodove.</p>
          <Button size="lg" data-testid="btn-pass-to-p2" onClick={() => setLocalState(prev => ({ ...prev, phase: "p2-place" }))}>
            Igrač 2 je spreman
          </Button>
        </div>
      );
    }

    if (ls.phase === "p2-place") {
      return (
        <div className="container mx-auto py-8 px-4">
          <ShipPlacement
            playerLabel="Igrač 2"
            onConfirm={(ships) => {
              setLocalState(prev => ({ ...prev, p2Ships: ships, phase: "pass-to-battle" }));
            }}
          />
        </div>
      );
    }

    if (ls.phase === "pass-to-battle") {
      return (
        <div className="container mx-auto py-24 px-4 flex flex-col items-center text-center">
          <RefreshCcw className="w-24 h-24 text-primary mb-8" />
          <h2 className="text-4xl font-bold mb-4">Proslijedi uređaj</h2>
          <p className="text-xl text-muted-foreground mb-2">Igrač 2 završio s postavljanjem.</p>
          <p className="text-muted-foreground mb-10">Dajte uređaj Igraču 1 da počne igru.</p>
          <Button size="lg" data-testid="btn-start-battle" onClick={() => setLocalState(prev => ({ ...prev, phase: "battle", attacker: 1 }))}>
            Počni bitku — Igrač 1 ide prvi
          </Button>
        </div>
      );
    }

    if (ls.phase === "pass-after-shot") {
      const nextPlayer = ls.attacker; // attacker already switched
      return (
        <div className="container mx-auto py-24 px-4 flex flex-col items-center text-center">
          <RefreshCcw className="w-24 h-24 text-primary mb-8" />
          <h2 className="text-4xl font-bold mb-4">Proslijedi uređaj</h2>
          {ls.lastShot && (
            <p className={cn(
              "text-xl font-semibold mb-3",
              ls.lastShot.result === "sunk" ? "text-purple-700" :
              ls.lastShot.result === "hit" ? "text-red-600" : "text-slate-500"
            )}>
              {ls.lastShot.result === "sunk" ? `Potopljeno! — ${ls.lastShot.elName}` :
               ls.lastShot.result === "hit" ? `Pogodak! — ${ls.lastShot.elName}` :
               `Promašaj — ${ls.lastShot.elName}`}
            </p>
          )}
          <p className="text-muted-foreground mb-10">Dajte uređaj Igraču {nextPlayer}.</p>
          <Button size="lg" data-testid="btn-pass-after-shot" onClick={() => setLocalState(prev => ({ ...prev, phase: "battle" }))}>
            Igrač {nextPlayer} je spreman
          </Button>
        </div>
      );
    }

    if (ls.phase === "battle") {
      const attacker = ls.attacker;
      const defenderShips = attacker === 1 ? ls.p2Ships : ls.p1Ships;
      const myShips = attacker === 1 ? ls.p1Ships : ls.p2Ships;
      const myReceived = attacker === 1 ? ls.p1ReceivedShots : ls.p2ReceivedShots;
      const oppReceived = attacker === 1 ? ls.p2ReceivedShots : ls.p1ReceivedShots;

      return (
        <div className="container mx-auto py-8 px-4">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold">Igrač {attacker} napada</h2>
            <Button variant="outline" size="sm" onClick={() => setScreen("menu")}>Napusti igru</Button>
          </div>
          <BattleView
            myShips={myShips}
            opponentShips={defenderShips}
            myReceivedShots={myReceived}
            opponentReceivedShots={oppReceived}
            isMyTurn
            onFire={(key, el) => {
              // Check if already shot
              if (oppReceived.find(s => s[0] === key)) {
                toast({ title: "Već gađano", description: "Na to mjesto ste već pucali.", variant: "destructive" });
                return;
              }
              setLocalState(prev => processLocalShot(prev, key, el));
            }}
            myName={`Igrač ${attacker}`}
            opponentName={`Igrač ${attacker === 1 ? 2 : 1}`}
            lastShot={ls.lastShot}
          />
        </div>
      );
    }

    if (ls.phase === "game-over") {
      return (
        <div className="container mx-auto py-16 px-4 flex flex-col items-center text-center">
          <Anchor className="w-20 h-20 text-primary mb-6" />
          <h2 className="text-4xl font-bold mb-3">Kraj igre!</h2>
          <p className="text-2xl text-primary font-semibold mb-8">
            Pobjednik: Igrač {ls.winner}
          </p>
          <div className="flex gap-4">
            <Button size="lg" onClick={resetLocal} data-testid="btn-rematch-local">Nova igra</Button>
            <Button size="lg" variant="outline" onClick={() => setScreen("menu")}>Izbornik</Button>
          </div>
        </div>
      );
    }
  }

  // ─── ONLINE GAME ───────────────────────────────────────────────────────────

  if (screen === "online") {

    if (onlinePhase === "setup") {
      return (
        <div className="container mx-auto py-8 px-4 max-w-lg flex flex-col items-center">
          <Button variant="ghost" className="self-start mb-4" onClick={() => setScreen("menu")}>← Natrag</Button>
          <Globe className="w-16 h-16 text-emerald-500 mb-4" />
          <h2 className="text-3xl font-bold mb-8 text-center">Online igranje</h2>

          <div className="w-full space-y-4 mb-8">
            <div>
              <label className="text-sm font-medium text-muted-foreground mb-1 block">Vaše ime</label>
              <Input
                data-testid="input-player-name"
                placeholder="Unesite ime..."
                value={playerName}
                onChange={e => setPlayerName(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleCreateRoom()}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 w-full">
            <Button size="lg" data-testid="btn-create-room" onClick={handleCreateRoom} className="w-full">
              Stvori novu sobu
            </Button>

            <div className="relative flex items-center gap-3">
              <div className="flex-1 h-px bg-border" />
              <span className="text-xs text-muted-foreground uppercase">ili se pridruži</span>
              <div className="flex-1 h-px bg-border" />
            </div>

            <div className="flex gap-2">
              <Input
                data-testid="input-room-code"
                placeholder="Kod sobe (npr. ABC123)"
                value={roomCode}
                onChange={e => setRoomCode(e.target.value.toUpperCase())}
                onKeyDown={e => e.key === "Enter" && handleJoinRoom()}
                className="flex-1 uppercase font-mono tracking-widest"
                maxLength={6}
              />
              <Button data-testid="btn-join-room" onClick={handleJoinRoom} disabled={roomCode.length < 6}>
                Pridruži se
              </Button>
            </div>

            {savedSession && (
              <>
                <div className="relative flex items-center gap-3">
                  <div className="flex-1 h-px bg-border" />
                  <span className="text-xs text-muted-foreground uppercase">ili nastavi</span>
                  <div className="flex-1 h-px bg-border" />
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col gap-2">
                  <p className="text-sm text-amber-800 font-medium">Imate nedovršenu igru</p>
                  <p className="text-xs text-amber-700">Soba: <span className="font-mono font-bold tracking-widest">{savedSession.code}</span> · Igrač {savedSession.playerId} · {savedSession.name}</p>
                  <div className="flex gap-2 mt-1">
                    <Button size="sm" data-testid="btn-rejoin-room" onClick={handleRejoin} className="flex-1 bg-amber-600 hover:bg-amber-700 text-white">
                      Nastavi igru
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => { clearSession(); setSavedSession(null); }} className="text-amber-700 border-amber-300">
                      Obriši
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      );
    }

    if (onlinePhase === "connecting") {
      return (
        <div className="container mx-auto py-24 px-4 flex flex-col items-center text-center">
          <RefreshCcw className="w-16 h-16 text-primary mb-6 animate-spin" />
          <h2 className="text-2xl font-bold mb-2">Spajanje...</h2>
          <p className="text-muted-foreground">Povezivanje s drugim uređajem.</p>
        </div>
      );
    }

    if (onlinePhase === "waiting") {
      return (
        <div className="container mx-auto py-16 px-4 flex flex-col items-center text-center max-w-md">
          <Button variant="ghost" className="self-start mb-4" onClick={resetOnline}>← Natrag</Button>
          <Wifi className="w-16 h-16 text-emerald-500 mb-4 animate-pulse" />
          <h2 className="text-2xl font-bold mb-3">Čekamo protivnika...</h2>
          <p className="text-muted-foreground mb-6">Podijelite ovaj kod s prijateljem:</p>

          <div className="bg-muted rounded-xl px-8 py-4 mb-4">
            <p className="text-4xl font-bold font-mono tracking-[0.3em] text-primary">{createdCode}</p>
          </div>

          <Button
            variant="outline"
            data-testid="btn-copy-code"
            onClick={() => {
              navigator.clipboard.writeText(createdCode ?? "");
              setCodeCopied(true);
              setTimeout(() => setCodeCopied(false), 2000);
            }}
            className="mb-8"
          >
            {codeCopied ? <><Check className="w-4 h-4 mr-2 text-emerald-500" />Kopirano!</> : <><Copy className="w-4 h-4 mr-2" />Kopiraj kod</>}
          </Button>

          <p className="text-xs text-muted-foreground">Protivnik treba otvoriti stranicu i unijeti ovaj kod.</p>
        </div>
      );
    }

    if (onlinePhase === "placing") {
      const myId = myPlayerId;
      const alreadyPlaced = serverState?.myReady;

      if (alreadyPlaced) {
        return (
          <div className="container mx-auto py-24 px-4 flex flex-col items-center text-center">
            <RefreshCcw className="w-16 h-16 text-primary mb-6 animate-spin" />
            <h2 className="text-2xl font-bold mb-2">Brodovi postavljeni!</h2>
            <p className="text-muted-foreground">
              {serverState?.opponentReady ? "Oba igrača su spremna — igra počinje!" : "Čekamo protivnika da postavi brodove..."}
            </p>
            {serverState?.opponentConnected === false && (
              <p className="text-amber-600 mt-4 flex items-center gap-2"><WifiOff className="w-4 h-4" /> Protivnik je prekinuo vezu.</p>
            )}
          </div>
        );
      }

      return (
        <div className="container mx-auto py-8 px-4">
          <ShipPlacement
            playerLabel={`Igrač ${myId}`}
            onConfirm={handleOnlinePlaceShips}
          />
        </div>
      );
    }

    if (onlinePhase === "battle" && serverState) {
      const isMyTurn = serverState.attacker === serverState.playerId;
      return (
        <div className="container mx-auto py-8 px-4">
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {wsConnected ? <Wifi className="w-4 h-4 text-emerald-500" /> : <WifiOff className="w-4 h-4 text-red-500" />}
              Soba: <span className="font-mono font-bold">{createdCode ?? "—"}</span>
            </div>
            <Button variant="outline" size="sm" onClick={resetOnline}>Napusti igru</Button>
          </div>

          <BattleView
            myShips={serverState.myShips}
            opponentShips={serverState.opponentShips}
            myReceivedShots={serverState.myReceivedShots}
            opponentReceivedShots={serverState.opponentReceivedShots}
            isMyTurn={isMyTurn}
            onFire={handleOnlineFire}
            myName={serverState.myName}
            opponentName={serverState.opponentName}
            lastShot={serverState.lastShot}
          />
        </div>
      );
    }

    if (onlinePhase === "game-over" && serverState) {
      const iWon = serverState.winner === serverState.playerId;
      const iWantRematch = serverState.rematch.includes(serverState.playerId);
      const theyWantRematch = serverState.rematch.includes(serverState.playerId === 1 ? 2 : 1);

      return (
        <div className="container mx-auto py-16 px-4 flex flex-col items-center text-center">
          <Anchor className="w-20 h-20 text-primary mb-6" />
          <h2 className="text-4xl font-bold mb-3">Kraj igre!</h2>
          <p className={cn("text-2xl font-semibold mb-2", iWon ? "text-emerald-600" : "text-slate-500")}>
            {iWon ? "Pobijedili ste!" : `Pobijedio je ${serverState.opponentName}`}
          </p>

          {theyWantRematch && !iWantRematch && (
            <Badge className="mb-4 bg-amber-100 text-amber-800">Protivnik želi novu igru</Badge>
          )}

          <div className="flex gap-4 mt-6">
            <Button size="lg" data-testid="btn-rematch-online" onClick={handleRematch} disabled={iWantRematch}>
              {iWantRematch ? "Čekamo protivnika..." : "Nova igra"}
            </Button>
            <Button size="lg" variant="outline" onClick={resetOnline}>Izbornik</Button>
          </div>
        </div>
      );
    }
  }

  // Fallback
  return (
    <div className="container mx-auto py-24 px-4 flex flex-col items-center text-center">
      <RefreshCcw className="w-16 h-16 text-primary mb-6 animate-spin" />
      <p className="text-muted-foreground">Učitavanje...</p>
    </div>
  );
}
