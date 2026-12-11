# Reference fixtures for `crates/ear`

`../tests/fixtures/mel.json` and `../tests/fixtures/embedding.json` were made
by `make_fixtures.py` with the original tools, so the Rust front-end and the
Rust run of the network can be held against them (`../tests/golden.rs`).

The script builds one test signal from a formula (two sines, a chirp and LCG
noise; the Rust test builds the same one), then keeps:

- `mel.json`: Hugging Face `ClapFeatureExtractor` on it, configured by the
  model's `preprocessor_config.json` — six whole frames (0, 1, 2, 500, 999,
  1000), the mean of each mel band, and the overall mean, min and max; for
  the full ten seconds and for its first 3.7 s (repeat-padded);
- `embedding.json`: the model's `audio_embeds` for that picture, run by
  Python's ONNX Runtime on the same ONNX file.

Nothing from Python or npm is a dependency of the project: the tools live
in a throw-away virtual environment.

## Regenerating

```sh
python3.13 -m venv venv
./venv/bin/pip install numpy transformers onnxruntime
REV=c28f2883575e590e04d3146ff0713c2448d691ba
curl -sSfLO "https://huggingface.co/Xenova/clap-htsat-unfused/resolve/$REV/preprocessor_config.json"
./venv/bin/python make_fixtures.py preprocessor_config.json \
  "$HOME/Library/Application Support/io.github.solarka892.cloudify/ear/clap-htsat-unfused.q8.onnx" \
  ../tests/fixtures
```

PyTorch is not needed: the script imports `ClapFeatureExtractor` from its own
module, because the package-level name asks for PyTorch (only the "fusion"
truncation, which this model does not use, needs it).

## Made with

Python 3.13, numpy 2.5.5, transformers 5.27.0, onnxruntime 1.32.0 (macOS,
Apple silicon), 2026-12-11. The versions are also written into each fixture.
