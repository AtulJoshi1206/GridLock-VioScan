# ╔══════════════════════════════════════════════════════════╗
# ║        VioScan AI — Google Colab Training Script        ║
# ║    Copy-paste this ENTIRE file into a Colab notebook    ║
# ╚══════════════════════════════════════════════════════════╝
#
# STEP 0 — GPU check karo (Runtime > Change runtime type > T4 GPU)

# ─────────────────────────────────────────
# CELL 1: Install packages
# ─────────────────────────────────────────
# !pip install ultralytics roboflow -q

from ultralytics import YOLO
import os, glob, shutil
from IPython.display import display, Image as IPImage

print("✅ Ultralytics version:", __import__('ultralytics').__version__)


# ─────────────────────────────────────────
# CELL 2: Google Drive mount (model save ke liye)
# ─────────────────────────────────────────
from google.colab import drive
drive.mount('/content/drive')

SAVE_DIR = '/content/drive/MyDrive/VioScan_Model'
os.makedirs(SAVE_DIR, exist_ok=True)
print(f"✅ Save directory: {SAVE_DIR}")


# ─────────────────────────────────────────
# CELL 3: Dataset Download (2 options)
# ─────────────────────────────────────────

# ── OPTION A: Roboflow se download (API key chahiye)
# roboflow.com pe FREE account banao → Settings → API Key copy karo

USE_ROBOFLOW = True   # False karo agar direct ZIP hai

if USE_ROBOFLOW:
    from roboflow import Roboflow
    
    API_KEY = "YOUR_API_KEY_HERE"   # ← YAHAN APNI KEY DALO
    
    rf = Roboflow(api_key=API_KEY)
    project = rf.workspace("indian-institute-of-technology-goa").project("helmet-no-helmet-jczzw")
    version  = project.version(1)
    dataset  = version.download("yolov8")
    
    DATA_YAML = dataset.location + "/data.yaml"
    print(f"✅ Dataset downloaded at: {dataset.location}")
    print(f"   data.yaml: {DATA_YAML}")

else:
    # ── OPTION B: Manual ZIP upload
    # Roboflow pe jao → dataset → Download → YOLOv8 format → ZIP download karo
    # Phir Colab Files panel mein upload karo → /content/ mein
    
    # !unzip /content/helmet-no-helmet-jczzw.zip -d /content/datasets/helmet
    DATA_YAML = "/content/datasets/helmet/data.yaml"
    print(f"Using manual dataset at: {DATA_YAML}")


# ─────────────────────────────────────────
# CELL 4: Dataset verify karo
# ─────────────────────────────────────────
import yaml

with open(DATA_YAML) as f:
    cfg = yaml.safe_load(f)

print("\n📁 Dataset Config:")
print(f"   Classes ({cfg['nc']}): {cfg['names']}")

# Count images
base = os.path.dirname(DATA_YAML)
for split in ['train', 'valid', 'test']:
    img_dir = os.path.join(base, split, 'images')
    if os.path.exists(img_dir):
        count = len(glob.glob(img_dir + '/*'))
        print(f"   {split}: {count} images")


# ─────────────────────────────────────────
# CELL 5: MODEL TRAIN KARO
# ─────────────────────────────────────────
# YOLOv8s = small model (fast, good accuracy)
# epochs=100, imgsz=640, batch=16 → T4 GPU pe ~15-20 min

model = YOLO('yolov8s.pt')   # Pretrained weights download hoga

results = model.train(
    data     = DATA_YAML,
    epochs   = 100,
    imgsz    = 640,
    batch    = 16,
    patience = 15,            # Early stopping
    conf     = 0.25,
    iou      = 0.7,
    device   = 'cuda',        # GPU use karo
    project  = '/content/runs',
    name     = 'helmet_vioscan',
    save     = True,
    plots    = True,
    verbose  = True,
)

print("\n🎯 Training complete!")
best_pt = '/content/runs/helmet_vioscan/weights/best.pt'
print(f"   Best model: {best_pt}")


# ─────────────────────────────────────────
# CELL 6: VALIDATE karo — accuracy check
# ─────────────────────────────────────────
model_best = YOLO(best_pt)
metrics    = model_best.val(conf=0.5, iou=0.6)

map50    = metrics.box.map50
map5095  = metrics.box.map
precision = metrics.box.mp
recall   = metrics.box.mr

print("\n" + "═"*45)
print("  📊 VALIDATION RESULTS")
print("═"*45)
print(f"  mAP@50      : {map50:.3f}  (target > 0.70)")
print(f"  mAP@50-95   : {map5095:.3f}")
print(f"  Precision   : {precision:.3f}  (target > 0.80)")
print(f"  Recall      : {recall:.3f}")
print("═"*45)

if map50 > 0.70:
    print("  ✅ MODEL READY FOR PRODUCTION!")
else:
    print("  ⚠️  Low accuracy — train karo aur epochs badhaao")


# ─────────────────────────────────────────
# CELL 7A: IMAGE DETECTION test karo
# ─────────────────────────────────────────
# Sample images se test
test_img_dir = os.path.join(os.path.dirname(DATA_YAML), 'test/images')
test_imgs    = glob.glob(test_img_dir + '/*')[:5]   # 5 images

if test_imgs:
    preds = model_best.predict(
        source    = test_imgs,
        conf      = 0.5,       # ← IMPORTANT: 0.5+ rakho — helmet pe false detection rokne ke liye
        iou       = 0.5,
        save      = True,
        project   = '/content/test_results',
        name      = 'images',
        save_conf = True,
    )

    print("\n📸 Image Detection Results:")
    for r in preds:
        boxes = r.boxes
        if boxes is not None and len(boxes) > 0:
            for b in boxes:
                cls  = model_best.names[int(b.cls)]
                conf = float(b.conf)
                print(f"   Detected: {cls} ({conf:.1%})")
        else:
            print("   No violations detected ✅")

    # Show first result
    result_imgs = glob.glob('/content/test_results/images/*')
    if result_imgs:
        display(IPImage(result_imgs[0]))
else:
    print("⚠️ No test images found")


# ─────────────────────────────────────────
# CELL 7B: VIDEO DETECTION test karo
# ─────────────────────────────────────────
# Apna video upload karo /content/ mein pehle
# Ya YouTube se download karo:
# !pip install yt-dlp -q
# !yt-dlp -f "best[ext=mp4][height<=480]" "https://www.youtube.com/watch?v=TRAFFIC_VIDEO_ID" -o /content/traffic.mp4

VIDEO_PATH = '/content/traffic.mp4'   # ← Apna video yahan

if os.path.exists(VIDEO_PATH):
    video_results = model_best.predict(
        source    = VIDEO_PATH,
        conf      = 0.5,
        iou       = 0.5,
        save      = True,
        project   = '/content/test_results',
        name      = 'video_out',
        stream    = True,    # Memory efficient
        save_conf = True,
    )

    total_frames     = 0
    violation_frames = 0
    violation_counts = {}

    for frame_result in video_results:
        total_frames += 1
        if frame_result.boxes and len(frame_result.boxes) > 0:
            violation_frames += 1
            for b in frame_result.boxes:
                cls = model_best.names[int(b.cls)]
                violation_counts[cls] = violation_counts.get(cls, 0) + 1

    print("\n🎥 VIDEO Detection Summary:")
    print(f"   Total frames  : {total_frames}")
    print(f"   Violation frames: {violation_frames}")
    print(f"   Detection counts:")
    for cls, count in sorted(violation_counts.items(), key=lambda x: -x[1]):
        print(f"      {cls}: {count} frames")

    out_video = glob.glob('/content/test_results/video_out/*.mp4')
    if out_video:
        print(f"\n✅ Annotated video saved: {out_video[0]}")
else:
    print(f"⚠️ Video not found at {VIDEO_PATH}")
    print("   Upload karo ya download script use karo (CELL 7B comment mein hai)")


# ─────────────────────────────────────────
# CELL 8: SAVE & DOWNLOAD best.pt
# ─────────────────────────────────────────
from google.colab import files as colab_files

# Google Drive mein bhi copy karo (backup)
drive_path = f"{SAVE_DIR}/best.pt"
shutil.copy(best_pt, drive_path)
print(f"✅ Saved to Drive: {drive_path}")

# Local download
print("\n⬇️  Downloading best.pt to your computer...")
colab_files.download(best_pt)

print("\n✅ DONE! Steps after download:")
print("   1. best.pt ko /Users/atuljoshi/Documents/Projects/GridLock/backend/weights/ mein daalo")
print("   2. Backend restart karo: python3 main.py")
print("   3. Dashboard pe real detection test karo!")


# ─────────────────────────────────────────
# CELL 9: (OPTIONAL) Training graphs dekho
# ─────────────────────────────────────────
results_dir = '/content/runs/helmet_vioscan'

for plot in ['results.png', 'confusion_matrix.png', 'PR_curve.png']:
    path = os.path.join(results_dir, plot)
    if os.path.exists(path):
        print(f"\n📊 {plot}:")
        display(IPImage(path))
