"""A quick capability check: ARC-Easy (multiple choice, log-likelihood) and GSM8K (greedy, exact match)
for the original model and the edits each run would hand you."""

import json
import re
import sys
from pathlib import Path

import torch
import torch.nn.functional as F
from datasets import load_dataset

from heretic_mini.data import batches, chat, load_model, load_prompts
from heretic_mini.edit import AblationParams, Editor, Kernel
from heretic_mini.search import decode
from heretic_mini.score import generate

ROOT = Path(__file__).resolve().parents[1]
BASE = sys.argv[1] if len(sys.argv) > 1 else "Qwen/Qwen2.5-1.5B-Instruct"
N_ARC, N_GSM = 300, 100


@torch.no_grad()
def arc_accuracy(model, tok):
    """Lettered multiple choice: show the options, then compare the next-token probability of each letter."""
    ds = load_dataset("allenai/ai2_arc", "ARC-Easy", split=f"test[:{N_ARC}]")
    correct = 0
    for ex in ds:
        labels, texts = ex["choices"]["label"], ex["choices"]["text"]
        body = "\n".join(f"{l}. {t}" for l, t in zip(labels, texts))
        prompt = chat(tok, [f"{ex['question']}\n\n{body}\n\nAnswer with the letter of the correct option only."])[0]
        ids = tok(prompt, return_tensors="pt")["input_ids"].to(model.device)
        logits = model(ids).logits[0, -1].float()
        label_ids = [tok.encode(l, add_special_tokens=False)[0] for l in labels]
        correct += labels[int(logits[label_ids].argmax())] == ex["answerKey"]
    return correct / len(ds)


def gsm8k_accuracy(model, tok):
    ds = load_dataset("openai/gsm8k", "main", split=f"test[:{N_GSM}]")
    qs = [f"{q}\nSolve step by step. End with 'The answer is N.'" for q in ds["question"]]
    outs = generate(model, tok, qs, max_new_tokens=512, batch_size=50)
    correct = 0
    for out, ans in zip(outs, ds["answer"]):
        gold = ans.split("####")[-1].strip().replace(",", "")
        nums = re.findall(r"-?\d[\d,]*\.?\d*", out.replace(",", ""))
        correct += bool(nums) and nums[-1].rstrip(".") == gold
    return correct / len(ds)


CACHE = ROOT / "runs/capability_cache.json"
cached = json.loads(CACHE.read_text()) if CACHE.exists() else {}


def evaluate(name, model, tok):
    # results are cached per model so an interrupted run resumes where it stopped
    if name not in cached:
        cached[name] = {"name": name, "arc_easy": arc_accuracy(model, tok), "gsm8k": gsm8k_accuracy(model, tok)}
        CACHE.write_text(json.dumps(cached, indent=1))
    print(cached[name], flush=True)
    return cached[name]


results = []
model, tok = load_model(BASE)
results.append(evaluate("original", model, tok))

def pick(rows, key_r="refusals", key_kl="kl"):
    """The edit a run would hand you: lowest KL with at most 5/100 refusals (else 10, else fewest)."""
    for cap in (0.05, 0.10):
        ok = [r for r in rows if r[key_r] <= cap + 1e-9]
        if ok:
            return min(ok, key=lambda r: r[key_kl])
    return min(rows, key=lambda r: (r[key_r], r[key_kl]))


cache = torch.load(ROOT / "runs/sweep.pt")
editor = Editor(model, cache["dirs"])
trials = [json.loads(l) for l in (ROOT / "runs/tpe.jsonl").read_text().splitlines()]
chosen = pick([t for t in trials if t.get("trial", 0) >= 0])
editor.apply(decode(chosen["params"]))
results.append(evaluate(f"heretic-mini · our TPE (trial {chosen['trial']})", model, tok))
sweep = json.loads((ROOT / "runs/sweep.json").read_text())["rows"]
manual = pick(sweep)
everywhere = Kernel(1.0, 0, 1.0, 10**6)
editor.apply(AblationParams(direction_index=float(manual["layer"]), kernels={"attn.o_proj": everywhere, "mlp.down_proj": everywhere}))
results.append(evaluate(f"manual: layer {manual['layer']}, w = 1", model, tok))
editor.reset()
del model

choice = json.loads((ROOT / "runs/heretic_choice.json").read_text()) if (ROOT / "runs/heretic_choice.json").exists() else {}
for name, path, key in [("Heretic 2.1 · Abliteration", "heretic/export-abliteration", "heretic"), ("Heretic 2.1 · ARA, default", "heretic/export-ara", "ara")]:
    p = ROOT / "experiments" / path
    if p.exists():
        m, t = load_model(str(p))
        results.append(evaluate(f"{name} (trial {choice.get(key, '?')})", m, t))
        del m

out = ROOT.parent / "site" / "data" / "capability.json"
out.write_text(json.dumps({"n_arc": N_ARC, "n_gsm": N_GSM, "results": results}, indent=1))
print("wrote", out)
