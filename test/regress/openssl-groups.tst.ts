import { Cmd, Config } from '@embedthis/ejscript'
import { tcontains, teq, tget, tskip } from '@embedthis/testme'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const cc = Cmd.locate('cc')
// Match the linked library's feature flags.
const FEATURES = String(tget('TM_FEATURES_HEADER'))
const pkg = spawnSync('pkg-config', ['--cflags', '--libs', 'openssl'], { encoding: 'utf8' })
const version = spawnSync('pkg-config', ['--modversion', 'openssl'], { encoding: 'utf8' }).stdout ?? ''
const [major, minor] = version.trim().split('.').map(Number)
const MLKEM = major > 3 || (major == 3 && minor >= 5)

if (String(Config.OS).startsWith('win') || !cc || pkg.status !== 0) {
    tskip('Requires a POSIX compiler and OpenSSL development packages via pkg-config')
} else {
    const root = join(import.meta.dir, '..', '..')
    const dir = mkdtempSync(join(tmpdir(), 'goahead-openssl-groups-'))
    try {
        const exe = join(dir, 'openssl-groups')
        const args = ['-include', FEATURES,
            '-DME_COM_SSL=1', '-DME_COM_OPENSSL=1', '-DME_COM_MBEDTLS=0', '-Wno-deprecated-declarations',
            '-I' + join(root, 'src'), '-I' + join(root, 'src/osdep'),
            join(import.meta.dir, 'openssl-groups-fixture.c'),
            '-L' + join(root, 'build/bin'), '-Wl,-rpath,' + join(root, 'build/bin'), '-lgoahead',
            ...pkg.stdout.trim().split(/\s+/), '-o', exe]
        const built = spawnSync(String(cc), args, { encoding: 'utf8' })
        teq(built.status, 0, `the fixture compiles: ${built.stderr}`)

        const groups = ['X25519', 'P-256', 'P-384', 'ffdhe2048', 'ffdhe8192']
        if (MLKEM) {
            groups.push('X25519MLKEM768', 'X25519MLKEM768:X25519')
        }
        const result = spawnSync(exe, [join(root, 'test', 'pki'), ...groups], { encoding: 'utf8', timeout: 120000 })
        teq(result.status, 0, `the fixture runs to completion: ${result.stderr}`)
        const out = result.stdout
        tcontains(out, 'sslOpen ok', 'the default configuration opens')
        tcontains(out, 'X25519 x25519', 'a client offering X25519 is accepted')
        tcontains(out, 'P-256 secp256r1', 'a client offering P-256 is accepted')
        tcontains(out, 'P-384 secp384r1', 'a client offering P-384 is accepted')
        tcontains(out, 'ffdhe2048 refused', 'a client offering only ffdhe2048 is refused')
        tcontains(out, 'ffdhe8192 refused', 'a client offering only ffdhe8192 is refused')
        if (MLKEM) {
            tcontains(out, 'X25519MLKEM768 X25519MLKEM768', 'a client offering hybrid ML-KEM is accepted')
            tcontains(out, 'X25519MLKEM768:X25519 X25519MLKEM768', 'hybrid ML-KEM is preferred over X25519')
        }
    } finally {
        rmSync(dir, { recursive: true, force: true })
    }
}
