@chapter space "The search space" number=8 chip="Space" tone=opt short="Search space"

@step k1 scene=canvas:space focus=k1

## Ten knobs

[Ten numbers](part:count) describe one trial, with the same names and ranges as Heretic's [`suggest_parameters`](https://github.com/p-e-w/heretic/blob/4f89482c0d63f2552a582215939910f9f45a3e5f/src/heretic/modifiers/abliteration.py#L227).

@step k2 scene=canvas:space focus=k2

## A fractional layer

`direction_index` is a float: index 16.4 blends [layer 16's direction](part:r16) and [layer 17's](part:r17), 60/40, and rescales the blend to length 1.

@step k3 scene=canvas:space focus=k3

## The weight kernel

For each writer matrix, the per-layer weight is [a tent](part:tent): highest at one layer, falling linearly on both sides, and zero beyond its half-width, so layers outside it aren't touched.

@step k5 scene=canvas:space focus=k5

## Why not a grid?

[A grid](part:grid-cost) needs far too many trials, and [random search](part:random-box) spreads its 100 evenly over a ten-dimensional box where almost every point is a bad edit. Bayesian optimization uses the trials so far to place the next one; Heretic does it with a [Tree-structured Parzen Estimator (TPE)](part:tpe-box).
