// Build the plugin from its npm allowlist, without modifying the development install.
// Run on Linux with Node 24, npm 11, tar and pnpm 11 on PATH.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { accessSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const source = join(root, 'ds-bot')
const output = resolve(process.argv[2] ?? '.')
const scratch = mkdtempSync(join(tmpdir(), 'ds-bot-offline-'))
const stage = join(scratch, 'package')
const profile = join(scratch, 'profile')
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const write = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n')

function pack(cwd, destination) {
  const result = execFileSync('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', destination], { cwd })
  const [info] = JSON.parse(result)
  return info.filename
}

try {
  const name = pack(source, scratch)
  execFileSync('tar', ['-xzf', join(scratch, name), '-C', scratch])
  for (const file of ['package-lock.json', '.npmrc']) copyFileSync(join(source, file), join(stage, file))
  copyFileSync(join(root, 'NOTICE'), join(stage, 'NOTICE'))
  execFileSync('npm', ['ci', '--omit=dev', '--ignore-scripts', '--prefer-offline', '--no-fund', '--no-audit'],
    { cwd: stage, stdio: 'inherit' })

  // Without bundleDependencies, pnpm still looks up registry metadata even if
  // the archive already contains node_modules. DSH provides the peers itself.
  const manifest = join(stage, 'package.json')
  const pkg = read(manifest)
  pkg.bundleDependencies = Object.keys(pkg.dependencies)
  if (!pkg.files.includes('NOTICE')) pkg.files.push('NOTICE')
  write(manifest, pkg)
  mkdirSync(profile)
  assert.equal(pack(stage, profile), name)

  // Exercise the same hoisted layout as DSH. Keep both store and metadata cold.
  write(join(profile, 'package.json'), { name: 'dsh-offline-test', private: true })
  writeFileSync(join(profile, 'pnpm-workspace.yaml'), 'packages:\n  - .\nnodeLinker: hoisted\nautoInstallPeers: false\n')
  const tarball = join(profile, name)
  execFileSync('pnpm', ['add', '--offline', '--ignore-scripts', '--store-dir', join(scratch, 'store'), tarball], {
    cwd: profile, stdio: 'inherit',
    env: { ...process.env, HOME: scratch, XDG_CACHE_HOME: join(scratch, 'cache') },
  })
  const installed = join(profile, 'node_modules', pkg.name)
  const result = read(join(installed, 'package.json'))
  assert.equal(result.version, pkg.version)
  assert.deepEqual(result.bundleDependencies, pkg.bundleDependencies)
  for (const dep of pkg.bundleDependencies) accessSync(join(installed, 'node_modules', dep, 'package.json'))
  for (const file of [...Object.values(pkg.exports), pkg.dsh.bundle.patch, 'LICENSE', 'NOTICE']) {
    accessSync(join(installed, file))
  }
  mkdirSync(output, { recursive: true })
  copyFileSync(tarball, join(output, name))
  console.log(createHash('sha256').update(readFileSync(tarball)).digest('hex'), name)
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
