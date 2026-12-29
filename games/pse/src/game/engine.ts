// Pravila online igre. Izvršavaju se u pregledniku igrača koji je stvorio sobu.
import { getAdjacentKeys } from "./board";

type Result = "hit" | "miss" | "sunk";
interface Ship { type: string; cells: { key: string; period: number; group: number }[]; sunk: boolean; all?: string[] }
interface Player { name: string; ships: Ship[]; ready: boolean; rematch: boolean }
export interface Room {
  code: string;
  players: (Player | null)[];
  phase: "waiting" | "p1-place" | "p2-place" | "battle" | "game-over";
  attacker: 1 | 2;
  lastShot: any;
  winner: 1 | 2 | null;
  received: [string, Result][][];
}

const newPlayer = (name: unknown, fallback: string): Player =>
  ({ name: String(name || fallback).slice(0, 30), ships: [], ready: false, rematch: false });

export const newRoom = (code: string, name: string): Room =>
  ({ code, players: [newPlayer(name, "Igrač 1"), null], phase: "waiting", attacker: 1, lastShot: null, winner: null, received: [[], []] });

function validShips(ships: Ship[]): boolean {
  const expected: Record<string, number> = { battleship: 1, cruiser: 2, destroyer: 3, submarine: 4 };
  if (Object.entries(expected).some(([t, n]) => ships.filter(s => s.type === t).length !== n)) return false;
  const blocked = new Set<string>();
  for (const ship of ships) {
    if (ship.cells.some(c => blocked.has(c.key))) return false;
    for (const c of ship.cells) [c.key, ...getAdjacentKeys(c.key)].forEach(k => blocked.add(k));
  }
  return true;
}

/** Vraća poruku o grešci ili null. */
export function apply(room: Room, i: 0 | 1, msg: any): string | null {
  const me = room.players[i];
  if (msg.action === "join_room") {
    if (!me) { room.players[1] = newPlayer(msg.name, "Igrač 2"); room.phase = "p1-place"; }
    return null;
  }
  if (!me) return "Igrač nije pronađen u sobi.";
  if (msg.action === "place_ships") {
    const turn = i === 0 ? "p1-place" : "p2-place";
    if (room.phase !== turn) return null;
    if (!validShips(msg.ships)) return "Nevaljano postavljanje brodova.";
    me.ships = msg.ships.map((s: Ship) => ({ ...s, sunk: false, all: s.cells.map(c => c.key) }));
    me.ready = true;
    room.phase = i === 0 ? "p2-place" : "battle";
    room.attacker = 1;
  } else if (msg.action === "fire") {
    const d = 1 - i;
    const key = String(msg.targetKey);
    if (room.phase !== "battle" || room.attacker !== i + 1 || room.received[d].some(s => s[0] === key)) return null;
    let result: Result = "miss";
    for (const ship of room.players[d]!.ships) {
      const at = ship.cells.findIndex(c => c.key === key);
      if (at === -1) continue;
      ship.cells.splice(at, 1);
      ship.sunk = ship.cells.length === 0;
      result = ship.sunk ? "sunk" : "hit";
      room.received[d].push([key, result]);
      if (ship.sunk) room.received[d] = room.received[d].map(([k, r]) => [k, ship.all!.includes(k) ? "sunk" : r]);
      break;
    }
    if (result === "miss") room.received[d].push([key, result]);
    room.lastShot = { key, period: msg.period, group: msg.skupina, elName: msg.elName, elSymbol: msg.elSymbol, elAtomicNumber: msg.elAtomicNumber, result, by: i + 1 };
    if (room.players[d]!.ships.every(s => s.sunk)) { room.winner = (i + 1) as 1 | 2; room.phase = "game-over"; }
    else room.attacker = (d + 1) as 1 | 2;
  } else if (msg.action === "rematch") {
    me.rematch = true;
    if (room.players.every(p => p?.rematch)) {
      Object.assign(room, { phase: "p1-place", attacker: 1, lastShot: null, winner: null, received: [[], []] });
      room.players.forEach(p => Object.assign(p!, { ships: [], ready: false, rematch: false }));
    }
  }
  return null;
}

export function stateFor(room: Room, i: 0 | 1, opponentConnected: boolean) {
  const me = room.players[i]!;
  const other = room.players[1 - i];
  return {
    type: "state", code: room.code, phase: room.phase, playerId: i + 1, attacker: room.attacker,
    lastShot: room.lastShot, winner: room.winner,
    myName: me.name, opponentName: other?.name ?? "", opponentConnected,
    myShips: me.ships, opponentShips: other?.ships.filter(s => s.sunk) ?? [],
    myReceivedShots: room.received[i], opponentReceivedShots: room.received[1 - i],
    myFired: [], opponentFired: [],
    myReady: me.ready, opponentReady: other?.ready ?? false,
    rematch: room.players.flatMap((p, n) => (p?.rematch ? [n + 1] : [])),
  };
}
