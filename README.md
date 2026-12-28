# 陪读小书房

每晚十分钟的国学陪读站。纯前端静态站，页面与数据分离：清单式阅读，每条可看、可听。

线上地址：https://larkerdev.github.io/peidu-study/

- 第一期《弟子规》：8 节 90 条，原文（可开拼音）+ 白话 + 「今晚可以聊」
- 第二期《三字经》：上篇 3 节 18 条已上线，中篇（经史）与下篇（历史）待补
- 后面排队：百家姓、千字文、声律启蒙、论语选读、诗经选读、唐诗选读
- 再往后：四大名著选读（西游记 / 三国演义 / 水浒传 / 红楼梦，一段一个完整故事）

## 目录

项目根目录就是站点根目录（GitHub Pages 直接对外），不套 `dist/` 子层。

```
陪读网站/
├── index.html / shelf.html / reading.html / plan.html / guide.html / about.html   站点页面
├── book.html / read.html            清单页 / 正文页（?book=&no=）
├── assets/          style.css + app.js（数据层）+ home/book/read.js
├── data/            站点唯一内容源（构建产物，不手改）
│   ├── meta.json                     站名、简介、统计（首页）
│   ├── shelf.json                    书架总览，只有概要（首页）
│   └── <book>/                       一本书一个子目录，三个平面各自独立成文件
│       ├── meta.json                 这本书的详情
│       ├── index.json                章节目录（章名 + 条数）
│       ├── chapters/<ch>.json        正文平面：单章节条目摘要，滚到才加载
│       ├── items/<no>.json           正文平面：单条完整内容（含 py 拼音数组）
│       ├── plan.json                 计划平面：周次 / 每天读哪几条（构建期排好）
│       └── guide.json                精讲平面：成书背景 + 逐节要点与家长提示
├── build/
│   ├── source/      内容原稿（人写的地方）
│   │   ├── books.json               书目清单与分类
│   │   ├── <book>/<nn>-<ch>.json    正文原稿：一本书一个目录，一节一个文件
│   │   └── guides/<book>.json       精讲原稿（与正文分开写、分开改）
│   └── make_data.py 原稿 → data/
└── docs/            使用说明 / 需求文档 / 架构设计 / 创作记录
```

## 加内容

1. 改 `build/source/`（新书另起子目录，每节一个 JSON，格式照抄弟子规）；
2. `python3 build/make_data.py`；
3. 推送 `main`，Pages 自动重建。

页面代码不用改：首页多一张卡片，清单与详情按 `?book=` 参数自动工作。

## 本地预览

数据走 `fetch`，直接双击 HTML 会被浏览器拦，需要起静态服务：

```bash
python3 -m http.server 8099   # 在本目录执行
# 打开 http://127.0.0.1:8099
```

## 三条硬规则

- 纯前端：无后端、无数据库、无账号、无统计。
- 页面与数据分离：HTML 不内联任何内容，全部从 `data/*.json` 读取。
- 全部相对路径、不写死域名：可挂在子路径，也可整块搬到自有域名。

## 交互要点

- 朗读：详情页右下角圆按钮，浏览器 `speechSynthesis`，按「原文 → 白话 → 今晚可以聊」连读，读完自动下一则；小圆按钮切语速 0.8×–1.4×。
- 已读：`localStorage`，键 `peidu.read.<book>`；不上传，清缓存即清零。
- 详细设计与扩展方式见 `docs/架构设计.md`。

## 加内容

一本书一个原稿目录：`build/source/<book-id>/*.json`（一个文件一节，字段 `id / title / subtitle / items[{text, plain, talk, notes}]`，text 用全角空格断句）。加好文件后跑 `python3 build/make_data.py`，数据会生成到 `data/<book-id>/`，并在 `shelf.json` 里出现；书目本身写在 `build/source/books.json`（含 status、group、level 等）。

## 拼音

原文拼音不手写：`python3 build/make_data.py` 会用 `pypinyin` 自动给每条原文逐字注音，写进 `data/<book>/items/<no>.json` 的 `py`。多音字在 `build/make_data.py` 顶部的 `PY_FIX` 表里校正（按「词 + 字 + 读音」）。没安装 pypinyin 也能构建，只是没有拼音。
