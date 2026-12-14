import { spawnSync } from 'node:child_process'
import { join } from 'node:path'

const nodeMajor = Number(process.versions.node.split('.')[0])
if (nodeMajor < 22) {
  console.error(`Android necesita Node 22 o posterior; esta terminal usa Node ${process.versions.node}.`)
  process.exit(1)
}

const javaCommand = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin', 'java') : 'java'
const java = spawnSync(javaCommand, ['-version'], { encoding: 'utf8' })
const javaOutput = `${java.stdout ?? ''}\n${java.stderr ?? ''}`
const javaMajor = Number(javaOutput.match(/version "(?:1\.)?(\d+)/)?.[1] ?? 0)
if (java.error || javaMajor < 21) {
  console.error(`Android necesita JDK 21 o posterior; ${javaMajor ? `se encontró Java ${javaMajor}` : 'no se encontró Java'}.`)
  console.error('Instala JDK 21 y configura JAVA_HOME antes de generar APK/AAB.')
  process.exit(1)
}
