@chapter loop "The loop" number=7 chip="Overview" tone=resid short="Loop"

@step loop-overview scene=canvas:pipeline focus=p0

## What Heretic does, end to end

Heretic measures [the refusal direction at every layer](part:directions) once, then runs [a four-step loop](part:loop) 100 times.

@step loop-2 scene=canvas:pipeline focus=p2

## Ask

[The sampler](part:sampler) proposes [ten numbers](part:ten-numbers): which direction to use, and [two tents](part:tent), one for attention and one for the MLP, that say how hard to ablate at each layer.

@step loop-4 scene=canvas:pipeline focus=p4

## Score

The edited model gets the two scores from the scoring chapter. [Generating the replies](part:replies) takes almost all of a trial's {{m.trial_s}} seconds.

@step loop-5 scene=canvas:pipeline focus=p5

## Tell, then choose

[Record the trial](part:record), remove the adapters, repeat. After 100 trials there is no single winner, only a [*Pareto front*](part:front), and Heretic [asks you to pick](part:pick) from it.
