import { spawn } from 'node:child_process'
import { access } from 'node:fs/promises'

await access('dist/manifest.json')

const child = spawn('zip', ['-qr', '../day-by-day-chrome.zip', '.'], {
  cwd: 'dist',
  stdio: 'inherit',
})

child.on('error', error => {
  console.error('Unable to start the zip command. Install a zip utility and try again.', error)
  process.exitCode = 1
})

child.on('close', code => {
  if (code !== 0) {
    console.error(`Packaging failed (exit code ${code ?? 'unknown'}).`)
    process.exitCode = code ?? 1
  } else {
    console.log('Created day-by-day-chrome.zip')
  }
})
