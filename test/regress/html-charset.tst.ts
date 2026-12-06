/*
    The default HTML page must declare its encoding, and the deployment guide must require it for templates.
 */
import { tcontains, ttrue } from '@embedthis/testme'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dir, '..', '..')

let index = readFileSync(join(ROOT, 'src', 'web', 'index.html'), 'utf8')
ttrue(/<meta\s+charset\s*=\s*["']?utf-8["']?/i.test(index),
    'the shipped default page must declare its encoding with <meta charset="utf-8">')

let guide = readFileSync(join(ROOT, 'SECURITY-DEPLOYMENT.md'), 'utf8')
let paragraph = guide.split('\n').find(line => line.startsWith('- **Escape request data in templates')) || ''
ttrue(paragraph.length > 0, 'the deployment guide must keep its template-escaping paragraph')
tcontains(paragraph, 'meta charset', 'the escaping paragraph must tell integrators to declare the page encoding')
