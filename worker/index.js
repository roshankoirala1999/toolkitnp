/**
 * Toolkit Pro — the only server code of the site. Static files are served before this runs.
 * /api/transfer/<room> lets the browsers of File Transfer find each other. Messages are
 * encrypted by the browsers with a key that stays in the link, and nothing is stored.
 */
import { DurableObject } from 'cloudflare:workers';

const ROOM = /^\/api\/transfer\/([\w-]{22})$/;
const MAX_RECEIVERS = 20;
const SENDER = 0;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const room = url.pathname.match(ROOM)?.[1];
    if (!room) return new Response('Not found', { status: 404 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket only', { status: 426 });
    // Other sites may not use this as their relay
    let origin = null;
    try { origin = new URL(request.headers.get('Origin')).host; } catch (_) {}
    if (origin !== url.host) return new Response('Forbidden', { status: 403 });
    return env.TRANSFER.get(env.TRANSFER.idFromName(room)).fetch(request);
  }
};

/** One shared link: a sender (id 0) and its receivers. Sleeps while nobody talks. */
export class TransferRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  fetch(request) {
    const id = Number(new URL(request.url).searchParams.get('id'));
    if (!Number.isInteger(id) || id < 0 || id > 0xffffffff) return new Response('Bad id', { status: 400 });
    const others = this.ctx.getWebSockets().filter(ws => idOf(ws) !== id);
    if (id !== SENDER && others.filter(ws => idOf(ws) !== SENDER).length >= MAX_RECEIVERS) return new Response('Full', { status: 429 });
    // A device that lost its connection comes back with the same id
    for (const old of this.ctx.getWebSockets(String(id))) { old.serializeAttachment({ replaced: true }); old.close(4000, 'replaced'); }

    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, [String(id)]);
    server.serializeAttachment({ id });
    const peers = others.filter(ws => id === SENDER || idOf(ws) === SENDER);
    server.send(JSON.stringify({ t: 'hi', peers: peers.map(idOf).filter(p => p !== undefined) }));
    for (const ws of peers) send(ws, JSON.stringify({ t: 'join', id }));
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Text: {to, d}. Binary: 4 bytes naming the other side, then the data. Receivers only reach the sender. */
  webSocketMessage(ws, message) {
    const from = idOf(ws);
    if (from === undefined) return;
    if (typeof message === 'string') {
      let m;
      try { m = JSON.parse(message); } catch (_) { return; }
      this.to(from === SENDER ? m.to : SENDER, JSON.stringify({ t: 'msg', from, d: m.d }));
    } else if (message.byteLength > 4) {
      const head = new DataView(message);
      const to = from === SENDER ? head.getUint32(0) : SENDER;
      head.setUint32(0, from);
      this.to(to, message);
    }
  }

  webSocketClose(ws, code) {
    this.left(ws);
    try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch (_) {} // finish the closing handshake
  }
  webSocketError(ws) { this.left(ws); }

  left(ws) {
    const id = idOf(ws);
    if (id === undefined) return; // replaced by a newer connection
    ws.serializeAttachment({ replaced: true });
    for (const other of this.ctx.getWebSockets()) {
      const peer = idOf(other);
      if (peer !== undefined && peer !== id && (id === SENDER || peer === SENDER)) send(other, JSON.stringify({ t: 'leave', id }));
    }
  }

  to(id, data) { for (const ws of this.ctx.getWebSockets(String(id))) if (idOf(ws) === id) send(ws, data); }
}

const idOf = ws => ws.deserializeAttachment()?.id;
const send = (ws, data) => { try { ws.send(data); } catch (_) {} };
