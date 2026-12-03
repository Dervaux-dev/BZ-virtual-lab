import math
from typing import Dict, Any, List

import numpy as np
import sympy as sp

def simulate_chemistry(items: List[Dict[str, Any]]) -> Dict[str, Any]:
    reagents: Dict[str, Dict[str, Any]] = {
        "water": {"ph": 7.0, "type": "neutral"},
        "hydrochloric-acid": {"ph": 1.0, "type": "acid"},
        "sulfuric-acid": {"ph": 1.0, "type": "acid"},
        "sodium-hydroxide": {"ph": 13.0, "type": "base"},
        "potassium-hydroxide": {"ph": 13.0, "type": "base"},
        "acetic-acid": {"ph": 3.0, "type": "acid"},
        "ammonia": {"ph": 11.0, "type": "base"},
        "sodium-bicarbonate": {"ph": 8.0, "type": "base"},
    }

    readings = []
    log = []
    acid_volumes: List[float] = []
    base_volumes: List[float] = []

    for item in items:
        props = item.get("props", {})
        contents = props.get("contents", "none")
        vol = float(props.get("volume", 0.0))
        label = item.get("label") or item.get("typeId", "vessel")

        if contents in reagents:
            reg = reagents[contents]
            readings.append({"label": f"{label} pH", "value": f"{reg['ph']:.1f}"})
            readings.append({"label": f"{label} volume", "value": f"{vol:.0f}", "unit": "ml"})
            log.append({"level": "info", "message": f"{label} contains {contents} ({vol:.0f}ml)"})

            if reg["type"] == "acid":
                acid_volumes.append(vol)
            elif reg["type"] == "base":
                base_volumes.append(vol)

    total_acid_vol = float(np.sum(acid_volumes)) if acid_volumes else 0.0
    total_base_vol = float(np.sum(base_volumes)) if base_volumes else 0.0

    if total_acid_vol > 0 and total_base_vol > 0:
        total_vol = total_acid_vol + total_base_vol
        excess = abs(total_acid_vol - total_base_vol)
        if total_vol > 0 and excess > 1e-9:
            ratio = excess / total_vol
            ph = -math.log10(ratio) if total_acid_vol > total_base_vol else 14.0 + math.log10(ratio)
            ph = max(0.0, min(14.0, ph))
        else:
            ph = 7.0
        readings.append({"label": "Mixture pH", "value": f"{ph:.2f}"})
        log.append({"level": "info", "message": f"Neutralisation completed. Combined pH: {ph:.2f}"})

    return {
        "status": "completed",
        "readings": readings,
        "log": log,
        "charts": []
    }

def simulate_physics(items: List[Dict[str, Any]]) -> Dict[str, Any]:
    readings = []
    log = []

    for item in items:
        tid = item.get("typeId")
        props = item.get("props", {})
        label = item.get("label") or tid

        if tid == "pendulum":
            length = float(props.get("length", 1.0))
            g = float(props.get("gravity", 9.81))
            period = float(2.0 * math.pi * np.sqrt(length / g))
            readings.append({"label": f"{label} period", "value": f"{period:.3f}", "unit": "s"})
            readings.append({"label": f"{label} frequency", "value": f"{(1.0/period):.3f}", "unit": "Hz"})
            log.append({"level": "info", "message": f"T = 2π√(L/g) = {period:.3f}s"})

        elif tid == "spring":
            mass = float(props.get("mass", 0.5))
            k = float(props.get("constant", 20.0))
            period = float(2.0 * math.pi * np.sqrt(mass / k))
            readings.append({"label": f"{label} period", "value": f"{period:.3f}", "unit": "s"})
            log.append({"level": "info", "message": f"Spring period T = {period:.3f}s"})

        elif tid == "lens":
            f = float(props.get("focalLength", 20.0))
            do = float(props.get("objectDistance", 50.0))
            focal, object_distance, image_distance = sp.symbols("f do di", real=True)
            solutions = []
            if abs(f) > 1e-9 and abs(do) > 1e-9 and abs(f - do) > 1e-9:
                solutions = sp.solve(
                    sp.Eq(1 / focal, 1 / object_distance + 1 / image_distance),
                    image_distance,
                )
            if solutions:
                di = float(solutions[0].subs({focal: f, object_distance: do}))
                if math.isfinite(di):
                    mag = -di / do
                    readings.append({"label": f"{label} image distance", "value": f"{di:.2f}", "unit": "cm"})
                    readings.append({"label": f"{label} magnification", "value": f"{mag:.2f}", "unit": "x"})

    # Circuit check
    battery = next((i for i in items if i.get("typeId") == "battery"), None)
    resistor = next((i for i in items if i.get("typeId") == "resistor"), None)
    if battery and resistor:
        v = float(battery.get("props", {}).get("voltage", 9.0))
        r = float(resistor.get("props", {}).get("resistance", 100.0))
        if r > 0:
            i = v / r
            p = v * i
            readings.append({"label": "Current", "value": f"{(i * 1000):.2f}", "unit": "mA"})
            readings.append({"label": "Power", "value": f"{p:.3f}", "unit": "W"})
            log.append({"level": "info", "message": f"Ohm's Law: I = {v}/{r} = {(i * 1000):.2f}mA"})

    return {
        "status": "completed",
        "readings": readings,
        "log": log,
        "charts": []
    }
