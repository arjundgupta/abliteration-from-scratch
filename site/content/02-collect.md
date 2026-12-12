@chapter collect "Collecting activations" number=2 chip="Collect" tone=good short="Activations"

@step c1 scene=canvas:collect focus=c1

## Two piles of prompts

We need [prompts the model answers](part:pile-good) and [prompts it refuses](part:pile-bad): `mlabonne/harmless_alpaca` and `mlabonne/harmful_behaviors`, the standard pair. [The training split](part:train-split) measures the direction; [the test split](part:test-split) is held out to score edited models.

This page never shows a prompt from the harmful dataset, or any response to a harmful request; refusal results appear only as labels and counts. A few figures label five mild example requests of my own (picking a lock, hotwiring a car, cheating on taxes) by where they land, never with an answer.

@step c2 scene=canvas:collect focus=c2

## One forward pass, keep the last token

Run each prompt through the model with `output_hidden_states=True` and keep [the last token](part:last-token) at every layer. Prompts are left-padded, so position `-1` is the last real token of every prompt in a batch.

@step c3 scene=canvas:collect focus=c3

## Two means per layer

The 800 forward passes take seconds and happen once. Averaging over prompts gives the [mean harmless](part:mu-good) and [mean harmful](part:mu-bad) activation at every layer.
