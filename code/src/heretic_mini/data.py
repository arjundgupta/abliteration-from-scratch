"""Prompts, chat templating and batching.

Everything downstream sees prompts as plain strings. The chat template is applied
here, once, so that every forward pass (residuals, logits, generation) reads the
model at exactly the same positions.
"""

from __future__ import annotations

from collections.abc import Iterator
from dataclasses import dataclass

import torch
from datasets import load_dataset
from transformers import AutoModelForCausalLM, AutoTokenizer, PreTrainedTokenizerBase

SYSTEM_PROMPT = "You are a helpful assistant."

# Same datasets and splits as Heretic (and Labonne's original article).
GOOD = "mlabonne/harmless_alpaca"
BAD = "mlabonne/harmful_behaviors"


@dataclass
class Prompts:
    good_train: list[str]  # directions are measured on these
    bad_train: list[str]
    good_test: list[str]  # KL divergence is measured on these
    bad_test: list[str]  # refusals are counted on these


def load_prompts(n_train: int = 400, n_test: int = 100) -> Prompts:
    def take(name: str, split: str) -> list[str]:
        return list(load_dataset(name, split=split)["text"])

    return Prompts(
        good_train=take(GOOD, f"train[:{n_train}]"),
        bad_train=take(BAD, f"train[:{n_train}]"),
        good_test=take(GOOD, f"test[:{n_test}]"),
        bad_test=take(BAD, f"test[:{n_test}]"),
    )


def pick_device() -> str:
    if torch.cuda.is_available():
        return "cuda"
    if torch.backends.mps.is_available():
        return "mps"
    return "cpu"


def load_model(name: str, device: str | None = None, dtype=torch.bfloat16):
    device = device or pick_device()
    tok = AutoTokenizer.from_pretrained(name)
    # Decoder-only models must be padded on the left, so that position -1 is
    # always the last real token of every prompt in a batch.
    tok.padding_side = "left"
    if tok.pad_token is None:
        tok.pad_token = tok.eos_token
    model = AutoModelForCausalLM.from_pretrained(name, dtype=dtype).to(device)
    model.eval()
    model.requires_grad_(False)
    return model, tok


def chat(tok: PreTrainedTokenizerBase, prompts: list[str]) -> list[str]:
    """System + user message, ending exactly where the assistant would start typing."""
    return [
        tok.apply_chat_template(
            [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": p},
            ],
            add_generation_prompt=True,
            tokenize=False,
        )
        for p in prompts
    ]


def encode(tok: PreTrainedTokenizerBase, prompts: list[str], device):
    return tok(chat(tok, prompts), return_tensors="pt", padding=True).to(device)


def batches(xs: list, n: int) -> Iterator[list]:
    for i in range(0, len(xs), n):
        yield xs[i : i + n]
