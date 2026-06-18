# VioScan AI 🚦
## AI-Powered Traffic Violation Intelligence System
### Gridlock Hackathon 2.0 — Round 2 · Theme 3 · Flipkart

---

## 📌 Project Overview

VioScan AI is an end-to-end computer vision system that **automatically detects, classifies, and quantifies traffic violations** from camera footage. Built for Bengaluru's traffic enforcement needs.

### Key Innovation — VioScan Severity Index (VSI)
```
VSI = α·C + β·H + γ·T + δ·R   (score 0-10)

C = Model Confidence     (α = 0.35)
H = Historical Recurrence (β = 0.25)
T = Time-of-Day Risk     (γ = 0.20)
R = Road Zone Factor     (δ = 0.20)
```
Unlike competitors who just detect, **VioScan quantifies danger** enabling priority-based enforcement.

---

## 🏗️ Architecture

```
Camera/Upload → Preprocessing → YOLOv8s Detection → 
→ Violation Classifier → License Plate OCR → 
→ VSI Scorer → Evidence Generator → Dashboard + Alerts
```

---

## 📊 Model Performance

| Metric | Score |
|--------|-------|
| mAP@50 | 73.6% |
| Precision | 85.8% |
| Recall | 75.3% |
| Speed | ~11ms/frame |
| Dataset | IIT Goa Helmet Dataset (834 train images) |

---

## 🚀 Running Locally

### 1. Install dependencies
```bash
pip install -r backend/requirements.txt
```

### 2. Add model weights
```bash
# Put your best.pt here:
backend/weights/best.pt
```

### 3. Start backend
```bash
cd backend
python3 main.py
# API running at http://localhost:8000
```

### 4. Open frontend
```bash
# Just open index.html in browser
open index.html
# OR serve it:
python3 -m http.server 3000
```

### 5. Test model
```bash
python3 test_model.py
```

---

## 📁 Project Structure

```
vioscan-ai/
├── index.html              # Main dashboard (GitHub Pages)
├── styles.css              # Complete styling
├── app.js                  # Dashboard + detection logic
├── test_model.py           # Local model test
├── backend/
│   ├── main.py             # FastAPI server
│   ├── detector.py         # YOLOv8 inference engine
│   ├── severity.py         # VSI scoring algorithm
│   ├── evidence.py         # Image annotation
│   ├── database.py         # SQLite storage
│   ├── weights/
│   │   └── best.pt         # Trained model (download from Colab)
│   └── requirements.txt
└── README.md
```

---

## 🎯 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/detect` | Upload image → violations JSON |
| `GET`  | `/api/violations` | List all records |
| `GET`  | `/api/stats` | Dashboard statistics |
| `GET`  | `/api/evidence/{id}` | Annotated evidence image |
| `GET`  | `/api/model` | Model info & status |

---

## 🏆 Violations Detected

- 🪖 Helmet / No-Helmet compliance
- 🔴 Red light violation  
- 🏍️ Triple riding
- ↩️ Wrong side driving
- 🔓 No seatbelt
- ⛔ Stop line violation
- 🅿️ Illegal parking

---

## 👤 Team

**Atul Joshi** — Solo Submission  
Gridlock Hackathon 2.0 · June 2026
