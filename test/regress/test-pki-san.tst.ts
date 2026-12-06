/*
    Test certificates, copied or generated, must include subjectAltName entries for the suite's IPv4 and IPv6 endpoints.
 */

import { ttrue } from '@embedthis/testme'
import { X509Certificate } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const PKI = join(import.meta.dir, '..', 'pki')

//  The certificates the test server and the TLS tests present as server certificates
for (let name of ['self', 'test', 'ec']) {
    let path = join(PKI, `${name}.crt`)
    ttrue(existsSync(path), `test/pki/${name}.crt must exist`)
    if (!existsSync(path)) {
        continue
    }
    let cert = new X509Certificate(readFileSync(path))
    let san = cert.subjectAltName || '(none)'
    ttrue(cert.checkHost('localhost', { subject: 'never' }) == 'localhost',
        `test/pki/${name}.crt must name localhost in its subjectAltName, has ${san}`)
    ttrue(cert.checkIP('127.0.0.1') == '127.0.0.1',
        `test/pki/${name}.crt must name 127.0.0.1 in its subjectAltName, has ${san}`)
    ttrue(cert.checkIP('::1') == '::1',
        `test/pki/${name}.crt must name ::1 in its subjectAltName, has ${san}`)
}
