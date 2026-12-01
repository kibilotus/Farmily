/** 아주 가벼운 SSE 허브 — 가족 구성원 화면 간 실시간 동기화 */
const clients = new Set();

export function addClient(res, member) {
  const client = { res, member, id: Math.random().toString(36).slice(2) };
  clients.add(client);
  res.write(`event: hello\ndata: ${JSON.stringify({ ok: true, at: Date.now() })}\n\n`);
  return () => clients.delete(client);
}

/** 변경 사항을 모든 접속자에게 알린다 */
export function broadcast(resource, payload = {}) {
  const data = JSON.stringify({ resource, at: Date.now(), ...payload });
  for (const client of clients) {
    try {
      client.res.write(`event: changed\ndata: ${data}\n\n`);
    } catch {
      clients.delete(client);
    }
  }
}

export function heartbeat() {
  for (const client of clients) {
    try {
      client.res.write(': ping\n\n');
    } catch {
      clients.delete(client);
    }
  }
}

export const clientCount = () => clients.size;
