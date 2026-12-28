#!/usr/bin/env python3
"""把 build/source 里的原稿生成为站点数据（页面只读 JSON，不含任何内容内联）。

用法：python3 build/make_data.py

输出结构：一本书一个子目录，互不牵连
  data/meta.json                     站点元信息与统计（首页）
  data/shelf.json                    书架总览：只有书目概要，不含任何正文（首页）
  data/<book>/meta.json              这本书的详情（清单页 / 详情页只取自己这一本）
  data/<book>/index.json             章节目录（章名 + 条数，不带条目）
  data/<book>/chapters/<chapter>.json 单章节的条目摘要（清单页滚到哪加载哪）
  data/<book>/items/<no>.json        单条完整内容（详情页一次只取一条）
"""
import glob
import json
import os
import re
from datetime import datetime, timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "build", "source")
OUT = os.path.join(ROOT, "data")

# 第一期《弟子规》的原稿：按原书八节顺序
DIZIGUI = {
    "id": "dizigui",
    "title": "弟子规",
    "chapters": [
        "00-zongxu.json",
        "01-ruzeixiao.json",
        "02-chuzeti.json",
        "03-jin.json",
        "04-xin.json",
        "05-fanaizhong.json",
        "06-qinren.json",
        "07-yulixuewen.json",
    ],
}


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)


def clean_dir(path):
    if os.path.isdir(path):
        for f in glob.glob(os.path.join(path, "*.json")):
            os.remove(f)


try:
    from pypinyin import lazy_pinyin, Style
    _HAS_PY = True
except Exception:  # 没装 pypinyin 也能生成，只是没有拼音
    _HAS_PY = False


# 多音字校正：按「词 + 该读的字 + 正确读音」覆盖自动注音（弟子规通行读法）
PY_FIX = [
    ("首孝弟", "弟", "tì"), ("擅为", "为", "wéi"), ("所好", "好", "hào"),
    ("使更", "更", "gēng"), ("号泣", "号", "háo"), ("勿见能", "见", "xiàn"),
    ("晨则省", "省", "xǐng"), ("朝起早", "朝", "zhāo"), ("子道亏", "子", "zǐ"),
    ("循分", "分", "fèn"), ("下称家", "称", "chèn"), ("最为丑", "为", "wéi"),
    ("及时还", "还", "huán"), ("未的", "的", "dì"), ("报恩长", "长", "cháng"),
    ("婢仆", "仆", "pú"), ("工夫到", "夫", "fū"), ("滞塞", "塞", "sè"),
    ("还原处", "还", "huán"), ("屏勿视", "屏", "bǐng"), ("丧三年", "丧", "sāng"),
    ("丧尽礼", "丧", "sāng"), ("尽礼", "尽", "jìn"), ("尽诚", "尽", "jìn"),
    ("即为偷", "为", "wéi"), ("信为先", "为", "wéi"),
    ("应乎中", "应", "yìng"), ("择邻处", "处", "chǔ"),
    ("奇对偶", "奇", "jī"), ("荷锄翁", "荷", "hè"), ("参商", "参", "shēn"),
    ("曾参得道", "曾", "zēng"), ("曾参得道", "参", "shēn"), ("早藉三迁", "藉", "jiè"),
]


def pinyin_of(text):
    """逐字注音：只给汉字出音节，顺序与原文里的汉字一一对应"""
    if not _HAS_PY:
        return []
    py = lazy_pinyin(text, style=Style.TONE, errors="ignore")
    cjk = [c for c in text if "\u4e00" <= c <= "\u9fff"]
    if len(py) != len(cjk):
        return py
    joined = "".join(cjk)
    for word, target, right in PY_FIX:
        start = 0
        while True:
            i = joined.find(word, start)
            if i < 0:
                break
            k = i + word.index(target)
            py[k] = right
            start = i + len(word)
    return py


def brief(text, n=26):
    return text[:n] + ("…" if len(text) > n else "")


def build_book(spec, books_meta):
    """生成一本书的完整数据目录，返回 (meta, 条目数, 章节数)"""
    source = os.path.join(SRC, spec["chapters"][0]) if False else None  # 占位，下方按需读
    src_dir = os.path.join(SRC, spec["id"])
    files = spec["chapters"] if os.path.isdir(src_dir) is False else sorted(
        os.listdir(src_dir)
    )
    files = [f for f in files if f.endswith(".json")]

    book_out = os.path.join(OUT, spec["id"])
    clean_dir(os.path.join(book_out, "items"))
    clean_dir(os.path.join(book_out, "chapters"))

    chapters = []
    items = []
    no = 0
    for fname in files:
        ch = load(os.path.join(src_dir, fname) if os.path.isdir(src_dir) else os.path.join(SRC, fname))
        ch_items = []
        for it in ch["items"]:
            no += 1
            full = {
                "no": no,
                "book": spec["id"],
                "chapterId": ch["id"],
                "chapterTitle": ch["title"],
                "text": it["text"],
                "plain": it["plain"],
                "talk": it.get("talk", ""),
                "notes": it.get("notes", ""),
                "py": pinyin_of(it["text"]),
            }
            items.append(full)
            ch_items.append({"no": no, "text": it["text"], "brief": brief(it["plain"])})
        chapters.append(
            {
                "id": ch["id"],
                "title": ch["title"],
                "subtitle": ch.get("subtitle", ""),
                "count": len(ch_items),
                "items": ch_items,
            }
        )

    # 单条（详情页一次取一条）
    for it in items:
        dump(os.path.join(book_out, "items", f"{it['no']}.json"), it)

    # 单章节（清单页滚到哪加载哪）
    for ch in chapters:
        dump(os.path.join(book_out, "chapters", f"{ch['id']}.json"), ch)

    # 目录（只有章名与条数）
    index = {
        "id": spec["id"],
        "title": spec["title"],
        "total": len(items),
        "chars": sum(len(re.sub(r"\s", "", it["text"])) for it in items),
        "chapters": [
            {"id": c["id"], "title": c["title"], "subtitle": c["subtitle"], "count": c["count"]}
            for c in chapters
        ],
    }
    dump(os.path.join(book_out, "index.json"), index)

    # 精讲资料：与正文、计划分开存放（build/source/guides/<book>.json → data/<book>/guide.json）
    guide_src = os.path.join(SRC, "guides", f"{spec['id']}.json")
    if os.path.isfile(guide_src):
        dump(os.path.join(book_out, "guide.json"), load(guide_src))

    # 读计划（构建期就排好：一周一节，周一到周五分段，前两天多一条）
    def split_days(start, count):
        n = min(5, count)
        base, rem = divmod(count, n)
        days, cur = [], start
        for i in range(n):
            take = base + (1 if i < rem else 0)
            days.append({"day": i + 1, "from": cur, "to": cur + take - 1, "n": take})
            cur += take
        return days

    start_no = 1
    weeks = []
    blocks = 0
    for idx_ch, ch in enumerate(chapters, start=1):
        days = split_days(start_no, ch["count"])
        start_no += ch["count"]
        blocks += len(days)
        weeks.append({
            "week": idx_ch,
            "chapterId": ch["id"],
            "chapterTitle": ch["title"],
            "chapterSubtitle": ch["subtitle"],
            "count": ch["count"],
            "days": days,
        })
    dump(os.path.join(book_out, "plan.json"), {
        "book": spec["id"],
        "title": spec["title"],
        "total": len(items),
        "weeks": len(weeks),
        "blocks": blocks,
        "perDay": "2–4 条，十来分钟",
        "list": weeks,
    })

    # 这本书的 meta
    meta = next((b for b in books_meta if b["id"] == spec["id"]), None)
    if meta is None:
        meta = {"id": spec["id"], "title": spec["title"], "status": "planned"}
    meta = dict(meta)
    meta.update({"total": len(items), "chapters": len(chapters), "chars": index["chars"]})
    dump(os.path.join(book_out, "meta.json"), meta)
    return meta, len(items), len(chapters)


def main():
    site_meta = load(os.path.join(SRC, "books.json"))
    site = site_meta["site"]
    books_meta = site_meta["books"]

    # 逐本生成：弟子规原稿在 build/source 根下，其余书各有一个同名子目录
    items_total = 0
    chap_total = 0
    built = []
    built_map = {}
    for b in books_meta:
        src_dir = os.path.join(SRC, b["id"])
        has_root_src = b["id"] == "dizigui"
        if not (has_root_src or os.path.isdir(src_dir)):
            continue
        spec = DIZIGUI if b["id"] == "dizigui" else {"id": b["id"], "title": b["title"]}
        _meta, n_items, n_chaps = build_book(spec, books_meta)
        built.append((b["title"], b["id"], n_items, n_chaps))
        built_map[b["id"]] = (n_items, n_chaps)
        if b["id"] == "dizigui":
            items, chapters = n_items, n_chaps
        else:
            items_total += n_items
            chap_total += n_chaps

    groups = site_meta.get("groups", [])
    shelf = []
    for b in books_meta:
        if b["id"] in built_map:
            b = dict(b)
            b.update({"total": built_map[b["id"]][0], "chapters": built_map[b["id"]][1]})
        # 筹备中的书也各自有 meta.json（只缺 chapter / items）
        if b["id"] not in ("dizigui",) and b["status"] != "online":
            dump(os.path.join(OUT, b["id"], "meta.json"), b)
        shelf.append(
            {
                "id": b["id"],
                "title": b["title"],
                "subtitle": b.get("subtitle", ""),
                "status": b["status"],
                "group": b.get("group", ""),
                "era": b.get("era", ""),
                "ageHint": b.get("ageHint", ""),
                "intro": b.get("intro", ""),
                "promise": b.get("promise", ""),
                "track": b.get("track", ""),
                "level": b.get("level", 0),
                "src": b.get("src", []),
                "total": b.get("total", 0),
                "chapters": b.get("chapters", 0),
                "seq": b.get("seq", 0),
                "processedAt": b.get("processedAt", ""),
            }
        )

    dump(os.path.join(OUT, "shelf.json"), shelf)

    # 批次进度：按清单顺序排，已上线的记处理时间，排队的按每天 5 本估算下一次预计时间
    DAILY = 5
    RUN_TIME = "21:40"
    today = datetime.now().date()
    queue = 0
    progress_items = []
    for b in sorted(shelf, key=lambda x: x["seq"]):
        online = b["status"] == "online"
        plan_at = ""
        if not online:
            queue += 1
            day_offset = (queue - 1) // DAILY + 1
            plan_at = (today + timedelta(days=day_offset)).strftime("%Y-%m-%d") + " " + RUN_TIME
        progress_items.append({
            "seq": b["seq"],
            "id": b["id"],
            "title": b["title"],
            "status": b["status"],
            "group": b.get("group", ""),
            "total": b.get("total", 0),
            "chapters": b.get("chapters", 0),
            "processedAt": b.get("processedAt", ""),
            "planAt": plan_at,
        })
    progress = {
        "schedule": {"daily": DAILY, "time": RUN_TIME, "tz": "Asia/Shanghai",
                     "note": "每天 21:40 处理一批，每批 5 本，按清单顺序；预计时间为估算，实际以上线为准。"},
        "updated": today.strftime("%Y-%m-%d"),
        "items": progress_items,
    }
    dump(os.path.join(OUT, "progress.json"), progress)

    meta = dict(site)
    meta["groups"] = groups
    meta["stats"] = {
        "books": len(books_meta),
        "online": sum(1 for b in books_meta if b["status"] == "online"),
        "planned": sum(1 for b in books_meta if b["status"] == "planned"),
        "items": items + items_total,
    }
    dump(os.path.join(OUT, "meta.json"), meta)

    print(f"生成完成：{len(books_meta)} 本书目，{chapters + chap_total} 节，{items + items_total} 条")
    for title, bid, ni, nc in built:
        print(f"  {title}：{ni} 条 / {nc} 节，数据在 data/{bid}/")


if __name__ == "__main__":
    main()
