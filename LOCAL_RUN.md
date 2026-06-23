# VioScan AI — Local Run Guide

This document provides detailed step-by-step instructions on how to set up, configure, and run **VioScan AI** locally on your machine.

---

## 📋 Prerequisites
Ensure you have the following installed:
* **Python 3.10+** (Python 3.12 is highly recommended)
* **pip** (Python package installer)
* **Git** (for version control and repository management)
* A modern web browser (Chrome/Edge/Safari)

---

## ⚙️ Quick Start (Recommended)
We have provided a unified startup script (`run.sh`) that installs dependencies and launches both the backend and frontend servers with a single command.

1. **Make the script executable:**
   ```bash
   chmod +x run.sh
   ```

2. **Run the system:**
   ```bash
   ./run.sh
   ```

This will automatically:
* Check and install Python dependencies.
* Start the FastAPI backend on `http://localhost:8000`.
* Serves the frontend dashboard on `http://localhost:5500`.

---

## 🛠️ Manual Installation & Execution

If you prefer to start the servers manually, follow these steps:

### 1. Set Up Backend Dependencies
Navigate to the `backend/` directory and install the required libraries:
```bash
cd backend
pip install -r requirements.txt
```

### 2. Configure Environment Variables
Create a file named `.env` in the `backend/` directory and configure your Gemini API keys:
```env
GEMINI_API_KEY=your_primary_gemini_api_key
GEMINI_API_KEY_FALLBACK=your_secondary_gemini_api_key
```
*Note: If no API key is provided, the system automatically falls back to local rule-based safety verification heuristics, so it remains fully functional offline.*

### 3. Run FastAPI Backend
Start the FastAPI server using Uvicorn:
```bash
cd backend
python3 main.py
```
The backend will run on `http://localhost:8000`. You can access the API documentation at `http://localhost:8000/docs`.

### 4. Serve the Frontend Dashboard
Open a new terminal window, navigate to the root directory, and serve the frontend files:
```bash
# Using Python's built-in HTTP server
python3 -m http.server 5500
```
Open your browser and navigate to `http://localhost:5500` to view the interactive dashboard.

---

## 🧠 Model Weights
The repository already includes the optimal YOLOv8 model weights inside `backend/weights/best.pt`.
* If you need to swap weights, replace the file at `backend/weights/best.pt` with your new custom-trained `.pt` weights. Uvicorn will automatically reload the application and mount the new weights.

---

## ⚙️ System Verification Flow
1. Open the dashboard at `http://localhost:5500`.
2. Navigate to **Detect Violations** tab.
3. Select any pre-loaded **Sample Traffic Card** or upload your own image.
4. The system will start visual screening (animated processing pipeline) and query both the YOLOv8 object detector and the Gemini Vision API.
5. If the detection confidence is `< 50%`, the system automatically waives the fine visually.
