#!/usr/bin/env python3
"""
Quick local test of VioScan model on Mac M4
Run: python3 test_model.py
"""
from ultralytics import YOLO
import numpy as np
import torch
import time

MODEL_PATH = "backend/weights/best.pt"

def main():
    print("\n🔍 Loading VioScan model...")
    model = YOLO(MODEL_PATH)

    device = "mps" if torch.backends.mps.is_available() else "cpu"
    print(f"   Device  : {device}")
    print(f"   Classes : {list(model.names.values())}")

    # Inference speed test
    dummy = np.random.randint(0, 255, (640, 640, 3), dtype=np.uint8)
    
    print("\n⚡ Running speed test (10 frames)...")
    times = []
    for _ in range(10):
        t0 = time.time()
        model.predict(dummy, conf=0.5, verbose=False, device=device)
        times.append((time.time() - t0) * 1000)
    
    avg_ms = sum(times) / len(times)
    fps = 1000 / avg_ms

    print(f"""
╔══════════════════════════════════════╗
║      VioScan AI — Model Report      ║
╠══════════════════════════════════════╣
║  Status:    ✅ READY                ║
║  Device:    {device:<26} ║
║  Avg Speed: {avg_ms:.1f}ms/frame              ║
║  FPS:       {fps:.1f} fps                    ║
║  Classes:   {list(model.names.values())}   ║
╚══════════════════════════════════════╝
    """)
    
    print("✅ Model is ready for backend!")
    print("   Next: cd backend && python3 main.py")

if __name__ == "__main__":
    main()
