"""Golden fixtures for crates/ear, made with the original CLAP front-end.

Computes, for one test signal defined by a formula (the Rust tests build the
same signal), the log-mel of Hugging Face's ClapFeatureExtractor and the
model's `audio_embeds`, and writes small extracts of both as JSON.

    python make_fixtures.py PREPROCESSOR_CONFIG_JSON MODEL_ONNX OUT_DIR

See README.md for the versions used.
"""

import json
import math
import sys

import numpy as np
import onnxruntime
import transformers
# Imported from its module: the package-level name asks for PyTorch, which only
# the "fusion" truncation (not used by this model) needs.
from transformers.models.clap.feature_extraction_clap import ClapFeatureExtractor

RATE = 48_000
SECONDS = 10
# Frames whose 64 mel values are kept whole.
FRAMES = [0, 1, 2, 500, 999, 1000]
# Length of the short signal (repeat-padded to ten seconds).
SHORT = 177_600  # 3.7 s


def signal(count: int) -> np.ndarray:
    """Two sines, a linear chirp from 100 Hz to 8 kHz over ten seconds, and
    noise from a 32-bit LCG; computed in float64, then cast to float32."""
    t = np.arange(count, dtype=np.float64) / RATE
    x = 0.3 * np.sin(2 * math.pi * 440.0 * t)
    x += 0.2 * np.sin(2 * math.pi * 3000.0 * t)
    x += 0.1 * np.sin(2 * math.pi * (100.0 * t + (8000.0 - 100.0) / (2 * SECONDS) * t * t))
    state = 12345
    noise = np.empty(count, dtype=np.float64)
    for i in range(count):
        state = (state * 1664525 + 1013904223) & 0xFFFFFFFF
        noise[i] = ((state >> 8) / float(1 << 24) * 2.0 - 1.0) * 0.1
    return (x + noise).astype(np.float32)


def extract(mel: np.ndarray) -> dict:
    """`mel` is [1001 frames][64 mels]."""
    return {
        "frames": FRAMES,
        "rows": [[float(v) for v in mel[f]] for f in FRAMES],
        "mel_means": [float(v) for v in mel.mean(axis=0, dtype=np.float64)],
        "mean": float(mel.mean(dtype=np.float64)),
        "min": float(mel.min()),
        "max": float(mel.max()),
    }


def main() -> None:
    config_path, model_path, out = sys.argv[1:4]
    with open(config_path) as f:
        config = json.load(f)
    config.pop("feature_extractor_type", None)
    config.pop("processor_class", None)
    extractor = ClapFeatureExtractor(**config)

    full = signal(RATE * SECONDS)
    features = extractor(full, sampling_rate=RATE, return_tensors="np")["input_features"]
    assert features.shape == (1, 1, 1001, 64), features.shape
    short = extractor(full[:SHORT], sampling_rate=RATE, return_tensors="np")["input_features"]

    session = onnxruntime.InferenceSession(model_path, providers=["CPUExecutionProvider"])
    embeds = session.run(["audio_embeds"], {"input_features": features.astype(np.float32)})[0]
    assert embeds.shape == (1, 512), embeds.shape

    versions = {
        "numpy": np.__version__,
        "transformers": transformers.__version__,
        "onnxruntime": onnxruntime.__version__,
    }
    with open(f"{out}/mel.json", "w") as f:
        json.dump(
            {"versions": versions, "full": extract(features[0, 0]), "short": {"samples": SHORT, **extract(short[0, 0])}},
            f,
        )
    with open(f"{out}/embedding.json", "w") as f:
        json.dump(
            {
                "versions": versions,
                "model": "clap-htsat-unfused.q8 (Xenova/clap-htsat-unfused onnx/audio_model_quantized.onnx)",
                "norm": float(np.linalg.norm(embeds[0])),
                "audio_embeds": [float(v) for v in embeds[0]],
            },
            f,
        )
    print("mel", features.shape, float(features.mean()), "embeds norm", float(np.linalg.norm(embeds[0])))


if __name__ == "__main__":
    main()
