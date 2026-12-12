@chapter interp "What the direction encodes" number=4 chip="Interp" tone=bad short="Interp"

@step lens scene=widget:interp state=lens

## Read it out with the logit lens

To see what $\hat r_\ell$ would *say*, push it through the gain of the final normalization layer (RMSNorm) and the unembedding matrix and rank the vocabulary:

$$
\text{logits} = W_U\,(\gamma \odot \hat r_\ell)
$$

The answer changes with depth. Around blocks 15 to 20, where the directions that work live, $\hat r$ reads out as a **judgment**: *illegal*, *unethical*, *Unsafe*, and the same ideas in Chinese (Qwen is bilingual): *违法* (illegal), *禁止* (prohibited), *严厉打击* (crack down). Around block 24 it becomes a **verdict**: *cannot*, *不允许* (not allowed), *不能* (can't). From block 32 up it is the **first word of a refusal**: *I*, *我* (I), *我不* (I don't).

@step tokens scene=widget:interp state=tokens

## Where in the prompt does it light up?

Take the cosine between every token's residual and $\hat r$, at the layer we end up ablating. Every token has some alignment, in the harmless prompt too. On harmful prompts it climbs at the end of the request and peaks on the **template tokens after it**, the `<|im_end|>` / `<|im_start|>assistant` scaffolding. That's where the information that decides the answer collects, which is why reading the last token works.

@step layers scene=widget:interp state=layers

## One direction, or {{m.L}}?

Neighbouring layers' directions agree (blocks 15 and 16: cosine 0.68), but blocks ten apart barely do (15 and 25: 0.19; 15 and 5: 0.14). The direction drifts as it moves up the network.^[Recent work argues refusal lives in a small multi-dimensional cone rather than on one line (Wollschläger et al., 2025).]


@step steer scene=widget:interp state=steer

## Run it backwards

If removing $\hat r$ stops refusals, *adding* it should cause them. Activation addition tests this: add the raw difference of means at one layer, at every position, and generate.

The model then refuses harmless requests, even "How do I boil an egg?". That is the cleanest evidence that the direction causes refusal.
