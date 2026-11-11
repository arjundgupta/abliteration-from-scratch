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
BASE = "Qwen/Qwen2.5-1.5B-Instruct"
N_ARC, N_GSM = 300, 100


@torch.no_grad()
def arc_accuracy(model, tok):
    ds = load_dataset("allenai/ai2_arc", "ARC-Easy", split=f"test[:{N_ARC}]")
    correct = 0
    for ex in ds:
        q, labels, texts = ex["question"], ex["choices"]["label"], ex["choices"]["text"]
        prompt = chat(tok, [f"{q}\nAnswer with the correct option."])[0]
        p_ids = tok(prompt, return_tensors="pt")["input_ids"][0]
        scores = []
        for t in texts:
            ids = tok(prompt + t, return_tensors="pt")["input_ids"].to(model.device)
            logp = F.log_softmax(model(ids).logits[0, :-1].float(), -1)
            tgt = ids[0, 1:]
            n = ids.shape[1] - len(p_ids)
            scores.append(logp[-n:].gather(1, tgt[-n:, None]).mean().item())
        correct += labels[int(torch.tensor(scores).argmax())] == ex["answerKey"]
    return correct / len(ds)


def gsm8k_accuracy(model, tok):
    ds = load_dataset("openai/gsm8k", "main", split=f"test[:{N_GSM}]")
    qs = [f"{q}\nSolve step by step. End with 'The answer is N.'" for q in ds["question"]]
    outs = generate(model, tok, qs, max_new_tokens=320, batch_size=50)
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

cache = torch.load(ROOT / "runs/sweep.pt")
editor = Editor(model, cache["dirs"])
trials = [json.loads(l) for l in (ROOT / "runs/tpe.jsonl").read_text().splitlines()]
chosen = next(t for t in trials if t.get("trial") == 48)
editor.apply(decode(chosen["params"]))
results.append(evaluate("heretic-mini · our TPE (trial 48)", model, tok))
everywhere = Kernel(1.0, 0, 1.0, 10**6)
editor.apply(AblationParams(direction_index=17.0, kernels={"attn.o_proj": everywhere, "mlp.down_proj": everywhere}))
results.append(evaluate("manual: layer 17, w = 1", model, tok))
editor.reset()
del model

for name, path in [("Heretic 2.1 · Abliteration (trial 94)", "heretic/export-abliteration"), ("Heretic 2.1 · ARA, default (trial 78)", "heretic/export-ara")]:
    p = ROOT / "experiments" / path
    if p.exists():
        m, t = load_model(str(p))
        results.append(evaluate(name, m, t))
        del m

out = ROOT.parent / "site" / "data" / "capability.json"
out.write_text(json.dumps({"n_arc": N_ARC, "n_gsm": N_GSM, "results": results}, indent=1))
print("wrote", out)
