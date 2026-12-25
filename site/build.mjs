// Builds the client bundle, then writes the server-rendered page into
// index.html so the content is readable without JavaScript.
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build, createServer } from 'vite'

const configFile = fileURLToPath(new URL('./vite.config.ts', import.meta.url))
const htmlFile = fileURLToPath(new URL('../site-dist/index.html', import.meta.url))
const placeholder = '<!--app-->'

await build({ configFile })

const server = await createServer({ configFile, server: { middlewareMode: true }, appType: 'custom' })
try {
  const { render } = await server.ssrLoadModule('/prerender.tsx')
  const html = await readFile(htmlFile, 'utf8')
  if (!html.includes(placeholder)) throw new Error(`Missing ${placeholder} in index.html`)
  await writeFile(htmlFile, html.replace(placeholder, () => render()))
} finally {
  await server.close()
}
