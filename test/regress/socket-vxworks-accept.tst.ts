/*
    Compile the VxWorks socket layer against host stubs and verify descriptor exhaustion does not
    spin the event loop or leave queued connections waiting.
 */

import { Cmd, Config } from '@embedthis/ejscript'
import { tcontains, teq, tget, thas, tskip } from '@embedthis/testme'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const cc = Cmd.locate('cc')
//  The fixture links the built library, so it compiles with the library's feature flags
const FEATURES = String(tget('TM_FEATURES_HEADER'))
const ROOT = join(import.meta.dir, '..', '..')

if (String(Config.OS).startsWith('win') || !cc) {
    tskip('Requires a POSIX host compiler')
} else {
    const dir = mkdtempSync(join(tmpdir(), 'goahead-vxsock-'))
    try {
        const fixture = join(import.meta.dir, 'socket-vxworks-accept-fixture.c')
        const exe = join(dir, 'vxsock')
        const args = ['-include', FEATURES, '-include', join(import.meta.dir, 'vxworks', 'vxworks-host-stubs.h'),
            '-DME_OS_TYPE=16', '-DVXWORKS=1', '-D_WRS_VXWORKS_MAJOR=7', '-D_WRS_VXWORKS_MINOR=0',
            '-Werror=int-conversion', '-Werror=incompatible-pointer-types', '-Werror=implicit-function-declaration',
            '-Werror=int-to-pointer-cast', '-Werror=pointer-to-int-cast', '-Wno-macro-redefined',
            '-I' + join(ROOT, 'test', 'regress', 'vxworks'), '-I' + join(ROOT, 'src'), '-I' + join(ROOT, 'src', 'osdep'),
            fixture, '-L' + join(ROOT, 'build', 'bin'), '-Wl,-rpath,' + join(ROOT, 'build', 'bin'), '-lgoahead', '-o', exe]
        const built = spawnSync(String(cc), args, { encoding: 'utf8' })
        teq(built.status, 0, 'the VxWorks socket layer compiles: ' + built.stderr)
        if (built.status === 0) {
            const result = spawnSync(exe, [], { encoding: 'utf8' })
            tcontains(result.stdout, 'accept exhaustion passed',
                'with no descriptor free the loop does not spin on the listener and the queued connection is dropped: ' +
                result.stdout + result.stderr)
        }
    } finally {
        rmSync(dir, { recursive: true, force: true })
    }
}
