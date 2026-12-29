#!/usr/bin/env python3
"""Archive only the checked public-dist allowlist, with reproducible ZIP metadata."""
import hashlib
import json
import os
import pathlib
import re
import subprocess
import sys
import zipfile

root = pathlib.Path(__file__).resolve().parent.parent
source = root / "public-dist"
if len(sys.argv) != 2:
    raise SystemExit("Usage: package-public-release.py /path/to/new-output-directory")
out = pathlib.Path(sys.argv[1]).resolve()
if out == root or root in out.parents:
    raise SystemExit("Output must be outside source repository")
if out.exists():
    raise SystemExit("Output directory already exists")
manifest = json.loads((root / "scripts/public-site-files.json").read_text())
if not manifest or len(set(manifest)) != len(manifest):
    raise SystemExit("Invalid public manifest")
for name in manifest:
    p = pathlib.PurePosixPath(name)
    if not name or p.is_absolute() or "\\" in name or any(s in (".", "..") for s in name.split("/")):
        raise SystemExit("Invalid manifest path")
actual = []
for p in source.rglob("*"):
    if p.is_symlink():
        raise SystemExit("Unexpected symlink")
    if p.is_file():
        actual.append(p.relative_to(source).as_posix())
if sorted(actual) != sorted(manifest):
    raise SystemExit("Public package does not exactly match allowlist")
if source.is_symlink() or not source.is_dir():
    raise SystemExit("Invalid public-dist")
commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
if not re.fullmatch(r"[a-f0-9]{40}", commit):
    raise SystemExit("Invalid commit SHA")
out.mkdir(parents=True)
archive = out / "taxpreparertools-public-dist.zip"
entries = {}
with zipfile.ZipFile(archive, "x", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for name in sorted(manifest):
        data = (source / name).read_bytes()
        if len(data) > 25 * 1024 * 1024:
            raise SystemExit("Asset exceeds Pages limit")
        entries[name] = {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
        info = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        z.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
with zipfile.ZipFile(archive) as z:
    if sorted(z.namelist()) != sorted(manifest) or z.testzip() is not None:
        raise SystemExit("Archive verification failed")
    for name, entry in entries.items():
        data = z.read(name)
        if len(data) != entry["bytes"] or hashlib.sha256(data).hexdigest() != entry["sha256"]:
            raise SystemExit("Archive byte verification failed")
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
(out / "SHA256SUMS.txt").write_text(digest + "  " + archive.name + "\n")
(out / "build-provenance.json").write_text(json.dumps({
    "commit": commit,
    "archive": archive.name,
    "archiveSha256": digest,
    "archiveBytes": archive.stat().st_size,
    "fileCount": len(entries),
    "files": entries,
    "installer": json.loads((source / "converter/latest.json").read_text()),
    "purpose": "Reviewed static production candidate; not deployment approval",
}, indent=2) + "\n")
print("Verified deployment ZIP:", len(entries), "files;", archive.stat().st_size, "bytes; SHA-256", digest)
