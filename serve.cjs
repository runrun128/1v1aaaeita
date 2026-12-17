const http = require('node:http'),
  fs = require('node:fs'),
  path = require('node:path')
http
  .createServer((req, res) => {
    const name =
      new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html'
    if (!/^[\w.-]+$/.test(name) || name.startsWith('.'))
      return res.writeHead(404).end()
    fs.readFile(name, (err, data) =>
      err
        ? res.writeHead(404).end()
        : res
            .writeHead(200, {
              'Content-Type':
                {
                  html: 'text/html',
                  css: 'text/css',
                  js: 'text/javascript',
                  webmanifest: 'application/manifest+json',
                  jpg: 'image/jpeg',
                  png: 'image/png',
                }[path.extname(name).slice(1)] || 'application/octet-stream',
            })
            .end(data),
    )
  })
  .listen(4173, '127.0.0.1')
