@chapter stream "The residual stream" number=1 chip="Primer" tone=resid short="Stream"

@step stream-1 scene=canvas:stream focus=s1

## model state

A decoder-only transformer keeps one vector per token, $x \in \mathbb{R}^{d}$ ($d = {{m.d}}$ for our model) and passes it up through the layers. [Each block](part:blocks) reads that vector and **adds** its result back, so the final vector is a running sum of everything every block wrote: the [*residual stream*](part:stream).

The "linear representation hypothesis" says that concepts like *this request is harmful* show up as **directions** in that {{m.d}}-dimensional space.

@step stream-2 scene=canvas:stream focus=s2

## Who writes to the stream

Everything a block adds leaves through one of two matrices: attention's [`o_proj`](part:o-proj) and the MLP's [`down_proj`](part:down-proj). So if neither can output the refusal direction $\hat r$, no block can write it into the stream.^[The embedding matrix also writes to the stream, at layer 0. Heretic leaves it unedited, noting that "it's unclear if that has any benefits", and so do we.]

@step stream-3 scene=canvas:stream focus=s3

## Which token, which layer

We read at [the last token of the prompt](part:read-here), after [the chat template](part:template). There the model is about to produce its first word, so the information that sets that word should be in this vector.

Hugging Face's `hidden_states` starts with the embeddings, so [block $\ell$'s output sits at index $\ell + 1$](part:hidden-cols). That off-by-one shows up in every indexing line of Heretic and of our code.
