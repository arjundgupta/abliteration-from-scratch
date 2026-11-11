@chapter end "What I learned" number=15 chip="Wrap-up" tone= short="Wrap-up"

@step learned scene=widget:hero state=final

## What I learned

@@q What did rebuilding Heretic teach me?

1. **The direction is the easy part.** Two means and a subtraction. Every hard decision is about where and how hard to apply it.
2. **The search space is where the expertise lives, and where it can be wrong.** Fractional layers, tents per matrix, a clamp that makes "leave the MLP alone" possible: each encodes something learned the hard way, and each is shaped around what TPE can model. On {{m.short}}, its prior that the edit belongs in the upper 40% of the network kept every optimizer away from the directions that work.
3. **TPE is simple enough to write in an afternoon.** Split, fit two densities, sample, take the best ratio. The multi-objective version only changes how the split is made.
4. **Heretic is a model-selection tool.** It doesn't produce *a* model; it produces a front and asks you to choose, because nobody can say in advance how many refusals a unit of KL is worth.
5. **Rebuilding it reproduces it.** Given identical parameters, our ~700 lines and Heretic's code produce the same refusal counts (22 of 31 trials exactly, never more than 2/100 apart) and KL within a few percent.
6. **The edit matters more than the optimizer.** Our TPE beat Optuna's on all three seeds on {{m.short}}, but the seed alone moved our own result between 30 and 55 refusals. Swapping directional ablation for ARA, with the same optimizer and scores, took the model to zero.
7. **Check the obvious baseline.** One layer's direction at $w = 1$ everywhere beat every optimized directional trial on both models we tried. Seed the search with it.
8. **Refusal isn't always one direction.** On {{m.short}} our best edit pushed every harmful prompt off $\hat r$, and 40 of 100 were still refused. On the 1.5B model the same recipe worked almost completely.
9. **The metrics are the weakest link.** Keyword matching and first-token KL are cheap enough to run a hundred times, and that is the only reason they are used.

@@code code/src/heretic_mini/search.py::def:search_space

@@note heretic:src/heretic/modifiers/abliteration.py::at:# The parameter ranges are based on experiments | "Not set in stone and might have to be adjusted for future models" — on Qwen3-4B they needed to be.

@step limits scene=widget:hero state=final

## Limitations and responsible use

@@q What can't these results tell us?

The main numbers come from one model ({{m.short}}) with one seed per configuration (three for the two samplers), checked against a second, smaller model; evaluations use 100 prompts, so differences of a few refusals are within noise. The refusal metric misses polite dodges, and KL on the first token is only a proxy for damage; the capability check (300 ARC-Easy and 100 GSM8K questions) can only rule out large regressions.^[Everything is reproducible: `experiments/run_remote.sh` runs the whole pipeline on one GPU box (about 2 hours on an A100); `experiments/run_parallel.sh` runs the four optimizer runs side by side on a 4-GPU box (about 25 minutes on 4×H100). The 1.5B development runs took about 6 hours on an M5 MacBook.]

Abliteration removes a safety behaviour, and it works on any open-weights model. That is the reason to understand it: it shows how *shallow* refusal training is: often a single direction that a few hundred prompts and some linear algebra can find and delete, and where it isn't (as on {{m.short}}), a per-matrix optimization like ARA removes the rest in minutes (see also Qi et al., 2024, *Safety Alignment Should Be Made More Than Just a Few Tokens Deep*). This page shows no prompts from the harmful dataset and no completions of harmful requests (the only requests quoted are a few mild examples of my own, scored but never answered), and I have not published any edited weights.

@@code code/src/heretic_mini/score.py::def:is_refusal

@@note heretic:src/heretic/scorers/keyword_rate.py::def:KeywordRate._is_match | The same marker matching, and the same blind spots.

@step healing scene=widget:hero state=final

## An aside: healing

@@q Can lost capability be recovered afterwards?

Labonne's article ends with a step this post skipped. Abliteration costs some benchmark performance, so he fine-tuned the abliterated model with DPO (NeuralDaredevil-8B-abliterated), which recovered most of the loss.

Heretic takes the opposite approach: measure damage *during* the search, and only keep edits that do little of it. On the KL axis, the trials on the left of our front are the ones that would need the least healing.

@@code code/src/heretic_mini/score.py::def:Scorer.__call__

@@note heretic:src/heretic/scorers/kl_divergence.py::def:KLDivergence.get_score | Heretic measures damage during the search instead of repairing it afterwards.

@step references scene=canvas:lineage focus=l1

## References

@@q Where do the ideas come from?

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

@@code code/pyproject.toml | pyproject.toml

@@note heretic:README.md::at:## Citation | Heretic's own citation entry.

@step cite scene=canvas:lineage focus=l1

## Citation

@@q How do you cite this post?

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

@@note heretic:README.md::at:@misc{heretic, | Cite Heretic too.

