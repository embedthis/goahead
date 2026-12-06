#!/bin/bash
#
#   linux-test.sh - Build and run the suite inside the Linux test container.
#
#   Invoked by bin/test-linux.sh; not useful on its own. Two mounts are in place:
#
#       /src    the host working tree, read only
#       /work   a container volume holding the Linux build
#
#   The tree is staged from /src into /work rather than built in place. build/obj is per platform
#   (build/obj/goahead-lib-macosx-debug) but build/bin is NOT -- the top-level Makefile sets
#   BIN := $(TOP)/build/bin unconditionally. A Linux build in the host tree would overwrite the
#   macOS binaries and leave make believing they were current; the host suite would then run ELF
#   binaries and fail in a way that looks nothing like its cause. The volume also survives between
#   runs, so the second build is incremental.
#
#   Arguments are passed to tm. With none, "test" runs everything under test/, which is what
#   "make test" does.
#
set -u

if [ ! -d /src ] || [ ! -d /work ] ; then
    echo "      [Error] linux-test.sh runs inside the test container only" >&2
    exit 255
fi

#
#   Exclude host-built test binaries and dependencies so the container uses its own Linux copies.
#
#   .local.mk is not in the repository and is not part of anyone else's build. It is included by the
#   top-level Makefile when present and may call host-only tools. Staging it would also mean this
#   container builds something neither CI nor a customer does.
#
#   .git is staged: bin/buildLib.sh stages the test tree with "git ls-files", so the packaging tests
#   need a checkout here as they have one in CI. The copy keeps the host owner, so git is told
#   the volume is safe to read as root.
#
#   Use --delete-excluded to clear stale files while preserving explicitly protected caches and build outputs.
#
echo "       [Run] stage /src into /work"
rsync -a --delete --delete-excluded \
    --filter 'protect /build/' \
    --filter 'protect /node_modules/' \
    --filter 'protect .testme/' \
    --exclude '.local.mk' \
    --exclude '.testme' \
    --exclude '.testme-pidfile' \
    --exclude '.DS_Store' \
    --exclude 'build' \
    --exclude 'node_modules' \
    /src/ /work/ || exit 255

cd /work || exit 255
git config --global --add safe.directory /work

# Install dependencies beside the sources. The volume retains node_modules, but the container loses ~/.bun/bin,
# so run TestMe's installer again when dependencies are already current.
#
# package-lock.json is the one lockfile, as in CI's "npm ci". The staged tree may carry the host's bun.lock, which
# bun would read in preference to package-lock.json, so discard it and let the frozen install migrate
# package-lock.json, as it does from the release archive.
if [ ! -d /work/node_modules ] ; then
    echo "       [Run] bun install"
fi
rm -f /work/bun.lock
bun install --frozen-lockfile || exit 255
if ! command -v tm >/dev/null 2>&1 ; then
    echo "       [Run] install tm from node_modules/@embedthis/testme"
    (cd node_modules/@embedthis/testme && bun bin/install.mjs) || exit 255
fi
echo "      [Info] bun $(bun --version), tm $(tm --version 2>/dev/null)"

if [ "${1:-}" = "--asan" ] ; then
    shift
    echo "       [Run] make test-asan [linux]"
    exec make test-asan ${GOAHEAD_LINUX_CC:+CC="$GOAHEAD_LINUX_CC"} ARGS="$*"
fi

echo "       [Run] make build [linux]"
make build || exit 255

#
#   Report what was actually exercised. The image is arm64 and CI's ubuntu runner is x86_64, so this
#   line is the difference between the two results.
#
echo "      [Info] $(uname -s) $(uname -m), gcc $(gcc -dumpversion 2>/dev/null), $(openssl version 2>/dev/null)"

# Use make test to detect server crashes and sanitizer reports after the last test.
echo "       [Run] make test ${*}"
exec make test ARGS="$*"
