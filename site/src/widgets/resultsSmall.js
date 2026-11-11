// The same comparison on the development model, Qwen2.5-1.5B-Instruct (run locally on an M5).
import results from './results.js';

export default (root, ctx) => results(root, ctx, {
  runs: 'runs-1.5b', sweep: 'sweep-1.5b',
  title: 'Qwen2.5-1.5B-Instruct · same prompts · 100 trials each · M5 MacBook',
  headline: 'And on a smaller model?',
});
