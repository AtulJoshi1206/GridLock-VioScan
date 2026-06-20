"""
evidence.py — Annotated Evidence Image Generator
Draws detection boxes, labels, VSI scores on images
"""

import io
import uuid
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import random


# Violation colors (BGR → RGB for PIL)
VIOLATION_COLORS = {
    "No-Helmet":       (244, 63,  94),   # rose
    "Red Light":       (139, 92, 246),   # violet
    "Triple Riding":   (249, 115, 22),   # orange
    "Wrong Side":      (6,  182, 212),   # cyan
    "No Seatbelt":     (16, 185, 129),   # emerald
    "Stop Line":       (245, 158, 11),   # amber
    "Illegal Parking": (59, 130, 246),   # blue
}


class EvidenceGenerator:
    def __init__(self, evidence_dir: Path):
        self.evidence_dir = evidence_dir
        self.evidence_dir.mkdir(exist_ok=True)

    def annotate(self, img_bytes: bytes, detections: list, evidence_id: str) -> Path:
        """
        Draw detection boxes + labels on image.
        Save annotated image and return path.
        """
        try:
            img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
            draw = ImageDraw.Draw(img, "RGBA")
            w, h = img.size

            for det in detections:
                vtype = det.get("type", "Unknown")
                conf  = det.get("confidence", 0.0)
                bbox  = det.get("bbox", {})
                plate = det.get("plate", "")
                vsi   = det.get("vsi_score", 0.0)

                color = VIOLATION_COLORS.get(vtype, (148, 163, 184))
                r, g, b = color

                # Compute pixel coordinates
                x1 = int(bbox.get("x1", bbox.get("x", 0.1)) * w)
                y1 = int(bbox.get("y1", bbox.get("y", 0.1)) * h)
                x2 = int(bbox.get("x2", x1/w + bbox.get("w", 0.2)) * w)
                y2 = int(bbox.get("y2", y1/h + bbox.get("h", 0.25)) * h)

                # Box with semi-transparent fill
                draw.rectangle([x1, y1, x2, y2], outline=(r, g, b, 255), width=3)
                draw.rectangle([x1, y1, x2, y2], fill=(r, g, b, 30))

                # Corner marks
                clen = min(20, (x2-x1)//4, (y2-y1)//4)
                for cx, cy, dx, dy in [(x1,y1,1,1),(x2,y1,-1,1),(x1,y2,1,-1),(x2,y2,-1,-1)]:
                    draw.line([(cx, cy), (cx+dx*clen, cy)], fill=(r,g,b,255), width=3)
                    draw.line([(cx, cy), (cx, cy+dy*clen)], fill=(r,g,b,255), width=3)

                # Label background
                label = f"{vtype} {conf*100:.0f}%"
                label_y = max(0, y1 - 26)
                draw.rectangle([x1, label_y, x1 + len(label)*8 + 10, label_y + 22],
                               fill=(r, g, b, 220))

                # Label text
                draw.text((x1 + 5, label_y + 3), label, fill=(255, 255, 255))

                # VSI badge (bottom of box)
                if vsi:
                    vsi_label = f"VSI: {vsi:.1f}"
                    draw.rectangle([x1, y2 - 22, x1 + 80, y2],
                                  fill=(20, 20, 40, 200))
                    draw.text((x1 + 5, y2 - 19), vsi_label, fill=(r, g, b))

                # Plate text below box
                if plate:
                    draw.rectangle([x1, y2 + 2, x1 + len(plate)*8 + 10, y2 + 22],
                                  fill=(10, 10, 20, 200))
                    draw.text((x1 + 5, y2 + 4), plate, fill=(200, 200, 200))

            # Watermark
            draw.rectangle([0, 0, w, 24], fill=(8, 13, 26, 180))
            timestamp = __import__('datetime').datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            draw.text((8, 4), f"VioScan AI  |  Evidence #{evidence_id}  |  {timestamp}", fill=(148, 163, 184))

            # Save
            out_path = self.evidence_dir / f"{evidence_id}.jpg"
            img.save(str(out_path), "JPEG", quality=90)
            return out_path

        except Exception as e:
            print(f"Evidence generation error: {e}")
            # Return placeholder path
            return self.evidence_dir / f"{evidence_id}.jpg"

    def get_path(self, evidence_id: str) -> Path:
        path = self.evidence_dir / f"{evidence_id}.jpg"
        return path if path.exists() else None
