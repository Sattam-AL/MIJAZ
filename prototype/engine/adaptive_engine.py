"""
MIJAZ — Adaptive Interaction Engine (prototype, simulation)

Core idea: for every user, keep a running "suitability index" per interaction
modality (voice, gesture, EMG). Each command comes with a recognition confidence.
- Low confidence on a sensitive command  -> SAFE STOP (ask for confirmation).
- Repeated failures with one modality    -> SUGGEST the best alternative.
- Modality choice balances exploitation and exploration with Thompson sampling
  (a simple contextual bandit): context = ambient noise level and tremor level.

This file is a self-contained simulation used to validate the engine logic
before it is ported to the wristband firmware (ESP32-S3).
"""
from __future__ import annotations

import random
from dataclasses import dataclass, field

MODALITIES = ("voice", "gesture", "emg")

# Confidence required before executing a command
THRESHOLD_NORMAL = 0.60
THRESHOLD_SENSITIVE = 0.85      # e.g. payments, door unlock
MAX_CONSECUTIVE_FAILS = 3       # scale for the 'extra attempts' penalty
SUGGEST_AFTER_FAILS = 2         # suggest an alternative after this many consecutive fails


@dataclass
class ModalityStats:
    successes: int = 1          # Beta(1,1) prior
    failures: int = 1
    total_time: float = 0.0
    attempts: int = 0
    consecutive_fails: int = 0

    @property
    def success_rate(self) -> float:
        return self.successes / (self.successes + self.failures)

    @property
    def avg_time(self) -> float:
        return self.total_time / self.attempts if self.attempts else 1.0


@dataclass
class InteractionProfile:
    """Personal interaction profile, stored on-device."""
    stats: dict[str, ModalityStats] = field(default_factory=lambda: {m: ModalityStats() for m in MODALITIES})
    preferred: str = "gesture"


class AdaptiveEngine:
    def __init__(self, profile: InteractionProfile | None = None, w=(0.6, 0.25, 0.15), t_max=4.0, seed=0):
        self.p = profile or InteractionProfile()
        self.w1, self.w2, self.w3 = w
        self.t_max = t_max
        self.rng = random.Random(seed)

    # ---- suitability index -------------------------------------------------
    def suitability(self, m: str) -> float:
        s = self.p.stats[m]
        speed = 1 - min(s.avg_time / self.t_max, 1.0)
        extra = (s.consecutive_fails) / MAX_CONSECUTIVE_FAILS
        return self.w1 * s.success_rate + self.w2 * speed - self.w3 * extra

    # ---- context penalty (noise hurts voice, tremor hurts gesture) ----------
    @staticmethod
    def context_penalty(m: str, noise: float, tremor: float) -> float:
        if m == "voice":
            return 0.5 * noise
        if m == "gesture":
            return 0.5 * tremor
        return 0.1 * tremor  # EMG is less sensitive to visible tremor

    # ---- choose modality with Thompson sampling -----------------------------
    def choose(self, noise=0.0, tremor=0.0) -> str:
        best, best_v = None, -1e9
        for m, s in self.p.stats.items():
            sample = self.rng.betavariate(s.successes, s.failures)
            v = sample - self.context_penalty(m, noise, tremor)
            if v > best_v:
                best, best_v = m, v
        return best

    # ---- process one command attempt ----------------------------------------
    def handle(self, modality: str, confidence: float, success: bool, duration: float,
               sensitive=False, noise=0.0, tremor=0.0) -> dict:
        thr = THRESHOLD_SENSITIVE if sensitive else THRESHOLD_NORMAL
        if confidence < thr:
            return {"action": "SAFE_STOP", "message": "Low confidence: ask the user to confirm (haptic)", "confidence": confidence}

        s = self.p.stats[modality]
        s.attempts += 1
        s.total_time += duration
        if success:
            s.successes += 1
            s.consecutive_fails = 0
            self.p.preferred = modality
            return {"action": "EXECUTED", "modality": modality, "index": round(self.suitability(modality), 3)}

        s.failures += 1
        s.consecutive_fails += 1
        out = {"action": "FAILED", "modality": modality, "index": round(self.suitability(modality), 3)}
        if s.consecutive_fails >= SUGGEST_AFTER_FAILS:
            alts = [m for m in MODALITIES if m != modality]
            scored = sorted(alts, key=lambda m: self.suitability(m) - self.context_penalty(m, noise, tremor), reverse=True)
            out.update({"action": "SUGGEST", "suggested": scored[0],
                        "message": f"{modality} failed {s.consecutive_fails}x, suggest {scored[0]}"})
        return out
