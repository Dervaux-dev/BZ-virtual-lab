import json
from pathlib import Path

from fastapi import APIRouter, Query

from ..errors import ApiError

router = APIRouter(prefix="/catalog", tags=["catalog"])

catalog_path = Path(__file__).resolve().parents[1] / "data" / "catalog.json"
with catalog_path.open(encoding="utf-8-sig") as catalog_file:
    catalog = json.load(catalog_file)

subjects = [subject["id"] for subject in catalog["subjects"]]


@router.get("/subjects")
def get_subjects():
    return {"data": catalog["subjects"]}


@router.get("/items")
def get_items(subject: str | None = Query(default=None)):
    if subject is None:
        return {"data": catalog["itemTypes"]}
    if subject not in subjects:
        raise ApiError(400, "Unknown subject. Use chemistry, biology or physics.", "INVALID_SUBJECT")
    return {"data": [item for item in catalog["itemTypes"] if item["subject"] == subject]}
