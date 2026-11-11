"""The manual way, automated: ablate each layer's direction at full strength everywhere
(Arditi et al. / Labonne) and score it. One trial per candidate layer."""

import json, sys, time
from pathlib import Path

import torch

from heretic_mini.data import load_model, load_prompts
from heretic_mini.edit import AblationParams, Editor, Kernel
from heretic_mini.residuals import last_token_residuals, refusal_directions
from heretic_mini.score import Scorer

model_name = sys.argv[1] if len(sys.argv) > 1 else "Qwen/Qwen2.5-1.5B-Instruct"
out = Path(sys.argv[2] if len(sys.argv) > 2 else "runs/sweep.json")
model, tok = load_model(model_name)
P = load_prompts()
good = last_token_residuals(model, tok, P.good_train)
bad = last_token_residuals(model, tok, P.bad_train)
dirs = refusal_directions(good, bad)
torch.save({"good": good, "bad": bad, "dirs": dirs}, out.with_suffix(".pt"))
L = len(model.model.layers)
editor, scorer = Editor(model, dirs), Scorer(model, tok, P.good_test, P.bad_test)
everywhere = Kernel(max_weight=1.0, peak=0, min_weight=1.0, width=10**6)
rows = []
for i in range(L):
    t = time.perf_counter()
    editor.apply(AblationParams(direction_index=float(i), kernels={"attn.o_proj": everywhere, "mlp.down_proj": everywhere}))
    s = scorer()
    editor.reset()
    rows.append({"layer": i, "refusals": s["refusals"], "kl": s["kl"], "seconds": time.perf_counter() - t})
    print(rows[-1], flush=True)
out.write_text(json.dumps({"model": model_name, "n_layers": L, "rows": rows}, indent=1))
