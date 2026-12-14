import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptPath = fileURLToPath(import.meta.url)
const env = { ...process.env }

function java21Home() {
  const candidates = [env.JAVA_HOME]
  const result = spawnSync('/usr/libexec/java_home', ['-v', '21'], { encoding: 'utf8' })
  if (result.status === 0) candidates.push(result.stdout.trim())
  candidates.push('/Applications/Android Studio.app/Contents/jbr/Contents/Home')
  const home = candidates.find(candidate => {
    if (!candidate || !existsSync(join(candidate, 'bin', 'java'))) return false
    const version = spawnSync(join(candidate, 'bin', 'java'), ['-version'], { encoding: 'utf8' })
    return `${version.stdout ?? ''}\n${version.stderr ?? ''}`.includes('version "21.')
  })
  if (home) env.JAVA_HOME = home
  return home ?? ''
}

function node22Binary() {
  const candidates = [
    process.env.NODE22_BINARY,
    '/usr/local/lib/sf/bin/node',
    '/opt/homebrew/opt/node@22/bin/node',
    '/usr/local/opt/node@22/bin/node',
  ].filter(Boolean)
  return candidates.find(candidate => {
    if (!existsSync(candidate)) return false
    const result = spawnSync(candidate, ['--version'], { encoding: 'utf8' })
    return result.status === 0 && Number(result.stdout.trim().replace(/^v/, '').split('.')[0]) >= 22
  })
}

if (Number(process.versions.node.split('.')[0]) < 22) {
  const replacement = node22Binary()
  if (!replacement) {
    console.error(`Android necesita Node 22 o posterior; esta terminal usa Node ${process.versions.node}.`)
    console.error('Instala Node 22 o configura NODE22_BINARY con la ruta de su ejecutable.')
    process.exit(1)
  }
  const home = java21Home()
  if (!home) {
    console.error('No se encontró JDK 21. Instálalo y vuelve a ejecutar este comando.')
    process.exit(1)
  }
  env.PATH = `${dirname(replacement)}:${env.PATH ?? ''}`
  const rerun = spawnSync(replacement, [scriptPath], { stdio: 'inherit', env })
  process.exit(rerun.status ?? 1)
}

if (!java21Home()) {
  console.error('No se encontró JDK 21. Instálalo y vuelve a ejecutar este comando.')
  process.exit(1)
}

for (const script of ['android:ensure', 'android:apk', 'android:aab']) {
  const result = spawnSync('npm', ['run', script], { stdio: 'inherit', env })
  if (result.status !== 0) process.exit(result.status ?? 1)
}
