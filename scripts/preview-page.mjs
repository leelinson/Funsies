// Bundles the workspace into one HTML file that opens without a server.
import { build } from 'esbuild'
import { mkdirSync, writeFileSync } from 'node:fs'

const { outputFiles } = await build({
  stdin: {
    contents: `import '@fontsource-variable/outfit/wght.css'; import './src/ui/app.css'
      import { createRoot } from 'react-dom/client'; import App from './src/ui/App'
      createRoot(document.getElementById('root')).render(<App />)`,
    loader: 'tsx', resolveDir: process.cwd(),
  },
  bundle: true, minify: true, write: false, outdir: 'dist', jsx: 'automatic', target: 'es2022',
  loader: { '.woff2': 'dataurl' },
  define: { 'process.env.NODE_ENV': '"production"', 'process.env.NEXT_PUBLIC_PREVIEW': '"1"' },
})
const text = (ext) => outputFiles.find((f) => f.path.endsWith(ext)).text
mkdirSync('dist', { recursive: true })
writeFileSync('dist/index.html', `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Pathway</title>
<meta name="claude:search" content="Working preview of a course planning app for UofT, NYU and Purdue students. See what a degree still needs, compare courses and professors, choose sections, build a timetable and plan every term. Unofficial, with course data read from public university pages.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${text('.css')}</style></head><body><div id="root"></div>
<script>${text('.js').replace(/<\/script/gi, '<\\/script')}</script></body></html>`)
