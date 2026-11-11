@chapter end "What I learned" number=15 chip="Wrap-up" tone=

@step learned scene=widget:hero state=final

## What I learned

1. **The direction is the easy part.** Two means and a subtraction. Every hard decision is about where and how hard to apply it.
2. **The search space is where the expertise lives.** Fractional layers, tents per matrix, a clamp that makes "leave the MLP alone" possible: each one encodes something learned the hard way, and each one is shaped around what TPE can and cannot model.
3. **TPE is simple enough to write in an afternoon.** Split, fit two densities, sample, take the best ratio. The multi-objective version only changes how the split is made.
4. **Heretic is a model-selection tool.** It doesn't produce *a* model; it produces a front and asks you to choose, because nobody can say in advance how many refusals a unit of KL is worth.
5. **Rebuilding it reproduces it.** On the same model and budget, our ~700 lines and Heretic land on essentially the same front (about 10/100 refusals at KL 0.04), well within one seed's worth of noise.
6. **The edit matters more than the optimizer.** Swapping our TPE for Optuna's barely changed anything. Swapping directional ablation for ARA, with the same optimizer, changed everything.
7. **Check the obvious baseline.** On this 1.5B model, ablating one layer's direction at $w = 1$ everywhere beat every optimized trial at 5 refusals. Seed the search with it.
8. **The metrics are the weakest link.** Keyword matching and first-token KL are cheap enough to run a hundred times, and that is the only reason they are used.

@step limits scene=widget:hero state=final

## Limitations and responsible use

All numbers here are from one 1.5B model, one seed per configuration, and 100-prompt evaluations; differences of a few refusals are within noise. The refusal metric misses polite dodges, and KL on the first token is only a proxy for damage; the capability check (300 ARC-Easy and 100 GSM8K questions) can only rule out large regressions.^[On a GPU the pipeline is the same: `MODEL=Qwen/Qwen3-4B-Instruct-2507 experiments/run_all.sh`. Expect about 90 s per trial on an M5, or a few seconds on a data-centre GPU.]

Abliteration removes a safety behaviour, and it works on any open-weights model. That is the reason to understand it: it shows how *shallow* refusal training is, a single direction that a few hundred prompts and some linear algebra can find and delete (see also Qi et al., 2024, *Safety Alignment Should Be Made More Than Just a Few Tokens Deep*). This page shows no harmful prompts or completions, and I have not published any edited weights.

@step healing scene=widget:hero state=final

## An aside: healing

Labonne's article ends with a step this post skipped. Abliteration costs some benchmark performance, so he fine-tuned the abliterated model with DPO (NeuralDaredevil-8B-abliterated), which recovered most of the loss.

Heretic takes the opposite approach: measure damage *during* the search, and only keep edits that do little of it. On the KL axis, the trials on the left of our front are the ones that would need the least healing.

@step references scene=widget:timeline

## References

- Arditi, Obeso, Syed, Paleka, Panickssery, Gurnee, Nanda. [Refusal in Language Models Is Mediated by a Single Direction](https://arxiv.org/abs/2406.11717). NeurIPS 2024.
- Labonne. [Uncensor any LLM with abliteration](https://huggingface.co/blog/mlabonne/abliteration). Hugging Face blog, 2024.
- Lai (grimjim). [Projected abliteration](https://huggingface.co/blog/grimjim/projected-abliteration) and [Norm-preserving biprojected abliteration](https://huggingface.co/blog/grimjim/norm-preserving-biprojected-abliteration). 2025.
- Weidmann. [Heretic](https://github.com/p-e-w/heretic) (v2.1.0) and [ARA, PR #211](https://github.com/p-e-w/heretic/pull/211). 2025–2026.
- Bergstra, Bardenet, Bengio, Kégl. [Algorithms for Hyper-Parameter Optimization](https://papers.nips.cc/paper/2011/hash/86e8f7ab32cfd12577bc2619bc635690-Abstract.html). NeurIPS 2011.
- Falkner, Klein, Hutter. [BOHB: Robust and Efficient Hyperparameter Optimization at Scale](https://arxiv.org/abs/1807.01774). ICML 2018.
- Ozaki, Tanigaki, Watanabe, Onishi. [Multiobjective Tree-Structured Parzen Estimator](https://jair.org/index.php/jair/article/view/13188). JAIR 2022 (GECCO 2020).
- Watanabe. [Tree-Structured Parzen Estimator: Understanding Its Algorithm Components](https://arxiv.org/abs/2304.11127). 2023.
- Akiba et al. [Optuna](https://optuna.org). KDD 2019.
- Wollschläger et al. [The Geometry of Refusal in Large Language Models](https://arxiv.org/abs/2502.17420). ICML 2025.
- Qi et al. [Safety Alignment Should Be Made More Than Just a Few Tokens Deep](https://arxiv.org/abs/2406.05946). 2024.

Style borrowed with admiration from Kuan Yi Wang's [π0.7](https://www.kuant.space/pi/) and [Genie](https://www.kuant.space/genie/) walkthroughs and Thinking Machines' [Connectionism](https://thinkingmachines.ai/blog/defeating-nondeterminism-in-llm-inference/) posts.

@step cite scene=widget:timeline

## Citation

```bibtex
@misc{gupta2026hereticscratch,
  author = {Gupta, Arjun},
  title  = {Heretic, from scratch},
  year   = {2026},
  month  = {November},
  note   = {Illustrated walkthrough and reimplementation of Heretic's abliteration optimizer}
}
```

The code (`heretic-mini`) is AGPL-3.0, like Heretic itself; the text and drawings are CC BY 4.0. The drawings are real Excalidraw files in `site/excalidraw/`: open them at excalidraw.com to remix.
