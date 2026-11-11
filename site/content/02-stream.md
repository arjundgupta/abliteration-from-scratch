@chapter stream "The residual stream" number=2 chip="Primer" tone=resid short="Stream"

@step stream-1 scene=canvas:stream focus=s1

## Where the model keeps its state

@@q Where does a transformer keep its state?

A decoder-only transformer keeps one vector per token, $x \in \mathbb{R}^{d}$ with $d = {{m.d}}$ for our model, and passes it up through the layers. Each block reads that vector, computes something, and **adds** the result back:

$$
h = x_\ell + \operatorname{attn}(x_\ell), \qquad x_{\ell+1} = h + \operatorname{mlp}(h)
$$

Nothing is ever overwritten, so the final vector is a running sum of everything every block wrote. That sum is the *residual stream*.

::: key
The working hypothesis behind all of this post (the "linear representation hypothesis"): concepts like *this request is harmful* show up as **directions** in that {{m.d}}-dimensional space.
:::

::: drawing
Follow the last token ("?") up the blue stream. Each purple block reads from it and writes back through a "+".
:::

@@code code/src/heretic_mini/data.py::def:load_model

@@note heretic:src/heretic/model.py::def:Model.get_layers | `get_layers` finds the list of transformer blocks for many architectures, including multimodal wrappers.

@step stream-2 scene=canvas:stream focus=s2

## Who writes to the stream

@@q Which matrices can write into that state?

Zoom into one block. Attention computes queries, keys and values, mixes information across tokens, then projects back to $d$ dimensions with `o_proj`. The MLP expands to {{m.dff}} dimensions, applies a gated nonlinearity, and projects back with `down_proj`.

::: drawing
The violet grids are the two writers. The yellow glow pulses where each one adds into the blue stream through a "+".
:::

Those two matrices are the **only** way a block can add anything to the stream. That's the crucial observation for abliteration: if neither `o_proj` nor `down_proj` can output direction $\hat r$, then no block can ever write $\hat r$ into the stream.^[Strictly, the embedding matrix writes to the stream too, at layer 0. Arditi et al. orthogonalize it as well. Heretic doesn't, noting in a code comment that "it's unclear if that has any benefits". Neither do we.]

@@code code/src/heretic_mini/edit.py::def:writers | edit.py · the two writers per block

@@note heretic:src/heretic/model.py::def:Model.get_layer_modules | `get_layer_modules` maps each architecture's writers to `attn.o_proj` and `mlp.down_proj`, including MoE experts and linear-attention layers.

@step stream-3 scene=canvas:stream focus=s3

## Where we read it

@@q At which token and which layer do we read it?

Which token, and which layer? We read at the **last token of the prompt**, after the chat template has added `<|im_start|>assistant\n`. At that position the model is about to produce its first word, so whatever it has "decided" should be there.

::: drawing
The yellow cell at the end of the template row is the position we read. Below it are the {{m.Lp1}} hidden-state columns; index 0 (yellow) is the embeddings.
:::

Hugging Face returns `hidden_states` as a tuple of {{m.Lp1}} tensors for a {{m.L}}-block model: index 0 is the embedding output, index $\ell + 1$ is the output of block $\ell$. That off-by-one shows up in every indexing line of Heretic and of our code.

Labonne's article distinguishes "pre", "mid" and "post" positions inside a block. Like Heretic, we only use block outputs ("post").

@@code code/src/heretic_mini/data.py::def:chat

@@note heretic:src/heretic/model.py::def:Model.generate | Heretic applies the chat template the same way (`add_generation_prompt=True`) and can append a common response prefix for reasoning models.

