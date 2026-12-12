@chapter intro "Building Heretic" short="Intro"

@step title scene=canvas:pipeline focus=p0

# Building Heretic

<p class="byline">Arjun Gupta · November 2026</p>

<p class="links"><a href="https://github.com/p-e-w/heretic">Heretic</a><a href="https://arxiv.org/abs/2406.11717">Arditi et al. 2024</a><a href="https://huggingface.co/blog/mlabonne/abliteration">Labonne 2024</a><a href="https://github.com/arjundgupta/multi-objective-tree-structured-parzen-estimation-for-abliteration">Code on GitHub</a></p>

Chat models are trained to refuse harmful requests. Abliteration removes that refusal by editing an open-weights model's weights, with no training. A 2024 paper by [Arditi et al.](https://arxiv.org/abs/2406.11717) found that refusal is mediated by a single direction in the residual stream, and that subtracting it stops the model refusing.

A common tool to abliterate models well is [Heretic](https://github.com/p-e-w/heretic), which runs [a hundred trials of search](part:loop) before it hands you a model.

**TL;DR**: this project rebuilds Heretic's directional-ablation path from scratch as heretic-mini (the edit, search space, and optimizer) and runs it against Heretic on **{{m.short}}**, with Qwen2.5-1.5B-Instruct at the end as a second check.

