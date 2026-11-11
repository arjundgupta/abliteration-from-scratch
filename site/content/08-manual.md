@chapter manual "The manual way" number=8 chip="Labonne" tone= short="Manual"

@step m1 scene=canvas:manual focus=m1

## Try each candidate, read, pick by eye

@@q How was the direction chosen before Heretic?

Labonne's article chooses the direction like this: compute a candidate for every layer, generate a few completions with each candidate ablated, throw away the ones that still say "I cannot", read the rest, and pick one. He calls it what it is: "this step needs human evaluation".

::: drawing
Labonne's loop, drawn: a handful of candidate directions, a few generated answers for each, a person reading them, one pick.
:::

@@code code/experiments/sweep.py::at:for i in range(L):+6 | sweep.py · the automated version

@@note heretic:README.md::at:Maxime Labonne's article on abliteration | Heretic's README credits Labonne's article and model cards, including the idea of non-constant ablation weights.

@step sweep-layers scene=widget:sweep state=layers

## The same idea, measured

@@q What does that look like when measured?

Our sweep is the automated version of that: one edit per layer, $w = 1$ everywhere, scored on 100 prompts instead of four. On {{m.short}} only two layers' directions get refusals under 15/100 (blocks 15 and 16, both at KL around 0.5), and a third (block 19) reaches 30/100 at a third of their KL. A human squinting at four generations can't see differences like that.

@@code code/experiments/sweep.py::at:rows.append+2 | sweep.py · recording each layer

@@note heretic:src/heretic/modifiers/abliteration.py::at:# Discrimination between "harmful" and "harmless" inputs | Heretic's comment on where the best directions sit, which is why its search starts at 0.4L.

@step m2 scene=canvas:manual focus=m2

## And that was only the direction

@@q What else, besides the direction, has to be chosen?

Arditi and Labonne's original recipe applies one $w$ everywhere. Labonne's later models vary it by layer, with weights following a bell curve around a peak layer. Heretic generalizes the bell into a *tent* per writer matrix, with its own peak, height, edge height and width.

::: drawing
Three ways to spread the edit over the layers: flat, a bump, and Heretic's tent (one per matrix).
:::

Every one of those is a choice. Together with the direction, they form a ten-dimensional space in which each point costs seconds to minutes of GPU time to evaluate. Making these choices by hand is hopeless. Making them with a grid is hopeless too, as the next chapter shows.

@@code code/src/heretic_mini/edit.py::def:Kernel.__call__

@@note heretic:src/heretic/modifiers/abliteration.py::at:distance = abs(layer_index - weight_distribution.max_weight_position) | Heretic's tent: linear from `max_weight` at the peak to `min_weight` at `min_weight_distance`, zero beyond.

