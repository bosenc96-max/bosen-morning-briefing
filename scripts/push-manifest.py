#!/usr/bin/env python3
"""Approval-bound push manifest: bind a push approval to exact bytes.

Usage:
  push-manifest.py [--root DIR] [--paths-file FILE] [PATH ...]
                   [--out MANIFEST.json] [--batch-limit BYTES]
  push-manifest.py [--root DIR] --verify MANIFEST.json

Generate mode lists every file with md5 + bytes, the total, and a
batch plan: greedy in input order, each batch at most 3.9 MB
(3,900,000 bytes, the push-files safe line measured 2026-12-04),
with index.html always alone in the final batch so a stopped push
never leaves a new homepage pointing at files that are not up yet.
A single file over the limit gets its own batch and an oversize
flag; it will not fit one push-files request.

Verify mode recomputes md5 + bytes for every manifest entry and
exits non-zero on any mismatch, missing file, or set drift, so the
bytes Bosen approved are the bytes that get pushed. This script
never pushes anything itself.
"""
import argparse
import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

DEFAULT_BATCH_LIMIT = 3_900_000


def read_paths_file(path):
    raw = Path(path).read_bytes()
    if b'\x00' in raw:
        parts = raw.decode('utf-8').split('\x00')
    else:
        parts = raw.decode('utf-8').splitlines()
    return [p.strip() for p in parts if p.strip()]


def file_record(root, rel):
    f = root / rel
    if not f.is_file():
        raise FileNotFoundError(f'not a regular file: {rel}')
    blob = f.read_bytes()
    return {'path': rel, 'bytes': len(blob),
            'md5': hashlib.md5(blob).hexdigest()}


def plan_batches(records, batch_limit):
    """Greedy batches in input order; index.html alone, last."""
    index = [r for r in records if r['path'] == 'index.html']
    rest = [r for r in records if r['path'] != 'index.html']
    batches = []
    current, current_bytes = [], 0
    for r in rest:
        if current and current_bytes + r['bytes'] > batch_limit:
            batches.append(current)
            current, current_bytes = [], 0
        current.append(r)
        current_bytes += r['bytes']
    if current:
        batches.append(current)
    if index:
        batches.append(index)
    plan = []
    for i, batch in enumerate(batches, 1):
        total = sum(r['bytes'] for r in batch)
        for r in batch:
            r['batch'] = i
        plan.append({'batch': i, 'bytes': total,
                     'files': [r['path'] for r in batch],
                     'oversize': total > batch_limit})
    return plan


def build_manifest(root, paths, batch_limit):
    if len(set(paths)) != len(paths):
        raise ValueError('duplicate paths in input list')
    records = [file_record(root, rel) for rel in paths]
    plan = plan_batches(records, batch_limit)
    return {
        'generatedAt': datetime.now(timezone.utc).isoformat(),
        'batchLimitBytes': batch_limit,
        'fileCount': len(records),
        'totalBytes': sum(r['bytes'] for r in records),
        'batches': plan,
        'files': records,
    }


def verify_manifest(root, manifest):
    problems = []
    seen = set()
    for r in manifest.get('files', []):
        rel = r.get('path')
        seen.add(rel)
        try:
            now = file_record(root, rel)
        except (FileNotFoundError, TypeError):
            problems.append(f'{rel}: missing')
            continue
        if now['md5'] != r.get('md5') or now['bytes'] != r.get('bytes'):
            problems.append(
                f"{rel}: manifest md5 {r.get('md5')} bytes "
                f"{r.get('bytes')} != current md5 {now['md5']} "
                f"bytes {now['bytes']}")
    if manifest.get('fileCount') != len(manifest.get('files', [])):
        problems.append('fileCount does not match files list')
    if manifest.get('totalBytes') != sum(
            r.get('bytes', 0) for r in manifest.get('files', [])):
        problems.append('totalBytes does not match files list')
    return problems


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--root', default='.',
                    help='site root the paths are relative to')
    ap.add_argument('--paths-file',
                    help='NUL- or newline-delimited path list')
    ap.add_argument('--out', help='write manifest JSON here')
    ap.add_argument('--batch-limit', type=int,
                    default=DEFAULT_BATCH_LIMIT)
    ap.add_argument('--verify', metavar='MANIFEST',
                    help='verify current files against a manifest')
    ap.add_argument('paths', nargs='*')
    args = ap.parse_args(argv)
    root = Path(args.root)

    if args.verify:
        try:
            manifest = json.loads(
                Path(args.verify).read_text(encoding='utf-8'))
        except (OSError, json.JSONDecodeError) as e:
            print(f'push-manifest: cannot read manifest: {e}',
                  file=sys.stderr)
            return 2
        problems = verify_manifest(root, manifest)
        if problems:
            print('push-manifest verify FAIL:')
            for p in problems:
                print(' -', p)
            return 1
        print(f"push-manifest verify OK: {manifest.get('fileCount')} "
              f"files, {manifest.get('totalBytes')} bytes, md5 all match")
        return 0

    paths = list(args.paths)
    if args.paths_file:
        paths += read_paths_file(args.paths_file)
    if not paths:
        print('push-manifest: no paths given', file=sys.stderr)
        return 2
    try:
        manifest = build_manifest(root, paths, args.batch_limit)
    except (FileNotFoundError, ValueError) as e:
        print(f'push-manifest: {e}', file=sys.stderr)
        return 2
    for b in manifest['batches']:
        flag = ' OVERSIZE single file over limit' if b['oversize'] else ''
        print(f"batch {b['batch']}: {len(b['files'])} file(s), "
              f"{b['bytes']} bytes{flag}")
        for rel in b['files']:
            r = next(x for x in manifest['files'] if x['path'] == rel)
            print(f"  {r['md5']}  {r['bytes']:>9}  {rel}")
    print(f"total: {manifest['fileCount']} files, "
          f"{manifest['totalBytes']} bytes, "
          f"{len(manifest['batches'])} batch(es), "
          f"limit {args.batch_limit} bytes/batch, index.html last")
    if args.out:
        Path(args.out).write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2) + '\n',
            encoding='utf-8')
        print(f'manifest written: {args.out}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
