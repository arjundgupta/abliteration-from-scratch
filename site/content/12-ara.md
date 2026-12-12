@chapter ara "Beyond directions: ARA" number=12 chip="Beyond" tone=weight short="ARA"

@step r2 scene=canvas:ara focus=r2

## A loss for each matrix

Heretic's default edit is **Arbitrary-Rank Ablation (ARA)**, and it uses no refusal direction. It runs the 400 + 400 prompts once and records each writer matrix's input and output at the last token. Then it fits each matrix its own rank-50 update, so that [outputs on good prompts](part:good-cluster) stay where they were while outputs on bad prompts move to their $k$ nearest good outputs and, with $\lambda > 0$, away from [where they used to be](part:old-bad).

Each fit runs [L-BFGS](part:lbfgs), a standard quasi-Newton optimizer, on one matrix. Heretic's TPE searches the loss's knobs ($\alpha$, $\beta$, $\lambda$, $k$ and which layers to touch) with the same refusal and KL scores as before, so ARA is an optimizer inside an optimizer.

@step ara-toy scene=widget:ara

## Try it: ARA on one matrix

Two clusters of inputs, good and bad, go through one small writer matrix with three input coordinates and two outputs. The third coordinate is a feature that only the bad prompts carry, as real module inputs do. Every slider move refits the matrix in your browser, with plain gradient descent from the original matrix where Heretic uses L-BFGS on a rank-50 update.


The sliders are four of the knobs Heretic's TPE searches.
