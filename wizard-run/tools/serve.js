// Local preview: node tools/serve.js, then open http://localhost:5178
const http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : path.normalize(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e || !f.startsWith(root) ? 404 : 200, { 'Content-Type': mime[path.extname(f)] || 'text/plain', 'Cache-Control': 'no-store' }); r.end(e || !f.startsWith(root) ? '' : d); }); }).listen(5178, '127.0.0.1');
