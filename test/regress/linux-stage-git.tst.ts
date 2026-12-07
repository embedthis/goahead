/*
    linux-stage-git.tst - The Linux container stages .git into its build volume, because bin/buildLib.sh stages the
    test tree with "git ls-files" and the packaging tests run it
 */
import { tskip, ttrue } from '@embedthis/testme'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const SCRIPT = join(import.meta.dir, '..', 'utils', 'linux-test.sh')

if (!existsSync(SCRIPT)) {
    tskip('The Linux container script is not present')
} else {
    let script = readFileSync(SCRIPT, 'utf8')
    ttrue(!/--exclude\s+'?\.git'?\s/.test(script), 'linux-test.sh must stage .git into the build volume')
    ttrue(/safe\.directory\s+\/work/.test(script), 'linux-test.sh must mark the staged checkout safe for git')
}
