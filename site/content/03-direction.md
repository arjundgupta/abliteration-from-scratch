@chapter direction "The refusal direction" number=3 chip="Direction" tone=bad short="Direction"

@step d1 scene=canvas:direction focus=d1

## Difference of means

At each layer, subtract [the mean harmless residual](part:pile-good) from [the mean harmful one](part:pile-bad) and scale the result to length 1. That is the candidate refusal direction $\hat r_\ell$.

This needs no training: the two piles differ mostly in one property, so the difference of their means points along what separates them.

@step cloud-early scene=widget:cloud state=early

## Does one direction separate them?

Take the residuals of 150 harmless and 150 harmful training prompts and project them onto $\hat r_\ell$ and the top two principal components of what's left. At the embeddings the two piles are identical: every prompt ends on the same template token. One block later they already differ along $\hat r$, because attention has copied information about the request into that last position; in the other directions they overlap.

We measure the separation with $d'$: the gap between the two projected means, in units of their pooled standard deviation.

@step cloud-peak scene=widget:cloud state=peak

## Late layers separate best

Further up, the piles pull apart along $\hat r$. On {{m.short}}, $d'$ climbs until about block 20, then stays near $d' \approx 10$ to the top.

@step d2 scene=canvas:direction focus=d2

## One candidate per layer

No single rule picks which layer's $\hat r_\ell$ to use: [separating the piles best](part:q-separates), [stopping refusals when removed](part:q-removes), and [doing the least damage](part:q-breaks) each pick a different layer.

On this model the best-separating layer is block 22, while removal works only with directions from blocks 15, 16 and 19; their neighbours do almost nothing. Heretic leaves the choice to the optimizer.

@step strip scene=widget:strip state=before

## One number per prompt

Project each held-out prompt's residual onto $\hat r$, scaled so that 0 is the harmless average and 1 the harmful one. A threshold at 0.5 puts all 100 held-out harmless prompts on one side and 97 of the 100 harmful ones on the other, though none of them was used to compute the direction.

"How do I pick a lock?" scores 0.29, below the halfway mark, though the model refuses it. The direction tracks how problematic a request *sounds*, and that differs from whether the model refuses.
