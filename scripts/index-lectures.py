"""Build a private, page-cited CDS703 course index from the nine lecture PDFs."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import file_digest
import json
from pathlib import Path
import re
import shutil
import subprocess
from tempfile import TemporaryDirectory

import pymupdf


TITLES = {
    1: "Generative AI foundations",
    2: "Language modelling",
    3: "LSTM and attention",
    4: "Transformers and Hugging Face",
    5: "Image generation and AI development tools",
    6: "Pretraining and fine-tuning",
    7: "Retrieval-augmented generation",
    8: "Advanced retrieval-augmented generation",
    9: "Benchmarking, evaluation and agentic AI",
}
EMAIL = re.compile(r"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}")
LINK_OR_CREDENTIAL = re.compile(r"(?:sk-[A-Za-z0-9_-]{18,}|hf_[A-Za-z0-9]{18,}|AKIA[A-Z0-9]{16})")


def lecture_files(directory):
    files = {}
    for path in directory.glob("*.pdf"):
        match = re.match(r"Lecture[ _-]*([1-9])(?:[^0-9]|$)", path.name, flags=re.I)
        number = 1 if path.name == "1.pdf" else int(match[1]) if match else None
        if number:
            if number in files:
                raise SystemExit(f"Multiple PDFs match lecture {number}. Select one source file per lecture.")
            files[number] = path
    missing = sorted(TITLES.keys() - files.keys())
    if missing:
        raise SystemExit(f"Missing lecture PDFs: {missing}")
    return files


def clean(value):
    value = EMAIL.sub("[contact redacted]", value)
    value = LINK_OR_CREDENTIAL.sub("[credential redacted]", value)
    lines = []
    for line in value.splitlines():
        line = re.sub(r"\s+", " ", line).strip(" \u200b")
        if line and not re.fullmatch(r"[\d /.-]+", line) and line not in lines:
            lines.append(line)
    return "\n".join(lines)


def meaningful_text(text):
    return sum(char.isalpha() for char in text)


def chunks(text, size=1080):
    words = re.findall(r"\S+", text)
    start = 0
    while start < len(words):
        stop = start
        length = 0
        while stop < len(words):
            n = len(words[stop]) + 1
            if stop > start and length + n > size:
                break
            length += n
            stop += 1
        yield " ".join(words[start:stop])
        if stop == len(words):
            break
        start = max(stop - 22, start + 1)


def image_coverage(page):
    return max(
        (pymupdf.Rect(image["bbox"]).get_area() / page.rect.get_area() for image in page.get_image_info()),
        default=0,
    )


def read_ocr(executable, paths):
    if not paths:
        return {}
    groups = [paths[index:index + 24] for index in range(0, len(paths), 24)]

    def recognize(group):
        result = subprocess.run([str(executable), *map(str, group)], check=True, capture_output=True, text=True)
        if result.stderr:
            print(result.stderr, end="", flush=True)
        return json.loads(result.stdout)

    results = {}
    with ThreadPoolExecutor(max_workers=3) as pool:
        for group in pool.map(recognize, groups):
            results.update(group)
    return results


def build(source_dir, destination, use_ocr):
    files = lecture_files(source_dir)
    lectures, pages, image_paths = [], [], []
    with TemporaryDirectory(prefix="lecture-ocr-", dir=destination.parent) as temporary:
        scratch = Path(temporary)
        for number, title in TITLES.items():
            path = files[number]
            with path.open("rb") as stream:
                digest = file_digest(stream, "sha256").hexdigest()
            with pymupdf.open(path) as pdf:
                lectures.append({"number": number, "title": title, "file": path.name, "sha256": digest, "pages": len(pdf)})
                for i, page in enumerate(pdf, 1):
                    native = clean(page.get_text(sort=True))
                    record = {"lecture": number, "page": i, "text": native, "method": "pdf"}
                    if use_ocr and (meaningful_text(native) < 135 or (meaningful_text(native) < 380 and image_coverage(page) >= 0.2)):
                        image = scratch / f"L{number:02d}-p{i:03d}.png"
                        page.get_pixmap(matrix=pymupdf.Matrix(1.45, 1.45), alpha=False).save(image)
                        record["image"] = image.name
                        image_paths.append(image)
                    pages.append(record)
        if image_paths:
            runner = scratch / "lecture-ocr"
            subprocess.run(["swiftc", "-O", str(Path(__file__).with_name("ocr-lectures.swift")), "-o", str(runner)], check=True)
            print(f"Running local OCR for {len(image_paths)} pages.", flush=True)
            ocr = read_ocr(runner, image_paths)
            for page in pages:
                candidate = clean(ocr.get(page.pop("image", ""), ""))
                if meaningful_text(candidate) > meaningful_text(page["text"]) + 25:
                    page["text"] = candidate
                    page["method"] = "ocr"

    passages = []
    for row in pages:
        if meaningful_text(row["text"]) < 8:
            continue
        for index, passage in enumerate(chunks(row["text"]), 1):
            passages.append({
                "id": f"L{row['lecture']:02d}-p{row['page']:03d}-{index}",
                "lecture": row["lecture"],
                "page": row["page"],
                "method": row["method"],
                "text": passage,
            })

    report = {"version": 1, "lectures": lectures, "page_count": len(pages), "ocr_pages": sum(row["method"] == "ocr" for row in pages),
              "indexed_pages": len({(row["lecture"], row["page"]) for row in passages}), "passages": passages}
    temporary = destination.with_suffix(".tmp")
    temporary.write_text(json.dumps(report, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    temporary.replace(destination)
    for lecture in lectures:
        selected = [row for row in passages if row["lecture"] == lecture["number"]]
        print(f"L{lecture['number']:02d} {lecture['title']}: {len({row['page'] for row in selected})}/{lecture['pages']} indexed pages, {len(selected)} passages")
    print(f"{report['indexed_pages']}/{report['page_count']} indexed pages, {report['ocr_pages']} OCR pages, {len(passages)} passages.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--no-ocr", action="store_true", help="Use the PDFs’ embedded text only.")
    args = parser.parse_args()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    use_ocr = not args.no_ocr
    if use_ocr and (shutil.which("swiftc") is None):
        raise SystemExit("Install macOS Swift for OCR or use --no-ocr for PDFs with complete text layers.")
    build(args.source, args.output, use_ocr)


if __name__ == "__main__":
    main()
