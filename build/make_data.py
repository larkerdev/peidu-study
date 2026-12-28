#!/usr/bin/env python3
"""把 build/source 里的原稿生成为站点数据（页面只读 JSON，不含任何内容内联）。

用法：python3 build/make_data.py
输出：
  data/meta.json                    站点元信息与统计
  data/books.json                   书目（已上线 / 筹备中）
  data/books/<book>/index.json      该书的章节目录 + 轻量条目（列表页用）
  data/items/<book>/<no>.json       单条完整内容（详情页用）
"""
import json
import os
import re
import glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "build", "source")
OUT = os.path.join(ROOT, "data")

CHAPTER_ORDER = [
    "00-zongxu.json",
    "01-ruzeixiao.json",
    "02-chuzeti.json",
    "03-jin.json",
    "04-xin.json",
    "05-fanaizhong.json",
    "06-qinren.json",
    "07-yulixuewen.json",
]


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def safe_slug(s):
    s = re.sub(r"[^\w\u4e00-\u9fa5-]+", "-", s).strip("-")
    return s.lower()


def main():
    books_meta = load(os.path.join(SRC, "books.json"))
    site = books_meta["site"]
    books = books_meta["books"]

    chapters = []
    items = []
    no = 0
    for fname in CHAPTER_ORDER:
        path = os.path.join(SRC, fname)
        if not os.path.exists(path):
            continue
        ch = load(path)
        ch_items = []
        for it in ch["items"]:
            no += 1
            full = {
                "no": no,
                "book": "dizigui",
                "chapterId": ch["id"],
                "chapterTitle": ch["title"],
                "text": it["text"],
                "plain": it["plain"],
                "talk": it.get("talk", ""),
                "notes": it.get("notes", ""),
            }
            items.append(full)
            ch_items.append(
                {
                    "no": no,
                    "text": it["text"],
                    "brief": it["plain"][:26] + ("…" if len(it["plain"]) > 26 else ""),
                }
            )
        chapters.append(
            {
                "id": ch["id"],
                "title": ch["title"],
                "subtitle": ch.get("subtitle", ""),
                "count": len(ch_items),
                "items": ch_items,
            }
        )

    # 逐条写文件
    item_dir = os.path.join(OUT, "items", "dizigui")
    os.makedirs(item_dir, exist_ok=True)
    for f in glob.glob(os.path.join(item_dir, "*.json")):
        os.remove(f)
    for it in items:
        with open(os.path.join(item_dir, f"{it['no']}.json"), "w", encoding="utf-8") as f:
            json.dump(it, f, ensure_ascii=False, indent=1)

    # 书的索引
    book_dir = os.path.join(OUT, "books", "dizigui")
    os.makedirs(book_dir, exist_ok=True)
    index = {
        "id": "dizigui",
        "title": "弟子规",
        "total": len(items),
        "chars": sum(len(re.sub(r"\s", "", it["text"])) for it in items),
        "chapters": chapters,
    }
    with open(os.path.join(book_dir, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=1)

    # 书目
    for b in books:
        if b["id"] == "dizigui":
            b["total"] = len(items)
            b["chapters"] = len(chapters)
    with open(os.path.join(OUT, "books.json"), "w", encoding="utf-8") as f:
        json.dump(books, f, ensure_ascii=False, indent=1)

    # 站点元信息
    meta = dict(site)
    meta["stats"] = {
        "books": len(books),
        "online": sum(1 for b in books if b["status"] == "online"),
        "planned": sum(1 for b in books if b["status"] == "planned"),
        "items": len(items),
    }
    with open(os.path.join(OUT, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)

    print(f"生成完成：{len(books)} 本书目，{len(chapters)} 节，{len(items)} 条")
    for ch in chapters:
        print(f"  {ch['title']}: {ch['count']} 条")


if __name__ == "__main__":
    main()
