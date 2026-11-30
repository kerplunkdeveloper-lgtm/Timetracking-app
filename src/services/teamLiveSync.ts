// Zero-backend real-time team location & step sync over MQTT-over-WebSocket.
// Uses public WSS brokers with a secret-code-derived topic and payload key.

export interface TeamMember {
  id: string;
  name: string;
  lat: number;
  lng: number;
  steps: number;
  distanceKm: number;
  walking: boolean;
  updatedAt: number;
}

const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

function fnv1a(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function normalizeCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

export function generateSecretCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part = '';
  for (let i = 0; i < 6; i++) {
    part += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${part.slice(0, 3)}-${part.slice(3)}`;
}

function topicForCode(code: string): string {
  const clean = normalizeCode(code);
  return `timera/walk/v1/${fnv1a(clean)}_${fnv1a(clean.split('').reverse().join(''))}`;
}

function encodeUtf8(str: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c < 0x80) {
      out.push(c);
    } else if (c < 0x800) {
      out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
      const c2 = str.charCodeAt(++i);
      const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
      out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
  }
  return new Uint8Array(out);
}

function decodeUtf8(bytes: Uint8Array): string {
  let out = '';
  let i = 0;
  while (i < bytes.length) {
    const b1 = bytes[i++];
    if (b1 < 0x80) {
      out += String.fromCharCode(b1);
    } else if (b1 < 0xe0 && i < bytes.length) {
      out += String.fromCharCode(((b1 & 0x1f) << 6) | (bytes[i++] & 0x3f));
    } else if (b1 < 0xf0 && i + 1 < bytes.length) {
      out += String.fromCharCode(((b1 & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f));
    } else if (i + 2 < bytes.length) {
      const cp = ((b1 & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f);
      const adj = cp - 0x10000;
      out += String.fromCharCode(0xd800 + (adj >> 10), 0xdc00 + (adj & 0x3ff));
    }
  }
  return out;
}

function xorCipher(bytes: Uint8Array, key: string): Uint8Array {
  const k = encodeUtf8(key || 'timera');
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    out[i] = bytes[i] ^ k[i % k.length];
  }
  return out;
}

function toHex(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0');
  return s;
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(Math.floor(hex.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

function encodeLength(len: number): number[] {
  const out: number[] = [];
  let x = len;
  do {
    let digit = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) digit |= 0x80;
    out.push(digit);
  } while (x > 0);
  return out;
}

function mqttString(s: string): number[] {
  const b = encodeUtf8(s);
  return [(b.length >> 8) & 0xff, b.length & 0xff, ...b];
}

function buildConnectPacket(clientId: string): Uint8Array {
  const varHeader = [0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, 0x04, 0x02, 0x00, 0x1e]; // MQTT 3.1.1, cleanSession, keepAlive=30s
  const payload = mqttString(clientId);
  const rem = encodeLength(varHeader.length + payload.length);
  return new Uint8Array([0x10, ...rem, ...varHeader, ...payload]);
}

function buildSubscribePacket(packetId: number, topic: string): Uint8Array {
  const varHeader = [(packetId >> 8) & 0xff, packetId & 0xff];
  const payload = [...mqttString(topic), 0x00]; // QoS 0
  const rem = encodeLength(varHeader.length + payload.length);
  return new Uint8Array([0x82, ...rem, ...varHeader, ...payload]);
}

function buildPublishPacket(topic: string, data: Uint8Array): Uint8Array {
  const varHeader = mqttString(topic);
  const rem = encodeLength(varHeader.length + data.length);
  return new Uint8Array([0x30, ...rem, ...varHeader, ...data]);
}

function parsePublishPayloads(buf: Uint8Array): { topic: string; payload: Uint8Array }[] {
  const results: { topic: string; payload: Uint8Array }[] = [];
  let offset = 0;
  while (offset + 2 <= buf.length) {
    const header = buf[offset++];
    const type = header >> 4;
    let mult = 1;
    let remLen = 0;
    let byte = 0;
    let malformed = false;
    do {
      if (offset >= buf.length) {
        malformed = true;
        break;
      }
      byte = buf[offset++];
      remLen += (byte & 127) * mult;
      mult *= 128;
    } while ((byte & 128) !== 0);
    if (malformed || offset + remLen > buf.length) break;

    if (type === 3 && remLen >= 2) {
      const tLen = (buf[offset] << 8) | buf[offset + 1];
      const tStart = offset + 2;
      const tEnd = tStart + tLen;
      if (tEnd <= offset + remLen) {
        const topic = decodeUtf8(buf.slice(tStart, tEnd));
        const qos = (header >> 1) & 0x03;
        const pStart = qos > 0 ? tEnd + 2 : tEnd;
        const payload = buf.slice(pStart, offset + remLen);
        results.push({ topic, payload });
      }
    }
    offset += remLen;
  }
  return results;
}

export type SyncStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export class TeamLiveClient {
  private ws: WebSocket | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private brokerIdx = 0;
  private stopped = false;
  private code: string;
  private topic: string;
  private clientId: string;
  private onStatus: (s: SyncStatus) => void;
  private onMember: (m: TeamMember) => void;

  constructor(code: string, clientId: string, onStatus: (s: SyncStatus) => void, onMember: (m: TeamMember) => void) {
    this.code = normalizeCode(code);
    this.topic = topicForCode(this.code);
    this.clientId = clientId;
    this.onStatus = onStatus;
    this.onMember = onMember;
  }

  connect() {
    this.stopped = false;
    this.openSocket();
  }

  private openSocket() {
    if (this.stopped) return;
    this.onStatus('connecting');
    const url = BROKERS[this.brokerIdx % BROKERS.length];
    try {
      const ws = new WebSocket(url, 'mqtt');
      ws.binaryType = 'arraybuffer';
      this.ws = ws;

      ws.onopen = () => {
        if (this.stopped) return ws.close();
        ws.send(buildConnectPacket(this.clientId).buffer as ArrayBuffer);
      };

      ws.onmessage = (ev) => {
        if (this.stopped || !(ev.data instanceof ArrayBuffer)) return;
        const bytes = new Uint8Array(ev.data);
        const packetType = bytes[0] >> 4;
        if (packetType === 2) {
          // CONNACK
          ws.send(buildSubscribePacket(1, this.topic).buffer as ArrayBuffer);
          this.onStatus('connected');
          this.startPing();
        } else if (packetType === 3) {
          for (const msg of parsePublishPayloads(bytes)) {
            try {
              const hex = decodeUtf8(msg.payload);
              const jsonStr = decodeUtf8(xorCipher(fromHex(hex), this.code));
              const parsed = JSON.parse(jsonStr) as TeamMember;
              if (parsed && typeof parsed.lat === 'number' && typeof parsed.lng === 'number' && parsed.id) {
                this.onMember(parsed);
              }
            } catch {
              // Ignore malformed or unrelated messages
            }
          }
        }
      };

      ws.onerror = () => {
        if (!this.stopped) this.onStatus('error');
      };

      ws.onclose = () => {
        this.stopPing();
        if (!this.stopped) {
          this.onStatus('connecting');
          this.brokerIdx++;
          this.reconnectTimer = setTimeout(() => this.openSocket(), 2500);
        }
      };
    } catch {
      this.onStatus('error');
    }
  }

  private startPing() {
    this.stopPing();
    this.pingTimer = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(new Uint8Array([0xc0, 0x00]).buffer); // PINGREQ
      }
    }, 20000);
  }

  private stopPing() {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = null;
  }

  publish(member: TeamMember) {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    const raw = encodeUtf8(JSON.stringify(member));
    const obfuscated = encodeUtf8(toHex(xorCipher(raw, this.code)));
    this.ws.send(buildPublishPacket(this.topic, obfuscated).buffer as ArrayBuffer);
  }

  disconnect() {
    this.stopped = true;
    this.stopPing();
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    try {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(new Uint8Array([0xe0, 0x00]).buffer); // DISCONNECT
      }
      this.ws?.close();
    } catch {}
    this.ws = null;
    this.onStatus('disconnected');
  }
}
