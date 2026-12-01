"""Demo scenario shown in the MIJAZ video:
gesture fails twice -> engine suggests voice -> voice succeeds -> profile updates.
Then a sensitive payment with low confidence triggers SAFE STOP.

Run:  python demo.py
"""
from adaptive_engine import AdaptiveEngine

eng = AdaptiveEngine(seed=42)

print("1) Gesture attempt (simulated tremor)")
print("  ", eng.handle("gesture", confidence=0.72, success=False, duration=2.1, tremor=0.7))
print("2) Second gesture attempt")
print("  ", eng.handle("gesture", confidence=0.70, success=False, duration=2.4, tremor=0.7))
print("3) User follows the suggestion and speaks: 'turn on the lights'")
print("  ", eng.handle("voice", confidence=0.93, success=True, duration=1.2))
print("4) Noisy place: engine chooses a modality for the next command")
print("   chosen:", eng.choose(noise=0.9, tremor=0.7))
print("5) Payment command with confidence 0.62 (sensitive)")
print("  ", eng.handle("voice", confidence=0.62, success=True, duration=1.0, sensitive=True))
print("\nSuitability index per modality:")
for m in ("voice", "gesture", "emg"):
    print(f"   {m:8s} {eng.suitability(m):.3f}")
