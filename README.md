# VioScan AI 🚦
## AI-Powered Traffic Violation Intelligence System
### Gridlock Hackathon 2.0 — Round 2 · Theme 3 · Flipkart

---

## 📌 Project Overview
VioScan AI is a state-of-the-art end-to-end computer vision and artificial intelligence system designed to **automatically detect, classify, and verify traffic violations** from camera feeds. By combining edge-based object detection (**YOLOv8**) with cloud-based Large Multimodal Models (**Gemini Vision API**), VioScan AI achieves enterprise-grade enforcement accuracy while providing comprehensive safety analytics on a premium, interactive glassmorphic dashboard.

### Key Innovations

1. **Blended Hybrid Inference (YOLOv8x + Gemini Vision)**
   * High-speed local screening is handled by a custom-trained **YOLOv8x** model (`backend/weights/best.pt`).
   * Results are verified and refined on-the-fly using the **Gemini Vision API** (using model rotation and rate-limit fallback keys).
   * Gemini serves as the final ground-truth authority: it filters out model false-positives and estimates precise coordinates for missing violations.
   
2. **VioScan Severity Index (VSI)**
   ```
   VSI = α·C + β·H + γ·T + δ·R   (score 0-10)
   
   C = Model Confidence     (α = 0.35)
   H = Historical Recurrence (β = 0.25)
   T = Time-of-Day Risk     (γ = 0.20)
   R = Road Zone Factor     (δ = 0.20)
   ```
   Instead of simple binary detection, VioScan AI computes a mathematical hazard index for each violation, enabling priority-based enforcement.

3. **Dynamic Fine Waiver Engine**
   * If a violation is detected with **less than 50% confidence**, the system automatically waives the fine visually and database-side to ensure compliance with strict legal standards.

4. **Fast EasyOCR Caching**
   * The OCR engine is initialized lazily and cached globally, bringing down inference latencies to **under 5 seconds** even with multiple concurrent license plate extractions.

5. **Visual Screening Pipeline**
   * Frontend hides raw results during a **1.8-second screening animation**, simulating an active security screening process.

---

## 🏗️ Architecture

```
                       [ Input Media (Image/Video) ]
                                    │
                                    ▼
                         [ Preprocessing Engine ]
                                    │
                                    ▼
                         [ YOLOv8x Object Detector ]
                                    │
                                    ▼
                     [ Gemini Vision Verification API ]
                                    │
                ┌───────────────────┴───────────────────┐
                ▼                                       ▼
    (Filter False Positives)                 (Extract Missing Violations)
                │                                       │
                └───────────────────┬───────────────────┘
                                    ▼
                        [ EasyOCR License Plate ]
                                    │
                                    ▼
                       [ VSI Score Calculation ]
                                    │
                                    ▼
                       [ Fine Waiver Evaluation ]
                                    │
                                    ▼
                     [ Evidence Generator (PIL) ]
                                    │
                                    ▼
                     [ SQLite DB & Glassmorphic UI ]
```

---

## 📊 Model Performance

| Metric | Baseline (YOLOv8s) | Upgraded (YOLOv8x) |
|--------|--------------------|--------------------|
| **mAP@50** | 73.6% | **99.1%** |
| **mAP@50-95** | - | **86.3%** |
| **Precision** | 85.8% | **97.2%** |
| **Recall** | 75.3% | **100.0%** |
| **OCR Cache Speed** | ~18s total | **< 5.0s total** |

---

## 🖥️ Interactive Dashboard Features
* **Live Violations Feed:** Simulates real-time violations reporting at various traffic junctions.
* **Interactive Hotspot Heatmap:** Highlighting high-frequency zones in Bengaluru (MG Road, Koramangala, etc.).
* **Visual Analytics Panel:** Powered by `chart.js` rendering historical bar and donut charts.
* **System Settings Sidebar:** Quick setup panel for Gemini API keys.

---

## 🚀 Running Locally

You can launch the entire stack (both backend and frontend servers) with a single command:

```bash
chmod +x run.sh
./run.sh
```
This automatically installs backend requirements, starts the FastAPI server on `http://localhost:8000`, and hosts the static dashboard on `http://localhost:5500`.

*For more details, check out the [Local Run Guide (LOCAL_RUN.md)](file:///Users/atuljoshi/Documents/Projects/GridLock/LOCAL_RUN.md).*

---

## 🎯 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/detect` | Upload image → Blended YOLO+Gemini violations JSON |
| `GET`  | `/api/violations` | List all records |
| `GET`  | `/api/stats` | Dashboard statistics |
| `GET`  | `/api/evidence/{id}` | Retrieve annotated evidence image |
| `GET`  | `/api/model` | Model info & status |

---

## 🏆 Violations Supported
* 🪖 **Helmet / No-Helmet** compliance
* 🔴 **Red Light** violation  
* 🏍️ **Triple Riding**
* ↩️ **Wrong Side** driving
* 🔓 **No Seatbelt**
* ⛔ **Stop Line** violation
* 🅿️ **Illegal Parking**

---

## 👤 Team
* **Atul Joshi** — Solo Submission  
* Gridlock Hackathon 2.0 · June 2026
