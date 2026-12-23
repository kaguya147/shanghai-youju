'use strict'

const { randomBytes } = require('node:crypto')
const http = require('node:http')
const { mkdirSync, readFileSync, createReadStream, existsSync, statSync } = require('node:fs')
const path = require('node:path')
const { gzipSync } = require('node:zlib')
const { DatabaseSync } = require('node:sqlite')
const { defaults, request, migrateBoard } = require('./engine.js')

const ROOT = __dirname
const ROOM_TTL = 7 * 24 * 60 * 60 * 1000
const PRESENCE_TTL = 15_000
const MAX_BODY = 4096
const ACTION = /^(?:kick:[1-5]|(?:marry|court):[0-5]|(?:fund|cashout):(?:[0-9]|1[01])|new|join|resume|poll|start|roll|buy|pass|bid|bail|accept|reject|out|(?:fxbuy|fxsell):[0-2]|(?:invest|build|sell|bank|loan|redeem):(?:[0-9]|[1-3][0-9]|4[0-7])|offer:(?:[0-9]|[1-3][0-9]|4[0-7]):[0-9]{1,9})$/
const GAME_ERRORS = new Map([
  ['身份无效', 'identity'],
  ['规则错误', 'rules'],
  ['设置超出限制', 'rules'],
  ['请输入六位房间码', 'code'],
  ['找不到房间', 'missing'],
  ['房间已满或已开始', 'closed'],
  ['只有房主可以开始对局', 'hostOnly'],
  ['操作无效，请检查规则和余额', 'invalidAction'],
])

class ApiError extends Error {
  constructor(status, code) {
    super(code)
    this.status = status
  }
}

function json(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(JSON.stringify(data))
}

async function parseBody(req) {
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    throw new ApiError(415, 'invalid')
  }
  if (Number(req.headers['content-length']) > MAX_BODY) throw new ApiError(413, 'invalid')
  const chunks = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > MAX_BODY) throw new ApiError(413, 'invalid')
    chunks.push(chunk)
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!data || Array.isArray(data) || typeof data !== 'object') throw new Error()
    return data
  } catch {
    throw new ApiError(400, 'invalid')
  }
}

function validate(data) {
  const { a, code, key, name, id, v, r } = data
  if (typeof a !== 'string' || a.length > 40 || !ACTION.test(a)) throw new ApiError(400, 'invalid')
  if (typeof key !== 'string' || !/^[a-f0-9]{32}$/.test(key) ||
      !Number.isInteger(id) || id < 0 || id > 5 || typeof name !== 'string') {
    throw new ApiError(400, 'identity')
  }
  if (a !== 'new' && (typeof code !== 'string' || !/^\d{6}$/.test(code))) {
    throw new ApiError(400, 'code')
  }
  if (!['new', 'join', 'resume'].includes(a) && (!Number.isSafeInteger(v) || v < 1)) {
    throw new ApiError(400, 'invalid')
  }
  const rules = a === 'new' && r && typeof r === 'object' && !Array.isArray(r)
    ? Object.fromEntries(Object.keys(defaults).map(k => [k, Object.hasOwn(r, k) ? r[k] : undefined]))
    : undefined
  return { a, code, key, name, id, v, invite: data.invite, r: rules }
}

function createServer({ dbPath = process.env.GAME_DB || path.join(ROOT, 'data', 'rooms.sqlite'),
  trustProxy = process.env.TRUST_PROXY === '1' } = {}) {
  if (dbPath !== ':memory:') mkdirSync(path.dirname(dbPath), { recursive: true })
  const db = new DatabaseSync(dbPath, { timeout: 3000 })
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS rooms (
      code TEXT PRIMARY KEY, host_key TEXT NOT NULL UNIQUE, body TEXT NOT NULL, updated INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS rooms_updated ON rooms(updated);
  `)
  const byCode = db.prepare('SELECT body FROM rooms WHERE code = ? AND updated >= ?')
  const byHost = db.prepare('SELECT body FROM rooms WHERE host_key = ? AND updated >= ?')
  const deleteExpired = db.prepare('DELETE FROM rooms WHERE updated < ?')
  const upsert = db.prepare(`
    INSERT INTO rooms (code, host_key, body, updated) VALUES (?, ?, ?, ?)
    ON CONFLICT (code) DO UPDATE SET body = excluded.body, updated = excluded.updated
  `)
  const presence = new Map()
  const traffic = new Map()
  const html = readFileSync(path.join(ROOT, 'index.html'))
  const htmlGzip = gzipSync(html)
  const assets = new Map(['/roles.png', '/views.png'].map(url => [url, readFileSync(path.join(ROOT, url.slice(1)))]))

  function play(message, now) {
    const aliveSince = now - ROOM_TTL
    const get = code => {
      const row = byCode.get(code, aliveSince)
      if (!row) return
      const room = JSON.parse(row.body)
      migrateBoard(room.g)
      return room
    }
    const save = (code, room) => {
      room.invite ??= randomBytes(16).toString('hex')
      upsert.run(code, room.keys[0], JSON.stringify(room), now)
    }
    if (message.a === 'join') {
      const room = get(message.code)
      if (!room || (!room.keys.includes(message.key) &&
          (!room.invite || message.invite !== room.invite))) {
        throw new ApiError(403, 'invite')
      }
    }
    let result
    if (message.a === 'new') {
      deleteExpired.run(aliveSince)
      const previous = byHost.get(message.key, aliveSince)
      if (previous) {
        result = { seat: 0, g: migrateBoard(JSON.parse(previous.body).g) }
      }
    }
    if (message.a.startsWith('kick:')) {
      const room = get(message.code)
      if (!room) throw new ApiError(404, 'missing')
      if (room.keys[0] !== message.key) throw new ApiError(403, 'hostOnly')
      const { g, keys } = room
      const target = Number(message.a.slice(5))
      if (message.v !== g.v || !keys[target] || g.p[target]?.bot || g.phase === 'end') {
        throw new ApiError(409, 'stale')
      }
      const seen = presence.get(g.code)
      if (g.phase === 'wait') {
        keys.splice(target, 1)
        g.p.splice(target, 1)
        room.invite = randomBytes(16).toString('hex')
      } else {
        keys[target] = null
        g.p[target].bot = true
        g.r.cpu++
      }
      g.v++
      save(g.code, room)
      if (g.phase === 'wait') seen?.splice(target, 1)
      else if (seen) seen[target] = 0
      result = { g, seat: 0 }
    }
    if (!result) {
      try {
        result = request(message, get, save)
      } catch (err) {
        const code = GAME_ERRORS.get(err.message)
        if (!code) throw err
        throw new ApiError(code === 'missing' ? 404 : 400, code)
      }
    }
    const { g, seat } = result
    let invite
    if (seat === 0 && g.phase === 'wait') {
      const room = get(g.code)
      if (!room.invite) save(g.code, room)
      invite = room.invite
    }
    const seen = presence.get(g.code) ?? []
    seen[seat] = now
    presence.set(g.code, seen)
    return {
      seat, invite,
      g: message.a === 'poll' && message.v === g.v ? null : g,
      online: g.p.flatMap((player, i) => player.bot ? [] : [now - (seen[i] ?? 0) < PRESENCE_TTL]),
      now,
    }
  }

  function limit(req, now) {
    const peer = trustProxy ? req.headers['x-game-client'] : req.socket.remoteAddress
    const client = peer || req.socket.remoteAddress
    let bucket = traffic.get(client)
    if (!bucket || now >= bucket.until) {
      bucket = { until: now + 10_000, requests: 0, creates: 0 }
      traffic.set(client, bucket)
    }
    if (++bucket.requests > 240) throw new ApiError(429, 'busy')
    return bucket
  }

  function serve(req, res, type, data, cache, extra) {
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length, 'Cache-Control': cache, ...extra })
    res.end(req.method === 'HEAD' ? undefined : data)
  }

  const server = http.createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Frame-Options', 'DENY')
    try {
      const url = new URL(req.url, 'http://localhost')
      if (url.pathname === '/api/room') {
        if (req.method !== 'POST') {
          res.setHeader('Allow', 'POST')
          throw new ApiError(405, 'invalid')
        }
        if (req.headers['sec-fetch-site'] === 'cross-site') throw new ApiError(403, 'invalid')
        const bucket = limit(req, Date.now())
        const message = validate(await parseBody(req))
        if (message.a === 'new' && ++bucket.creates > 12) throw new ApiError(429, 'busy')
        return json(res, 200, play(message, Date.now()))
      }
      if (!['GET', 'HEAD'].includes(req.method)) throw new ApiError(405, 'invalid')
      if (url.pathname === '/healthz') {
        res.writeHead(200, { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' })
        return res.end(req.method === 'HEAD' ? undefined : 'ok')
      }
      if (url.pathname === '/' || url.pathname === '/index.html') {
        const compressed = /(?:^|,\s*)gzip(?:\s*[,;]|$)/i.test(req.headers['accept-encoding'] || '') &&
          !/gzip\s*;\s*q=0(?:\.0+)?(?:\s*,|\s*$)/i.test(req.headers['accept-encoding'] || '')
        res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
        return serve(req, res, 'text/html; charset=utf-8', compressed ? htmlGzip : html, 'no-cache',
          { Vary: 'Accept-Encoding', ...(compressed && { 'Content-Encoding': 'gzip' }) })
      }
      if (/^\/music\/\d{2}\.(mp3|flac)$/.test(url.pathname)) {
        const file = path.join(ROOT, url.pathname.slice(1))
        if (!existsSync(file)) throw new ApiError(404, 'missing')
        const size = statSync(file).size
        const range = req.headers.range
        let start = 0, end = size - 1
        if (range) {
          const match = /^bytes=(\d+)-(\d*)$/.exec(range)
          if (match) {
            start = Number(match[1])
            end = match[2] ? Math.min(end, Number(match[2])) : end
          }
          if (!match || start > end) {
            res.writeHead(416, { 'Content-Range': 'bytes */' + size })
            return res.end()
          }
          res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size)
        }
        res.writeHead(range ? 206 : 200, {
          'Content-Type': file.endsWith('.flac') ? 'audio/flac' : 'audio/mpeg',
          'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1,
        })
        if (req.method === 'HEAD') return res.end()
        const stream = createReadStream(file, { start, end })
        res.on('close', () => stream.destroy())
        stream.on('error', () => res.destroy()).pipe(res)
        return
      }
      const asset = assets.get(url.pathname)
      if (asset) return serve(req, res, 'image/png', asset, 'public, max-age=86400')
      throw new ApiError(404, 'missing')
    } catch (err) {
      if (!(err instanceof ApiError)) console.error(err)
      if (!res.headersSent && !res.destroyed) {
        if (!req.complete) res.setHeader('Connection', 'close')
        json(res, err.status || 500, { error: err.status ? err.message : 'unavailable' })
      }
    }
  })
  const sweep = setInterval(() => {
    const now = Date.now()
    for (const [code, seats] of presence) {
      if (!seats.some(last => now - last < PRESENCE_TTL)) presence.delete(code)
    }
    for (const [ip, bucket] of traffic) {
      if (now >= bucket.until) traffic.delete(ip)
    }
    try { deleteExpired.run(now - ROOM_TTL) } catch (err) { console.error(err) }
  }, 30_000).unref()
  server.once('close', () => {
    clearInterval(sweep)
    db.close()
  })
  return server
}

if (require.main === module) {
  const host = process.env.HOST || '127.0.0.1'
  const port = Number(process.env.PORT || 8080)
  const server = createServer()
  server.listen(port, host, () => console.log('Listening on', server.address()))
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close())
}

module.exports = { createServer }
