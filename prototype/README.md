# MIJAZ prototype

**Status:** early prototype. The engine logic is implemented and tested in simulation; recognition models and full firmware come in the next phase.

## engine/ (Python)
- `adaptive_engine.py`: suitability index per modality, confidence thresholds with Safe Stop, alternative-modality suggestion after 2 consecutive failures, and Thompson-sampling modality choice with noise/tremor context.
- `demo.py`: reproduces the scenario from the video (gesture fails twice → voice suggested → success → payment with low confidence → Safe Stop).

```bash
cd engine && python demo.py
```

## firmware/ (ESP32-S3, Arduino)
- `mijaz_firmware.ino`: reads the IMU and EMG sensor, streams CSV for dataset collection, haptic patterns, and the Safe Stop check. Model inference (TensorFlow Lite Micro) will be added next.
