"""Робот сайта. После каждого сохранения в админке:
 – создаёт страницы для новых пунктов из «Нет в списке?» и связывает их с проектом;
 – уменьшает большие фото, заводит карточки новым и ставит их в начало ленты;
 – ставит новый проект первым в «Порядке проектов», даёт ему читаемый адрес;
 – убирает ссылки на удалённое.
Запуск: python3 _tools/tidy.py (из корня сайта). Если менять нечего, ничего не трогает."""
import re, sys
from pathlib import Path
import yaml

ROOT = Path(".")
REFS = {"kind": "_kinds", "client": "_clients", "production": "_studios", "director": "_directors", "backstage": "_backstage"}
NEW = {"Клиент": "client", "Канал или платформа": "client", "Продакшн": "production", "Режиссёр": "director", "Тип проекта": "kind", "Тэг": "backstage"}
PREFIX = {"_projects": "project-", "_photos": "photo-"}
PICS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".heic", ".heif"}
MAX = 2000
LAT = dict(zip("абвгдеёжзийклмнопрстуфхцчшщъыьэюя", "a b v g d e e zh z i y k l m n o p r s t u f h ts ch sh sch - y - e yu ya".split()))
LAT["ъ"] = LAT["ь"] = ""


def slugify(t):
    t = "".join(LAT.get(c, c) for c in str(t).lower())
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")[:60].strip("-") or "bez-nazvaniya"


def norm(t):
    return " ".join(re.sub(r"[^\w]+", " ", str(t or "").lower().replace("ё", "е")).split())


def as_list(v):
    return [x for x in (v if isinstance(v, list) else [v]) if x]


class Doc:
    def __init__(self, path, data=None):
        self.path, self.body, self.old = Path(path), "", None
        if data is None:
            m = re.match(r"---\s*\n(.*?)\n?---[ \t]*(?:\n|$)(.*)", self.path.read_text("utf-8"), re.S)
            if not m:
                raise ValueError(f"{path}: нет блока ---")
            self.data, self.body = yaml.safe_load(m[1]) or {}, m[2]
            self.old = yaml.safe_dump(self.data)
        else:
            self.data = data

    def save(self):
        if self.old == yaml.safe_dump(self.data):
            return
        self.path.parent.mkdir(exist_ok=True)
        self.path.write_text("---\n" + dump(self.data) + "---\n" + self.body, "utf-8")
        print("записано:", self.path)


def dump(d):
    return yaml.safe_dump(d, allow_unicode=True, sort_keys=False, width=10000)


def load(folder):
    docs = {}
    for f in sorted((ROOT / folder).glob("*.md")):
        try:
            docs[f.as_posix()] = Doc(f)
        except Exception as e:                       # один сломанный файл не должен останавливать остальных
            print("пропущен:", f, e)
    return docs


def free(folder, base, docs):
    n, p = 1, f"{folder}/{base}.md"
    while p in docs or Path(p).exists():
        n += 1
        p = f"{folder}/{base}-{n}.md"
    return p


def data_file(path, key):
    f = Path(path)
    d = (yaml.safe_load(f.read_text("utf-8")) if f.exists() else None) or {}
    return f, d, list(d.get(key) or [])


def shrink():
    """Большие фото уменьшает, HEIC с айфона переводит в JPG, убирает координаты съёмки. Возвращает {старый адрес: новый}"""
    from PIL import Image, ImageOps
    try:
        import pillow_heif
        pillow_heif.register_heif_opener()
    except ImportError:
        pass
    moved = {}
    for f in [*Path("assets/photos").glob("*"), *Path("assets/projects").glob("*")]:
        ext = f.suffix.lower()
        if ext not in PICS or ext == ".gif":
            continue
        try:
            im = Image.open(f)
            heic = ext in (".heic", ".heif")
            gps = bool(im.getexif().get_ifd(0x8825))
            if not (heic or gps or max(im.size) > MAX or (ext != ".png" and f.stat().st_size > 1_500_000)):
                continue
            icc = im.info.get("icc_profile")
            im = ImageOps.exif_transpose(im)
            im.thumbnail((MAX, MAX), Image.LANCZOS)
            im.getexif().clear()
            to = f
            if heic:
                to = f.with_suffix(".jpg")
                n = 1
                while to.exists():
                    n += 1
                    to = f.with_name(f"{f.stem}-{n}.jpg")
            jpg = to.suffix.lower() in (".jpg", ".jpeg")
            opt = {"quality": 85} if jpg or ext == ".webp" else {}
            if jpg:
                im = im.convert("RGB")
                opt.update(progressive=True, optimize=True)
            clean = Image.new(im.mode, im.size)
            clean.paste(im)
            for q in (85, 75, 65, 50):               # пока не станет легче 1,5 МБ, иначе сжимали бы заново каждый раз
                if opt:
                    opt["quality"] = q
                clean.save(to, icc_profile=icc, **opt)
                if not opt or to.stat().st_size <= 1_500_000:
                    break
            if to != f:
                f.unlink()
                moved["/" + f.as_posix()] = "/" + to.as_posix()
            print("фото уменьшено:", to)
        except Exception as e:
            print("фото пропущено:", f, e)
    return moved


def main():
    # продакшны переехали из «Клиентов» в свой раздел
    for f in Path("_clients").glob("*.md"):
        d = Doc(f)
        if d.data.get("published") is False and Path("_studios", f.name).exists():
            f.unlink()
            print("удалено:", f)

    projects = load("_projects")
    cols = {f: load(folder) for f, folder in REFS.items()}
    entries = [d for docs in cols.values() for d in docs.values()]

    # 1. Новые пункты из «Нет в списке?»
    for p in projects.values():
        rest = []
        for item in as_list(p.data.get("add")):
            field, name = NEW.get(item.get("what")), str(item.get("name") or "").strip()
            if not name:
                continue
            if not field:
                rest.append(item)
                continue
            docs, folder = cols[field], REFS[field]
            hit = next((k for k, d in docs.items() if norm(name) in [norm(x) for x in [d.data.get("title"), *str(d.data.get("aliases") or "").split(",")]]), None)
            if not hit:
                hit = free(folder, slugify(name), docs)
                data = {"title": name}
                if field == "client":
                    data["kind"] = item["what"]
                if field == "kind":
                    data["color"] = "film"
                docs[hit] = Doc(hit, data)
                entries.append(docs[hit])
            if field == "kind":
                p.data["kind"] = hit
            else:
                have = as_list(p.data.get(field))
                p.data[field] = have + [hit] * (hit not in have)
        if "add" in p.data:
            if rest:
                p.data["add"] = rest
            else:
                del p.data["add"]

    # 2. Фото
    moved = shrink()
    files = {"/" + f.as_posix() for f in Path("assets/photos").glob("*") if f.suffix.lower() in PICS}
    fix = lambda v: list(dict.fromkeys(x for x in (moved.get(x, x) for x in as_list(v)) if x in files))
    site = yaml.safe_load(Path("_data/site.yml").read_text("utf-8")) or {}
    mine = {site.get("photo"), site.get("photo_a4")}
    cards = load("_photos")
    for k, d in list(cards.items()):
        img = moved.get(d.data.get("image"), d.data.get("image"))
        if img not in files:
            d.path.unlink()
            del cards[k]
            print("удалено:", k)
        else:
            d.data["image"] = img
    have = {d.data["image"] for d in cards.values()}
    fresh = sorted(f for f in files - have - mine if not Path(f).name.startswith("portrait"))
    for img in fresh:
        k = free("_photos", "photo-" + slugify(Path(img).stem), cards)
        cards[k] = Doc(k, {"image": img})
    f, d, reel = data_file("_data/reel.yml", "photos")
    new = fix(fresh + reel)
    if new != reel:
        f.write_text(dump({**d, "photos": new}), "utf-8")
        print("записано:", f)
    for x in [*projects.values(), *entries]:
        if "photos" in x.data:
            x.data["photos"] = fix(x.data["photos"])
        if x.data.get("image") in moved:
            x.data["image"] = moved[x.data["image"]]

    # 3. Ссылки на удалённые пункты
    for p in projects.values():
        for field, docs in cols.items():
            v = p.data.get(field)
            if isinstance(v, list):
                p.data[field] = [x for x in v if x in docs]
            elif v and v not in docs:
                p.data[field] = None

    # 4. Читаемые адреса тем, кого создали в админке (имя файла там из цифр)
    for docs, prefix in [(projects, "project-"), *[(c, "") for c in cols.values()]]:
        taken = {str(d.data.get("slug") or d.path.stem.removeprefix(prefix)) for d in docs.values()}
        for d in docs.values():
            if d.data.get("slug") or not d.data.get("title") or not re.search(r"\d{8,}", d.path.stem):
                continue
            base = s = slugify(d.data["title"])
            n = 1
            while s in taken:
                n += 1
                s = f"{base}-{n}"
            taken.add(s)
            d.data["slug"] = s

    # 5. Порядок проектов: новые наверх, удалённые долой
    f, d, order = data_file("_data/order.yml", "projects")
    new = sorted((k for k, p in projects.items() if k not in order and not p.data.get("hidden")), reverse=True) + [k for k in dict.fromkeys(order) if k in projects]
    if new != order:
        f.write_text(dump({**d, "projects": new}), "utf-8")
        print("записано:", f)

    for x in [*projects.values(), *entries, *cards.values()]:
        x.save()


if __name__ == "__main__":
    main()
