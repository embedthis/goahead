/*
    The deployment guide must identify auto-login and legacy mode as settings that must never ship.
 */
import { tcontains, ttrue } from '@embedthis/testme'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dir, '..', '..')

let auth = readFileSync(join(ROOT, 'src', 'auth.c'), 'utf8')
ttrue(/autoLogin[^]*Security warning: ME_GOAHEAD_AUTO_LOGIN is enabled/.test(auth),
    'the server warns at startup when auto-login is built in, so the guide can say so')

let guide = readFileSync(join(ROOT, 'SECURITY-DEPLOYMENT.md'), 'utf8')
let features = guide.split('\n').find(l => l.includes('Turn off what you do not use')) || ''
ttrue(features != '', 'the guide has the "Turn off what you do not use" item')
tcontains(features, 'ME_GOAHEAD_AUTO_LOGIN', 'the guide must say ME_GOAHEAD_AUTO_LOGIN must never ship')
tcontains(features, 'ME_GOAHEAD_LEGACY', 'the guide must say ME_GOAHEAD_LEGACY must stay off')
