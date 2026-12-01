import hashlib
import json
import pathlib
import sys
import zipfile


def json_bytes(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode()


archive, output, *variants = sys.argv[1:]
with zipfile.ZipFile(archive) as source:
    originals = {name: source.read(name) for name in source.namelist()}

for variant in variants:
    members = originals.copy()
    manifest = json.loads(members.pop("manifest.json"))
    questions = [json.loads(line) for line in members["data/questions.jsonl"].splitlines()]
    revision = questions[0]["content"]["revision"]
    score = revision["original_score"]
    pdf = next(record["path"] for record in manifest["files"] if record["role"] == "pdf")
    image = next(record["path"] for record in manifest["files"] if record["role"] == "image")
    if variant == "wrong-protocol":
        manifest["protocol_version"] = 3
    elif variant == "wrong-schema":
        manifest["db_schema"] = 9
    elif variant == "precision":
        score["score_units"] = 750.1
    elif variant == "historical":
        revision["original_score"] = {"state": "historical_placeholder", "stored_points": 0, "evidence": score["evidence"]}
    elif variant == "wrong-source":
        questions[4]["content"] = questions[0]["content"]
    elif variant == "missing-pdf":
        del members[pdf]
        manifest["files"] = [record for record in manifest["files"] if record["path"] != pdf]
        manifest["counts"]["pdfs"] = 0
    elif variant == "pdf-hash":
        members[pdf] = b"x" * len(members[pdf])
    elif variant == "snapshot":
        questions[0]["content"]["source_snapshot"][0]["occurrences"][0]["region"]["rect"] = [0.2, 0.2, 0.3, 0.3]
    elif variant == "missing-image":
        del members[image]
        manifest["files"] = [record for record in manifest["files"] if record["path"] != image]
        manifest["counts"]["images"] = 0
    elif variant == "duplicate":
        questions.append(questions[0])
        manifest["counts"]["questions"] += 1
    elif variant == "personal-scope":
        questions[0]["scope"] = "user"
    else:
        raise ValueError(variant)
    members["data/questions.jsonl"] = b"".join(json_bytes(question) + b"\n" for question in questions)
    for record in manifest["files"]:
        data = members[record["path"]]
        if variant != "pdf-hash" or record["path"] != pdf:
            record.update(bytes=len(data), sha256=hashlib.sha256(data).hexdigest())
    with zipfile.ZipFile(pathlib.Path(output) / (variant + ".studyzip"), "w") as target:
        target.writestr("manifest.json", json_bytes(manifest))
        for name, body in members.items():
            target.writestr(name, body)
