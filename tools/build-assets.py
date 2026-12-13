#!/usr/bin/env python3
"""岁月博客静态 CSS 合并打包脚本（零外部依赖，仅用 Python 3 标准库）"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSS_DIR = os.path.join(ROOT, "assets", "css")


def strip_css_comments_preserve_strings(css: str) -> str:
    """仅移除引号外的 /* ... */ 注释，避免误伤 data URL 或 content 字符串"""
    out = []
    i = 0
    n = len(css)
    while i < n:
        ch = css[i]
        if ch in ("'", '"'):
            quote = ch
            start = i
            i += 1
            while i < n:
                if css[i] == "\\" and i + 1 < n:
                    i += 2
                    continue
                if css[i] == quote:
                    i += 1
                    break
                i += 1
            out.append(css[start:i])
            continue
        if css[i : i + 2] == "/*":
            end = css.find("*/", i + 2)
            if end == -1:
                break
            i = end + 2
            continue
        out.append(ch)
        i += 1
    return "".join(out)


def compact_css_conservative(css: str) -> str:
    """保守压缩：去注释 + 去每行首尾空白和空行，保留运算符与括号周围必要空格"""
    no_comments = strip_css_comments_preserve_strings(css)
    lines = []
    for raw_line in no_comments.splitlines():
        line = raw_line.strip()
        if line:
            lines.append(line)
    return "\n".join(lines) + "\n"


def verify_css_braces(css: str, label: str) -> None:
    i = 0
    n = len(css)
    depth = 0
    while i < n:
        ch = css[i]
        if ch in ("'", '"'):
            quote = ch
            i += 1
            while i < n:
                if css[i] == "\\" and i + 1 < n:
                    i += 2
                    continue
                if css[i] == quote:
                    i += 1
                    break
                i += 1
            continue
        if css[i : i + 2] == "/*":
            end = css.find("*/", i + 2)
            i = n if end == -1 else end + 2
            continue
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth < 0:
                raise ValueError(f"{label}: 多余闭合花括号（位置 {i}）")
        i += 1
    if depth != 0:
        raise ValueError(f"{label}: 花括号未闭合（剩余层级 {depth}）")


def list_sorted_css(directory: str) -> list:
    if not os.path.isdir(directory):
        return []
    files = [
        os.path.join(directory, name)
        for name in sorted(os.listdir(directory))
        if name.endswith(".css") and os.path.isfile(os.path.join(directory, name))
    ]
    return files


def build_bundle(out_name: str, inputs: list) -> None:
    parts = []
    raw_total = 0
    for path in inputs:
        with open(path, "rb") as f:
            raw = f.read()
        if raw.startswith(b"\xef\xbb\xbf"):
            raise ValueError(f"源文件包含 UTF-8 BOM: {path}")
        raw_total += len(raw)
        txt = raw.decode("utf-8")
        verify_css_braces(txt, os.path.relpath(path, ROOT))
        parts.append(compact_css_conservative(txt))

    bundled = "".join(parts)
    verify_css_braces(bundled, out_name)

    out_path = os.path.join(CSS_DIR, out_name)
    out_bytes = bundled.encode("utf-8")
    if out_bytes.startswith(b"\xef\xbb\xbf"):
        raise ValueError(f"输出文件不能含 UTF-8 BOM: {out_name}")
    with open(out_path, "wb") as f:
        f.write(out_bytes)

    print(
        f"[OK] {out_name}: {len(inputs)} 个源文件, "
        f"{raw_total} -> {len(out_bytes)} bytes"
    )


def main() -> int:
    front_pages = list_sorted_css(os.path.join(CSS_DIR, "pages"))
    admin_pages = list_sorted_css(os.path.join(CSS_DIR, "pages", "admin"))

    front_inputs = [
        os.path.join(CSS_DIR, "tokens.css"),
        os.path.join(CSS_DIR, "tailwind.css"),
        os.path.join(CSS_DIR, "shared.css"),
        os.path.join(CSS_DIR, "front.css"),
        *front_pages,
        os.path.join(CSS_DIR, "tailwind-utilities.css"),
    ]
    admin_inputs = [
        os.path.join(CSS_DIR, "tokens.css"),
        os.path.join(CSS_DIR, "tailwind.css"),
        os.path.join(CSS_DIR, "shared.css"),
        os.path.join(CSS_DIR, "admin.css"),
        *admin_pages,
        os.path.join(CSS_DIR, "tailwind-utilities.css"),
    ]

    build_bundle("front.bundle.css", front_inputs)
    build_bundle("admin.bundle.css", admin_inputs)
    return 0


if __name__ == "__main__":
    sys.exit(main())
