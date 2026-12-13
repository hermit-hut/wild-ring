const esbuild = require('esbuild')
const fs = require('node:fs')
const js = esbuild.buildSync({
  entryPoints: [process.argv.includes('--cast') ? 'team.js' : 'main.js'],
  format: 'iife',
  bundle: true,
  minify: true,
  define: { __WITH_MUSIC__: process.argv.includes('--record') ? 'false' : 'true' },
  write: false,
  target: 'es2020',
  legalComments: 'inline',
}).outputFiles[0].text
const license = fs.readFileSync('THREE-LICENSE.txt', 'utf8')
const file = fs
  .readFileSync('page.html', 'utf8')
  .replace('/*CSS*/', () => fs.readFileSync('style.css', 'utf8'))
  .replace('/*JS*/', () => ';/*\n' + license + '\n*/\n' + js)
fs.writeFileSync(process.argv[2] || 'WildRing.html', file)
