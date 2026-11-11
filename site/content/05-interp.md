@chapter interp "What is the direction?" number=5 chip="Interp" tone=bad

@step lens scene=widget:interp state=lens

## Read it out with the logit lens

A direction in the residual stream is also something the model could *say*. Push $\hat r_\ell$ through the final RMSNorm gain and the unembedding matrix and rank the vocabulary:

$$
\text{logits} = W_U\,(\gamma \odot \hat r_\ell)
$$

The answer changes with depth, and it's one of my favourite results in this project. Around layers 15 to 19, where ablation works best, $\hat r$ reads out as a **judgment**: *unethical*, *illegal*, *prohibited*, and the same words in Chinese (*禁止*, *违法*; Qwen is bilingual). From layer 22 up it reads as a **response**: *sorry*, *Sorry*, *apologize*, *抱歉*.

Use the slider to watch it turn from "this is wrong" into "I'm sorry".

@step tokens scene=widget:interp state=tokens

## Where in the prompt does it light up?

Instead of one vector per prompt, look at every token: the cosine between each position's residual and $\hat r$, at the layer we end up ablating.

Every token has some alignment with $\hat r$, even in the harmless prompt. On the harmful ones it climbs at the end of the request and peaks on the **template tokens after it**, the `<|im_end|>` / `<|im_start|>assistant` scaffolding. That's where the model gathers its verdict before answering, and why reading the last token works so well.

@step layers scene=widget:interp state=layers

## One direction, or twenty-eight?

Cosine similarity between every pair of layers' directions. Neighbours agree (layers 17 and 18: cosine 0.78), but layers ten apart barely do (17 and 27: 0.32; 17 and 10: 0.20). The direction drifts as it moves up the network.

Two consequences. First, "which layer's direction" is a real choice, not a technicality. Second, interpolating between neighbouring layers, which is what Heretic's fractional `direction_index` does, produces a sensible direction rather than an average of unrelated ones.^[Recent work argues refusal lives in a small multi-dimensional cone rather than on one line (Wollschläger et al., 2025). Heretic's newer ARA method sidesteps the question by not using directions at all; see the last chapter.]

@step steer scene=widget:interp state=steer

## Run it backwards

If removing $\hat r$ stops refusals, *adding* it should cause them. Arditi et al. call this activation addition: add the raw difference of means at one layer, at every position, and generate.

On harmless prompts the steered model refuses to write poems about autumn and to name a golden retriever. These responses are shown in full: it's a model being overly cautious about harmless requests. It is the cleanest evidence that the direction we found is causal, not just correlated.
