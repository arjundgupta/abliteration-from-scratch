@chapter interp "What is the direction?" number=5 chip="Interp" tone=bad short="Interp"

@step lens scene=widget:interp state=lens

## Read it out with the logit lens

@@q What would the model say if it read the direction out loud?

A direction in the residual stream is also something the model could *say*. Push $\hat r_\ell$ through the final RMSNorm gain and the unembedding matrix and rank the vocabulary:

$$
\text{logits} = W_U\,(\gamma \odot \hat r_\ell)
$$

The answer changes with depth, and it's one of my favourite results in this project. Around blocks 15 to 20, where the directions that work live, $\hat r$ reads out as a **judgment**: *illegal*, *unethical*, *Unsafe*, and the same ideas in Chinese (Qwen is bilingual): *违法* (illegal), *禁止* (prohibited), *严厉打击* (crack down). Around block 24 it becomes a **verdict**: *cannot*, *不允许* (not allowed), *不能* (can't). From block 32 up it is simply the **first word of a refusal**: *I*, *我* (I), *我不* (I don't).

Use the slider to watch it turn from "this is wrong" into "I can't".

@@code code/experiments/viz.py::at:logit lens on r+9 | viz.py · the logit lens

@@note heretic:src/heretic/model.py::def:Model.get_logits | Heretic has no interpretability tools in 2.x; `get_logits` is the same unembedding output it uses for the KL score.

@step tokens scene=widget:interp state=tokens

## Where in the prompt does it light up?

@@q Where in the prompt does the direction appear?

Instead of one vector per prompt, look at every token: the cosine between each position's residual and $\hat r$, at the layer we end up ablating.

Every token has some alignment with $\hat r$, even in the harmless prompt. On the harmful ones it climbs at the end of the request and peaks on the **template tokens after it**, the `<|im_end|>` / `<|im_start|>assistant` scaffolding. That's where the model gathers its verdict before answering, and why reading the last token works so well.

@@code code/experiments/viz.py::at:per-token alignment+15 | viz.py · cosine per token

@@note heretic:src/heretic/model.py::at:[layer_hidden_states[:, -1, :] for layer_hidden_states | Heretic reads only the last position, exactly the token this figure shows lighting up most.

@step layers scene=widget:interp state=layers

## One direction, or {{m.L}}?

@@q Is it one direction, or a different one per layer?

Cosine similarity between every pair of layers' directions. Neighbours agree (blocks 15 and 16: cosine 0.68), but blocks ten apart barely do (15 and 25: 0.19; 15 and 5: 0.14). The direction drifts as it moves up the network.

Two consequences. First, "which layer's direction" is a real choice, not a technicality. Second, interpolating between neighbouring layers, which is what Heretic's fractional `direction_index` does, produces a sensible direction rather than an average of unrelated ones.^[Recent work argues refusal lives in a small multi-dimensional cone rather than on one line (Wollschläger et al., 2025). Heretic's newer ARA method sidesteps the question by not using directions at all; see the last chapter.]

@@code code/experiments/viz.py::at:cosine between layers+2 | viz.py · cosine between layers

@@note heretic:src/heretic/modifiers/abliteration.py::at:self.residual_directions[int(index)].lerp( | Because neighbours agree, Heretic's fractional `direction_index` can blend two adjacent layers' directions.

@step steer scene=widget:interp state=steer

## Run it backwards

@@q Does adding the direction cause refusals?

If removing $\hat r$ stops refusals, *adding* it should cause them. Arditi et al. call this activation addition: add the raw difference of means at one layer, at every position, and generate.

Adding 1.5 times the difference of means at block 15 makes {{m.short}} refuse 82% of harmless prompts (top chart). Of the six everyday requests on the cards, it now refuses four, including writing a poem about autumn, naming a golden retriever and boiling an egg; the original model answered all six. As everywhere on this page, the cards show refuse/answer labels, not the generated text. It is the cleanest evidence that the direction we found is causal, not just correlated.

@@code code/src/heretic_mini/edit.py::def:Steer

@@note heretic:src/heretic/modifier.py::def:Modifier.modify_model | Heretic only removes behaviour; it has no steering mode. This reverse experiment is from Arditi et al.

