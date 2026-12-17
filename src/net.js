import Peer from 'peerjs'
const prefix = 'skybreak-jp-v10-'
export function network(onData, onChange, error) {
  let peer,
    links = new Map(),
    timeout
  let n = {
    id: 'host',
    host: true,
    code: '',
    ready: false,
    close() {
      clearTimeout(timeout)
      let old = peer
      peer = null
      links.clear()
      old?.destroy()
      Object.assign(n, { id: 'host', host: true, code: '', ready: false })
    },
    send(data, to) {
      for (let [id, c] of links) if ((!to || to === id) && c.open) c.send(data)
    },
    open(code) {
      n.close()
      n.host = !code
      n.code =
        code ||
        Array.from(
          crypto.getRandomValues(new Uint8Array(6)),
          (v) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v % 32],
        ).join('')
      let room = prefix + n.code
      let p = (peer = n.host ? new Peer(room) : new Peer())
      function fail(msg) {
        if (peer !== p) return
        n.close()
        onChange()
        error(msg)
      }
      timeout = setTimeout(
        () => fail('接続タイムアウト。通信環境を確認してください'),
        15000,
      )
      function connect(c) {
        let id = n.host ? c.peer : 'host'
        c.on('open', () => {
          if (p !== peer) return
          if (n.host && links.size >= 7) {
            c.send({ type: 'full' })
            setTimeout(() => c.close(), 500)
            return
          }
          links.set(id, c)
          n.ready = true
          clearTimeout(timeout)
          onChange()
        })
        c.on('data', (d) => {
          if (peer === p && links.get(id) === c && d) {
            if (!n.host && d.type === 'full') fail('満員です')
            else onData(d, id)
          }
        })
        function drop() {
          if (peer !== p || links.get(id) !== c) return
          links.delete(id)
          if (n.host) onChange(id)
          else fail('ホストとの接続が切れました')
        }
        c.on('close', drop)
        c.on('error', drop)
      }
      p.on('open', (id) => {
        if (peer !== p) return
        if (n.host) {
          n.ready = true
          clearTimeout(timeout)
          onChange()
        } else {
          n.id = id
          connect(p.connect(room, { reliable: true }))
        }
      })
      p.on('connection', (c) => (n.host ? connect(c) : c.close()))
      p.on('error', (e) => {
        if (!n.ready)
          fail(
            e.type === 'peer-unavailable'
              ? 'ルームが見つかりません'
              : '接続できませんでした ' + e.type,
          )
        else error('通信エラー ' + e.type)
      })
      p.on('disconnected', () => {
        if (peer === p && !p.destroyed) p.reconnect()
      })
    },
  }
  return n
}
