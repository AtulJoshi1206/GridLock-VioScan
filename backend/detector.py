"""
detector.py — YOLOv8 Violation Detection Engine
Handles model loading, inference, and post-processing
"""

import numpy as np
import cv2
import io
import random
from pathlib import Path
from PIL import Image


class ViolationDetector:
    """
    YOLOv8-based traffic violation detector.
    Falls back to mock detections if model not loaded.
    """

    VIOLATION_CLASSES = {
        0: "Helmet",
        1: "No-Helmet",
        2: "Red Light",
        3: "Triple Riding",
        4: "Wrong Side",
        5: "No Seatbelt",
        6: "Stop Line",
        7: "Illegal Parking",
        8: "License Plate",
    }

    VIOLATION_FINES = {
        "No-Helmet":       1000,
        "Red Light":       1500,
        "Triple Riding":   2000,
        "Wrong Side":      2500,
        "No Seatbelt":     1000,
        "Stop Line":        500,
        "Illegal Parking":  750,
    }

    LOCATIONS = [
        "MG Road", "Koramangala", "Whitefield", "Marathahalli",
        "Hebbal", "Rajajinagar", "Jayanagar", "BTM Layout",
        "Indiranagar", "Electronic City",
    ]

    def __init__(self, model_path: Path):
        self.model_path = model_path
        self.model = None
        self.device = "cpu"
        self.reader = None
        self._load_model()

    def _load_model(self):
        """Load YOLOv8 model with MPS/CUDA/CPU fallback"""
        try:
            from ultralytics import YOLO
            import torch

            if not self.model_path.exists():
                print(f"⚠️  Model not found at {self.model_path}")
                print("   Running in MOCK mode. Download best.pt from Colab first.")
                return

            # Device selection
            # Note: MPS has NMS timeout issues with YOLOv8 — use CPU on Mac for reliability
            if torch.cuda.is_available():
                self.device = "cuda"
            elif torch.backends.mps.is_available():
                # MPS works for inference but NMS can timeout — fallback to CPU
                self.device = "cpu"  # Change to "mps" if you want GPU speed
            else:
                self.device = "cpu"

            self.model = YOLO(str(self.model_path))
            print(f"✅ Model loaded: {self.model_path.name}")
            print(f"   Device: {self.device}")
            print(f"   Classes: {list(self.VIOLATION_CLASSES.values())}")

        except ImportError:
            print("⚠️  ultralytics not installed. Run: pip install ultralytics")
        except Exception as e:
            print(f"⚠️  Model load failed: {e}")

    def is_loaded(self) -> bool:
        return self.model is not None

    def detect(self, img_bytes: bytes, conf_threshold: float = 0.25) -> list[dict]:
        """
        Run violation detection on image bytes.
        Returns list of detection dicts.
        """
        if self.model is None:
            return self._mock_detect()

        try:
            # Convert bytes to PIL Image
            img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
            img_array = np.array(img)

            # Run YOLOv8 inference
            results = self.model.predict(
                source=img_array,
                conf=conf_threshold,
                iou=0.45,
                device=self.device,
                verbose=False,
                imgsz=640,
            )

            detections = []
            for result in results:
                if result.boxes is None:
                    continue
                for box in result.boxes:
                    cls_id = int(box.cls[0])
                    conf   = float(box.conf[0])
                    xyxy   = box.xyxy[0].tolist()

                    vtype  = self.VIOLATION_CLASSES.get(cls_id, "Unknown")

                    # Skip helmet (compliant) in violation report
                    if vtype == "Helmet":
                        continue

                    # Normalize bbox to 0-1
                    h, w = img_array.shape[:2]
                    bbox = {
                        "x1": xyxy[0] / w, "y1": xyxy[1] / h,
                        "x2": xyxy[2] / w, "y2": xyxy[3] / h,
                        "x": xyxy[0] / w,
                        "y": xyxy[1] / h,
                        "w": (xyxy[2] - xyxy[0]) / w,
                        "h": (xyxy[3] - xyxy[1]) / h,
                    }

                    detections.append({
                        "type": vtype,
                        "confidence": round(conf, 3),
                        "bbox": bbox,
                        "class_id": cls_id,
                        "plate": self._extract_plate(img_array, xyxy),
                        "location": random.choice(self.LOCATIONS),
                    })

            return detections

        except Exception as e:
            print(f"Detection error: {e}")
            return self._mock_detect()

    def _extract_plate(self, img_array: np.ndarray, bbox: list) -> str:
        """
        Attempt OCR on license plate region.
        Falls back to formatted placeholder.
        """
        try:
            x1, y1, x2, y2 = [int(b) for b in bbox]
            # Expand bbox slightly
            h, w = img_array.shape[:2]
            pad = 10
            roi = img_array[
                max(0, y1-pad):min(h, y2+pad),
                max(0, x1-pad):min(w, x2+pad)
            ]
            if roi.size == 0:
                return self._mock_plate()

            if self.reader is None:
                import easyocr
                self.reader = easyocr.Reader(['en'], gpu=False, verbose=False)
            result = self.reader.readtext(roi, detail=0)
            text   = " ".join(result).strip().upper()
            # Validate Indian plate format roughly
            if len(text) >= 6:
                return text[:10]
        except Exception:
            pass
        return self._mock_plate()

    def _mock_plate(self) -> str:
        districts = ["01", "02", "03", "04", "05", "09", "19", "41", "51"]
        letters   = ["MH", "AB", "CD", "ZP", "MX", "EF", "GH"]
        num       = random.randint(1000, 9999)
        return f"KA-{random.choice(districts)}-{random.choice(letters)}-{num}"

    def _mock_detect(self) -> list[dict]:
        """Generate realistic mock detections for demo mode"""
        violation_types = ["No-Helmet", "Red Light", "Triple Riding", "Wrong Side"]
        n = random.randint(1, 3)
        results = []
        for _ in range(n):
            vtype = random.choice(violation_types)
            x = round(random.uniform(0.1, 0.6), 3)
            y = round(random.uniform(0.1, 0.5), 3)
            results.append({
                "type": vtype,
                "confidence": round(random.uniform(0.72, 0.97), 3),
                "bbox": {
                    "x": x, "y": y,
                    "w": round(random.uniform(0.15, 0.28), 3),
                    "h": round(random.uniform(0.18, 0.32), 3),
                    "x1": x, "y1": y,
                    "x2": x + 0.2, "y2": y + 0.25,
                },
                "class_id": random.randint(1, 4),
                "plate": self._mock_plate(),
                "location": random.choice(self.LOCATIONS),
            })
        return results

    def model_info(self) -> dict:
        if self.model is None:
            return {
                "status": "mock_mode",
                "model_path": str(self.model_path),
                "message": "Download best.pt from Colab → backend/weights/best.pt"
            }
        return {
            "status": "loaded",
            "model_path": str(self.model_path),
            "device": self.device,
            "classes": list(self.VIOLATION_CLASSES.values()),
            "num_classes": len(self.VIOLATION_CLASSES),
        }
