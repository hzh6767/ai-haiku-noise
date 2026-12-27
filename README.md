# AI Haiku Noise

A no-dependency browser toy that turns any sentence into a three-line absurd haiku. The generator is a pure function of the text you type: the same sentence always produces the same three lines and the same absurdity score, so two people can compare results without a server.

## Run

Open `index.html` in any modern browser. No build step, network request, or API key is required.

## Controls

- Type up to 240 characters. Modern browsers count a joined emoji or accented letter as one character with `Intl.Segmenter`. Older browsers count Unicode code points. The counter announces the last 20 characters. If you paste too much text, you can edit the complete draft.
- Select a sample, press **Generate noise**, or use **Ctrl/Command + Enter** in the input. The shortcut ignores composition and repeated keys.
- Press **Remix** to advance one variation or move the **Variation** slider to revisit any of the 216 poems. Arrow keys move by one. Draft edits take effect when you generate again, starting at variation 1.
- Use **Copy haiku** to place the three generated lines on the clipboard.

## How the output is derived

The trimmed input determines an unsigned 32-bit seed, the starting lines and the absurdity score. Each remix advances through the three lists in a fixed order. The stamp shows the seed and variation number. Two people can reproduce a poem by entering the same sentence and choosing the same variation.

To reproduce someone else's haiku, type the same sentence. The hash is not a seed you can enter on its own, and the words come from fixed lists, so the output is a lookup rather than generated text.

## Tests

Run the core and clipboard tests with Node.js. Set `CHROME_BIN` to a Chrome or Chromium executable to include browser tests. Linux GitHub Actions uses the installed Chrome and checks all 216 variations, input boundaries, keyboard shortcuts and page width.

```
npm test
```

## License

MIT. See `LICENSE`.
