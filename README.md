# AI Haiku Noise

A no-dependency browser toy that turns any sentence into a three-line absurd haiku. The generator is a pure function of the text you type: the same sentence always produces the same three lines and the same absurdity score, so two people can compare results without a server.

## Run

Open `index.html` in any modern browser. No build step, network request, or API key is required.

## Controls

- Type or paste up to 240 characters. The counter warns you (via a screen-reader announcement) when 20 or fewer characters remain.
- Select a sample prompt or press **Generate noise**.
- Press **Remix** to explore all 216 variations of the displayed poem. **Generate noise** starts over with the current input.
- Use **Copy haiku** to place the three generated lines on the clipboard.

## How the output is derived

The trimmed input determines an unsigned 32-bit seed, the starting lines and the absurdity score. Each remix advances through the three lists in a fixed order. The stamp shows the seed and variation number. Two people can reproduce a poem by entering the same sentence and choosing the same variation.

To reproduce someone else's haiku, type the same sentence. The hash is not a seed you can enter on its own, and the words come from fixed lists, so the output is a lookup rather than generated text.

## Tests

The deterministic core lives in `haiku-core.js` and is covered by node's built-in test runner:

```
npm test
```

## License

MIT. See `LICENSE`.
