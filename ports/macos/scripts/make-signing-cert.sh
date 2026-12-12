#!/usr/bin/env bash
#
# Create a self-signed code-signing certificate so Gnomelets has a *stable*
# identity.
#
# Why this exists: an ad-hoc signed app (`codesign --sign -`) has no
# certificate, so macOS remembers an Accessibility grant by hashing the binary
# itself. Every rebuild changes that hash, so the permission silently stops
# applying and has to be re-granted — and because the TCC entry is keyed by
# bundle ID, removing and re-adding it in System Settings often keeps the stale
# hash, which looks like the grant simply not working.
#
# Signed with a certificate, macOS recognises the app by the certificate
# instead, which does not change when you rebuild.
#
# This does NOT make the app notarized — recipients still do the one-time
# "Open Anyway" (see DISTRIBUTING.md). It only stabilises the local identity.
#
# Run once:  ./scripts/make-signing-cert.sh
set -euo pipefail

NAME="Gnomelets Local Signing"
KEYCHAIN="$HOME/Library/Keychains/login.keychain-db"

if security find-identity -v -p codesigning 2>/dev/null | grep -q "$NAME"; then
    echo "'$NAME' already exists — nothing to do."
    echo "Rebuild with ./scripts/package.sh and it will be used automatically."
    exit 0
fi

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

echo "==> Generating a self-signed code-signing certificate"
openssl req -x509 -newkey rsa:2048 -sha256 -days 3650 -nodes \
    -keyout "$WORK/key.pem" -out "$WORK/cert.pem" \
    -subj "/CN=$NAME" \
    -addext "basicConstraints=critical,CA:false" \
    -addext "keyUsage=critical,digitalSignature" \
    -addext "extendedKeyUsage=critical,codeSigning" 2>/dev/null

# Apple's importer rejects an empty-password PKCS#12, and wants the older
# SHA1/3DES algorithms rather than LibreSSL's modern defaults — otherwise the
# import dies with "MAC verification failed ... (wrong password?)". The password
# is a throwaway; the file is deleted moments later.
P12_PASS="gnomelets-import"
openssl pkcs12 -export -inkey "$WORK/key.pem" -in "$WORK/cert.pem" \
    -out "$WORK/identity.p12" -passout "pass:$P12_PASS" \
    -macalg sha1 -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES 2>/dev/null

echo "==> Importing into your login keychain"
# -T lets codesign use the key without asking every single time.
security import "$WORK/identity.p12" -k "$KEYCHAIN" -P "$P12_PASS" -T /usr/bin/codesign

echo "==> Marking it trusted for code signing"
echo "    (macOS will ask for your password — that is what this step needs)"
# A self-signed certificate must be explicitly trusted or codesign refuses with
# "unable to build chain to self-signed root". Try the user domain first, since
# it needs no admin rights; fall back to the system domain via sudo.
if ! security add-trusted-cert -r trustRoot -p codeSign -k "$KEYCHAIN" "$WORK/cert.pem" 2>/dev/null; then
    echo "    User-domain trust failed; using the system domain (needs sudo)."
    sudo security add-trusted-cert -d -r trustRoot -p codeSign \
        -k /Library/Keychains/System.keychain "$WORK/cert.pem"
fi

if security find-identity -v -p codesigning 2>/dev/null | grep -q "$NAME"; then
    echo
    echo "Done — '$NAME' is ready."
    echo
    echo "Next:"
    echo "  1. ./scripts/package.sh          # signs with the certificate now"
    echo "  2. Grant Accessibility to Gnomelets once more (the identity changed)."
    echo "     From then on it survives rebuilds."
else
    echo
    echo "The certificate imported, but is not yet valid for code signing —" >&2
    echo "that means the trust step did not take." >&2
    echo >&2
    echo "Fix it by hand: open Keychain Access, select 'login', find" >&2
    echo "'$NAME', double-click it, expand Trust, and set" >&2
    echo "'Code Signing' to 'Always Trust'. Close the window to save." >&2
    echo >&2
    echo "Then re-run this script to confirm." >&2
    exit 1
fi
