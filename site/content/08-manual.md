@chapter manual "The manual way" number=8 chip="Labonne" tone=

@step m1 scene=canvas:manual focus=m1

## Try each candidate, read, pick by eye

Labonne's article chooses the direction like this: compute a candidate for every layer, generate a few completions with each candidate ablated, throw away the ones that still say "I cannot", read the rest, and pick one. He calls it what it is: "this step needs human evaluation".

::: drawing
The line is refusals after ablating each layer's direction everywhere. Red dots are the layers that get to 20/100 or fewer.
:::

Our sweep is the automated version of that: one trial per layer, $w = 1$ everywhere, scored on 100 prompts instead of four. On {{m.short}} only two layers' directions get refusals under 15/100 (blocks 15 and 16, both at KL around 0.5), and a third (block 19) reaches 30/100 at a third of their KL. A human squinting at four generations can't see differences like that.

@step m2 scene=canvas:manual focus=m2

## And that was only the direction

Arditi and Labonne's original recipe applies one $w$ everywhere. Labonne's later models vary it by layer, with weights following a bell curve around a peak layer. Heretic generalizes the bell into a *tent* per writer matrix, with its own peak, height, edge height and width.

::: drawing
Three ways to spread the edit over the layers: flat, a bump, and Heretic's tent (one per matrix).
:::

Every one of those is a choice. Together with the direction, they form a ten-dimensional space in which each point costs seconds to minutes of GPU time to evaluate. Making these choices by hand is hopeless. Making them with a grid is hopeless too, as the next chapter shows.

