"""
severity.py — VioScan Severity Index (VSI)
Computes danger score for each detected violation.

Formula: VSI = α·C + β·H + γ·T + δ·R
  C = Model Confidence Score (0-1)
  H = Historical Recurrence at Location (normalized)
  T = Time-of-Day Risk Multiplier
  R = Road Risk Factor (zone-based)
"""

from datetime import datetime
import random


class VioScanSeverityIndex:
    """
    Unique innovation: Quantifies violation severity beyond just detection.
    Combines confidence, history, time, and road risk factors.
    """

    # Weights (α, β, γ, δ)
    ALPHA = 0.35  # Confidence weight
    BETA  = 0.25  # Historical recurrence weight
    GAMMA = 0.20  # Time-of-day weight
    DELTA = 0.20  # Road risk weight

    # Time-of-day risk multipliers
    TIME_RISK = {
        (6,  9):  1.4,   # Morning peak
        (9,  12): 1.1,   # Mid-morning
        (12, 14): 1.0,   # Afternoon
        (14, 17): 1.0,   # Pre-peak
        (17, 20): 1.5,   # Evening rush (highest)
        (20, 22): 1.2,   # Night
        (22, 24): 0.9,   # Late night
        (0,  6):  0.8,   # Early morning
    }

    # Zone risk factors (based on Bengaluru data)
    ZONE_RISK = {
        "MG Road":          0.95,
        "Koramangala":      0.88,
        "Marathahalli":     0.85,
        "Whitefield":       0.80,
        "Hebbal":           0.78,
        "Rajajinagar":      0.72,
        "Indiranagar":      0.70,
        "BTM Layout":       0.68,
        "Electronic City":  0.65,
        "Jayanagar":        0.62,
        "Yeshwanthpur":     0.58,
        "HSR Layout":       0.55,
    }

    # Base severity scores per violation type
    BASE_SEVERITY = {
        "No-Helmet":       0.85,
        "Triple Riding":   0.90,
        "Red Light":       0.80,
        "Wrong Side":      0.95,
        "No Seatbelt":     0.65,
        "Stop Line":       0.45,
        "Illegal Parking": 0.50,
    }

    # Fine amounts (INR)
    FINES = {
        "No-Helmet":       1000,
        "Triple Riding":   2000,
        "Red Light":       1500,
        "Wrong Side":      2500,
        "No Seatbelt":     1000,
        "Stop Line":        500,
        "Illegal Parking":  750,
    }

    def compute(self, detection: dict) -> dict:
        """
        Compute VSI score for a single detection.
        Returns: { vsi, severity, fine, factors }
        """
        vtype      = detection.get("type", "Unknown")
        confidence = detection.get("confidence", 0.5)
        location   = detection.get("location", "MG Road")

        # Component scores (all 0-1)
        C = confidence
        H = self._historical_score(location, vtype)
        T = self._time_score()
        R = self.ZONE_RISK.get(location, 0.6)

        # VSI = weighted sum, scale to 0-10
        vsi_raw = (
            self.ALPHA * C +
            self.BETA  * H +
            self.GAMMA * T +
            self.DELTA * R
        )
        vsi = round(vsi_raw * 10, 2)

        # Severity classification
        severity = "HIGH" if vsi >= 7.5 else "MED" if vsi >= 5.0 else "LOW"

        # Fine with multiplier for repeat offenders (simulated)
        base_fine    = self.FINES.get(vtype, 500)
        repeat_multi = 1.5 if H > 0.7 else 1.0
        fine         = int(base_fine * repeat_multi)

        # Do not impose fine if confidence/probability is below 50%
        if confidence < 0.50:
            fine = 0

        return {
            "vsi": vsi,
            "severity": severity,
            "fine": fine,
            "factors": {
                "confidence": round(C, 3),
                "historical_h": round(H, 3),
                "time_risk_t": round(T, 3),
                "zone_risk_r": round(R, 3),
            }
        }

    def _historical_score(self, location: str, vtype: str) -> float:
        """
        In production: query DB for recurrence.
        For demo: deterministic pseudo-random based on location+type.
        """
        seed = hash(location + vtype) % 100
        return round(0.3 + (seed / 100) * 0.6, 3)

    def _time_score(self) -> float:
        """Get risk multiplier for current hour, normalized to 0-1"""
        hour = datetime.now().hour
        for (start, end), mult in self.TIME_RISK.items():
            if start <= hour < end:
                return round((mult - 0.8) / (1.5 - 0.8), 3)
        return 0.5
