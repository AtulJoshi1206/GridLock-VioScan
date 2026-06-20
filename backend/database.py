"""
database.py — SQLite Database for VioScan AI
Stores violation records with full metadata
"""

import sqlite3
import json
from pathlib import Path
from dataclasses import dataclass, asdict
from datetime import datetime, date
from typing import Optional
import random


DB_PATH = Path("vioscan.db")


@dataclass
class ViolationRecord:
    id:             str
    violation_type: str
    confidence:     float
    plate:          str
    location:       str
    vsi_score:      float
    severity:       str
    fine:           int
    evidence_path:  str
    timestamp:      str

    def dict(self):
        return asdict(self)


class Database:
    def __init__(self, db_path: Path = DB_PATH):
        self.db_path = db_path
        self._init()

    def _init(self):
        """Initialize tables"""
        with self._conn() as conn:
            conn.execute("""
                CREATE TABLE IF NOT EXISTS violations (
                    id             TEXT PRIMARY KEY,
                    violation_type TEXT NOT NULL,
                    confidence     REAL NOT NULL,
                    plate          TEXT,
                    location       TEXT,
                    vsi_score      REAL,
                    severity       TEXT,
                    fine           INTEGER,
                    evidence_path  TEXT,
                    timestamp      TEXT NOT NULL
                )
            """)
            # Seed with demo data if empty
            if conn.execute("SELECT COUNT(*) FROM violations").fetchone()[0] == 0:
                self._seed_demo_data(conn)

    def _conn(self):
        return sqlite3.connect(str(self.db_path))

    def insert(self, record: ViolationRecord):
        with self._conn() as conn:
            conn.execute("""
                INSERT OR REPLACE INTO violations VALUES
                (?,?,?,?,?,?,?,?,?,?)
            """, (
                record.id, record.violation_type, record.confidence,
                record.plate, record.location, record.vsi_score,
                record.severity, record.fine, record.evidence_path,
                record.timestamp
            ))

    def get_all(self, limit=50, type_filter=None, severity_filter=None):
        query = "SELECT * FROM violations WHERE 1=1"
        params = []
        if type_filter:
            query += " AND violation_type = ?"
            params.append(type_filter)
        if severity_filter:
            query += " AND severity = ?"
            params.append(severity_filter)
        query += " ORDER BY timestamp DESC LIMIT ?"
        params.append(limit)

        with self._conn() as conn:
            rows = conn.execute(query, params).fetchall()
        return [self._row_to_record(r) for r in rows]

    def get_stats(self):
        with self._conn() as conn:
            total      = conn.execute("SELECT COUNT(*) FROM violations").fetchone()[0]
            helmet     = conn.execute("SELECT COUNT(*) FROM violations WHERE violation_type='No-Helmet'").fetchone()[0]
            red_light  = conn.execute("SELECT COUNT(*) FROM violations WHERE violation_type='Red Light'").fetchone()[0]
            fine_total = conn.execute("SELECT COALESCE(SUM(fine),0) FROM violations").fetchone()[0]

            # Type breakdown
            rows = conn.execute("""
                SELECT violation_type, COUNT(*) as cnt
                FROM violations GROUP BY violation_type
                ORDER BY cnt DESC
            """).fetchall()
            type_breakdown = [{"type": r[0], "count": r[1]} for r in rows]

            # Top zones
            zone_rows = conn.execute("""
                SELECT location, COUNT(*) as cnt
                FROM violations GROUP BY location
                ORDER BY cnt DESC LIMIT 5
            """).fetchall()
            top_zones = [{"zone": r[0], "count": r[1]} for r in zone_rows]

        # Hourly trend (simulated for demo)
        hourly = [
            {"hour": f"{h:02d}:00", "count": random.randint(20, 200)}
            for h in range(0, 24, 2)
        ]

        return {
            "total":          total,
            "helmet":         helmet,
            "red_light":      red_light,
            "fine_total":     fine_total,
            "type_breakdown": type_breakdown,
            "top_zones":      top_zones,
            "hourly":         hourly,
        }

    def _row_to_record(self, row) -> ViolationRecord:
        return ViolationRecord(*row)

    def _seed_demo_data(self, conn):
        """Seed realistic demo data for hackathon demo"""
        types     = ["No-Helmet", "Red Light", "Triple Riding", "Wrong Side", "No Seatbelt", "Illegal Parking"]
        locations = ["MG Road", "Koramangala", "Whitefield", "Marathahalli", "Hebbal",
                     "Rajajinagar", "Jayanagar", "BTM Layout", "Indiranagar", "Electronic City"]
        plates    = [f"KA-0{random.randint(1,9)}-{chr(random.randint(65,90))}{chr(random.randint(65,90))}-{random.randint(1000,9999)}"
                     for _ in range(50)]
        fines     = {"No-Helmet": 1000, "Red Light": 1500, "Triple Riding": 2000,
                     "Wrong Side": 2500, "No Seatbelt": 1000, "Illegal Parking": 750}
        severities = ["HIGH", "MED", "LOW"]

        import uuid
        for i in range(50):
            vtype = random.choice(types)
            conn.execute("""
                INSERT INTO violations VALUES (?,?,?,?,?,?,?,?,?,?)
            """, (
                str(uuid.uuid4())[:8].upper(),
                vtype,
                round(random.uniform(0.72, 0.97), 3),
                random.choice(plates),
                random.choice(locations),
                round(random.uniform(3.0, 9.5), 2),
                random.choice(severities),
                fines.get(vtype, 500),
                f"evidence/{i}.jpg",
                f"2026-06-22T{random.randint(6,22):02d}:{random.randint(0,59):02d}:00"
            ))
