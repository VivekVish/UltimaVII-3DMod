# Orchestral instrument samples

`players.bin` contains 485 individual sounds. The player reads notes and timing from the local game installation. Only the instrument samples are in this bank.

These three collections dedicate their recordings to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

- [Versilian Studios Chamber Orchestra 2 Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/52ceb8232052f43e60090dbdccc6eff7d0252ac2) by Versilian Studios, Sam Gossner, Ivy Audio, Simon Dalzell and contributors. [License](https://github.com/sgossner/VSCO-2-CE/blob/52ceb8232052f43e60090dbdccc6eff7d0252ac2/LICENSE)
- [Versilian Community Sample Library](https://github.com/sgossner/VCSL/tree/7f9e4b50cf48d03092cbcb8091c77bc67cd81409) by Versilian Studios, Sam Gossner and contributors. [License](https://github.com/sgossner/VCSL/blob/7f9e4b50cf48d03092cbcb8091c77bc67cd81409/LICENSE)
- [Meta Open Sound nylon guitar](https://github.com/facebookincubator/Meta-open-sound/tree/a35af6ccc89efbb119778d41d12db03ecafb3889/systems/instruments/meta-nylon-guitar) by Meta's Creative Audio team. [Instrument license](https://github.com/facebookincubator/Meta-open-sound/blob/a35af6ccc89efbb119778d41d12db03ecafb3889/systems/instruments/meta-nylon-guitar/LICENSE)

## Rebuilding the bank

The [sample list](../../../scripts/instrument-samples.tsv) records the source file, SHA-256, root pitch, layer, tuning offset and maximum duration for each recording. The [builder](../../../scripts/build-instruments.py) downloads only these individual sounds, checks each digest, trims lead-in and release, corrects tuning, applies filters and calibrates the playback levels. It writes interleaved stereo PCM at 48 kHz.

The game ships with the finished bank. To rebuild it, use a Python environment with NumPy, SciPy, SoundFile and soxr. From the repository root run the following commands. The first build requires a connection to GitHub. Subsequent builds reuse the verified samples under `build/instrument-samples/`.

```powershell
python -m pip install numpy scipy soundfile soxr
python scripts/build-instruments.py
```
