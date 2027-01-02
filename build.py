#!/usr/bin/env python3
"""Build the GitHub Pages site into docs/.

Project layout:
  index.html, pages.json -> docs/
  seedance/              -> docs/seedance/

Plugin directories are discovered by a root-level index.html.
"""
from __future__ import annotations

import hashlib
import json
import re
import shutil
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DST = ROOT / "docs"

HOME_FILES = ("index.html", "pages.json")
EXCLUDE_DIRS = {"docs", ".git", "__pycache__", "node_modules"}
SKIP_NAMES = {"Readme", "APIMart", "Mart", "Maolao", "GPT", "__pycache__", "tushare-data"}
SKIP_SUFFIXES = {".py", ".pyc", ".md", ".txt", ".bat", ".xlsx", ".xlsm"}
PUBLISH_TXT_FILES = {"Image2-API.txt"}
VERSIONED_ASSET_SUFFIXES = {".css", ".js", ".mjs"}

TAG_RE = re.compile(r"<(link|script)\b([^>]*)>", re.IGNORECASE)
ATTR_RE = re.compile(r"""(\b(?:href|src)\s*=\s*)(["'])([^"']+)\2""", re.IGNORECASE)



def discover_plugins() -> list[Path]:
    """Find root-level directories that contain an index.html."""
    plugins = []
    for d in sorted(ROOT.iterdir()):
        if not d.is_dir() or d.name in EXCLUDE_DIRS or d.name.startswith("."):
            continue
        if (d / "index.html").is_file():
            plugins.append(d)
    return plugins


def should_publish(plugin_dir: Path, item: Path) -> bool:
    if item.name in SKIP_NAMES or item.name.startswith("."):
        return False
    if item.is_file() and item.name in PUBLISH_TXT_FILES:
        return True
    if item.is_file() and item.suffix.lower() in SKIP_SUFFIXES:
        return False
    return True


def copy_item(src: Path, dest: Path) -> None:
    if src.is_dir():
        shutil.copytree(src, dest)
    else:
        shutil.copy2(src, dest)


def file_version(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()[:8]


def dir_version(directory: Path) -> str:
    hasher = hashlib.sha256()
    root = directory.resolve()
    files = sorted(
        (p for p in root.rglob("*") if p.is_file()),
        key=lambda p: p.relative_to(root).as_posix(),
    )
    for file_path in files:
        hasher.update(file_path.relative_to(root).as_posix().encode("utf-8"))
        hasher.update(b"\0")
        hasher.update(file_path.read_bytes())
        hasher.update(b"\0")
    return hasher.hexdigest()[:8]


def stamp_asset_url(url: str, html_file: Path, plugin_root: Path) -> str:
    split = urllib.parse.urlsplit(url)
    if split.scheme or split.netloc or not split.path or split.path.startswith("/"):
        return url
    target = (html_file.parent / split.path).resolve()
    root = plugin_root.resolve()
    if root not in target.parents or not target.is_file():
        return url
    if target.suffix.lower() not in VERSIONED_ASSET_SUFFIXES:
        return url
    params = [(k, v) for k, v in urllib.parse.parse_qsl(split.query, keep_blank_values=True) if k != "v"]
    params.append(("v", file_version(target)))
    return urllib.parse.urlunsplit((split.scheme, split.netloc, split.path, urllib.parse.urlencode(params), split.fragment))


def stamp_html_assets(plugin_dst: Path) -> None:
    for html_file in sorted(plugin_dst.rglob("*.html")):
        raw = html_file.read_text(encoding="utf-8")

        def replace_tag(tag_match: re.Match[str]) -> str:
            tag_name = tag_match.group(1)
            attrs = tag_match.group(2)
            target_attr = "href" if tag_name.lower() == "link" else "src"

            def replace_attr(attr_match: re.Match[str]) -> str:
                prefix, quote, url = attr_match.group(1), attr_match.group(2), attr_match.group(3)
                attr_name = prefix.split("=", 1)[0].strip().lower()
                if attr_name != target_attr:
                    return attr_match.group(0)
                return f"{prefix}{quote}{stamp_asset_url(url, html_file, plugin_dst)}{quote}"

            return f"<{tag_name}{ATTR_RE.sub(replace_attr, attrs)}>"

        updated = TAG_RE.sub(replace_tag, raw)
        if updated != raw:
            html_file.write_text(updated, encoding="utf-8")


def stamp_pages_json(pages_json_path: Path, plugin_versions: dict[str, str]) -> None:
    pages = json.loads(pages_json_path.read_text(encoding="utf-8-sig"))
    if not isinstance(pages, list):
        return
    for page in pages:
        if not isinstance(page, dict) or not isinstance(page.get("path"), str):
            continue
        rel_path = urllib.parse.urlsplit(page["path"]).path.lstrip("/")
        plugin_name = rel_path.split("/", 1)[0]
        if plugin_name in plugin_versions:
            page["v"] = plugin_versions[plugin_name]
    pages_json_path.write_text(json.dumps(pages, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    for name in HOME_FILES:
        if not (ROOT / name).is_file():
            raise SystemExit(f"Missing home file: {ROOT / name}")

    if DST.exists():
        shutil.rmtree(DST)
    DST.mkdir(parents=True)

    for name in HOME_FILES:
        shutil.copy2(ROOT / name, DST / name)

    plugins = discover_plugins()
    plugin_versions: dict[str, str] = {}
    for plugin_dir in plugins:
        dst = DST / plugin_dir.name
        dst.mkdir(parents=True, exist_ok=True)
        for item in plugin_dir.iterdir():
            if not should_publish(plugin_dir, item):
                continue
            copy_item(item, dst / item.name)
        stamp_html_assets(dst)
        plugin_versions[plugin_dir.name] = dir_version(dst)
        print(f"  Plugin: {plugin_dir.name}/ -> docs/{plugin_dir.name}/ (v={plugin_versions[plugin_dir.name]})")

    stamp_pages_json(DST / "pages.json", plugin_versions)
    (DST / ".nojekyll").touch(exist_ok=True)

    count = sum(1 for f in DST.rglob("*") if f.is_file())
    print(f"Synced {count} files + .nojekyll -> {DST}")
    print(f"Plugins found: {[p.name for p in plugins]}")


if __name__ == "__main__":
    main()
