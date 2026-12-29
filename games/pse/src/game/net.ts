// Veza između dva uređaja bez vlastitog poslužitelja (PeerJS / WebRTC).
// Ponaša se kao WebSocket, pa sučelje igre ne mora znati razliku.
import Peer, { type DataConnection, type PeerOptions } from "peerjs";
import { apply, newRoom, stateFor, type Room } from "./engine";

export interface GameSocket {
  readyState: number;
  onopen: (() => void) | null;
  onclose: (() => void) | null;
  onerror: (() => void) | null;
  onmessage: ((e: { data: string }) => void) | null;
  send(data: string): void;
  close(): void;
}

const PREFIX = "vinka-pse-brodovi-";
const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const STORE = "pse_batt_room";
// Za testiranje se može zadati vlastiti posrednik (VITE_PEER_HOST).
const env = import.meta.env;
const OPTIONS: PeerOptions = env.VITE_PEER_HOST
  ? { host: env.VITE_PEER_HOST, port: Number(env.VITE_PEER_PORT), path: "/", secure: false }
  : {};

export function createSocket(): GameSocket {
  let peer: Peer | null = null;
  let conn: DataConnection | null = null; // veza s drugim igračem
  let room: Room | null = null;           // postoji samo kod domaćina
  let closed = false;

  const emit = (msg: unknown) => sock.onmessage?.({ data: JSON.stringify(msg) });
  const error = (message: string) => emit({ type: "error", message });

  const broadcast = () => {
    if (!room) return;
    try { sessionStorage.setItem(STORE, JSON.stringify(room)); } catch {}
    emit(stateFor(room, 0, !!conn?.open));
    if (conn?.open && room.players[1]) conn.send(stateFor(room, 1, true));
  };

  function host(code: string, onReady: () => void, tries = 5) {
    peer = new Peer(PREFIX + code, OPTIONS);
    peer.on("open", onReady);
    peer.on("error", (e: any) => {
      // Nakon osvježavanja stari ID se oslobodi tek za koju sekundu.
      if (e.type === "unavailable-id" && tries > 0) {
        peer?.destroy();
        setTimeout(() => !closed && host(code, onReady, tries - 1), 2000);
      } else sock.onerror?.();
    });
    peer.on("connection", c => {
      c.on("data", (msg: any) => {
        if (!room) return;
        if (msg.action === "join_room" || msg.action === "rejoin_room") {
          const rejoin = msg.action === "rejoin_room";
          if (!rejoin && room.players[1]) { c.send({ type: "error", message: "Soba je puna." }); return; }
          conn = c;
          if (!rejoin) { apply(room, 1, msg); c.send({ type: "room_joined", code, playerId: 2 }); }
          broadcast();
          return;
        }
        if (c !== conn) return;
        const err = apply(room, 1, msg);
        if (err) c.send({ type: "error", message: err });
        broadcast();
      });
      c.on("close", () => { if (c === conn) broadcast(); });
    });
  }

  function guest(code: string, first: object) {
    peer = new Peer(OPTIONS);
    peer.on("error", (e: any) => (e.type === "peer-unavailable" ? error("Soba ne postoji ili je istekla.") : sock.onerror?.()));
    peer.on("open", () => {
      conn = peer!.connect(PREFIX + code, { reliable: true });
      conn.on("open", () => conn!.send(first));
      conn.on("data", emit);
      conn.on("close", () => { sock.onclose?.(); if (!closed) error("Veza s domaćinom sobe je prekinuta."); });
    });
  }

  const sock: GameSocket = {
    readyState: 0,
    onopen: null, onclose: null, onerror: null, onmessage: null,
    send(data) {
      const msg = JSON.parse(data);
      if (msg.action === "create_room") {
        const code = Array.from({ length: 6 }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join("");
        room = newRoom(code, msg.name);
        host(code, () => { emit({ type: "room_created", code, playerId: 1 }); broadcast(); });
      } else if (msg.action === "join_room") {
        guest(msg.code, msg);
      } else if (msg.action === "rejoin_room") {
        if (msg.playerId === 2) return guest(msg.code, msg);
        try { room = JSON.parse(sessionStorage.getItem(STORE) ?? "null"); } catch { room = null; }
        if (room?.code !== msg.code) return error("Soba ne postoji ili je istekla.");
        host(msg.code, broadcast);
      } else if (room) {
        const err = apply(room, 0, msg);
        if (err) error(err);
        broadcast();
      } else conn?.send(msg);
    },
    close() { closed = true; this.readyState = 3; peer?.destroy(); },
  };

  queueMicrotask(() => { sock.readyState = 1; sock.onopen?.(); });
  return sock;
}
