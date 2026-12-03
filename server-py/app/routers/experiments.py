from typing import Any

from fastapi import APIRouter, Depends, Response

from ..errors import ApiError
from ..models.schemas import ExperimentCreate, ExperimentUpdate
from ..services.billing_service import get_billing_status
from ..services.sim_service import simulate_chemistry, simulate_physics
from ..services.store import get_store
from .auth import get_current_user

router = APIRouter(prefix="/experiments", tags=["experiments"])


def require_lab_access(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    if not get_billing_status(current_user["id"])["hasAccess"]:
        raise ApiError(402, "A school code or active monthly subscription is required", "SUBSCRIPTION_REQUIRED")
    return current_user


@router.get("")
def list_experiments(current_user: dict[str, Any] = Depends(require_lab_access)):
    return {"data": get_store().list_experiments(current_user["id"])}


@router.post("", status_code=201)
def create_experiment(
    payload: ExperimentCreate,
    current_user: dict[str, Any] = Depends(require_lab_access),
):
    fields = payload.model_dump(by_alias=True)
    return {"data": get_store().create_experiment(current_user["id"], fields)}


@router.get("/{experiment_id}")
def get_experiment(
    experiment_id: str,
    current_user: dict[str, Any] = Depends(require_lab_access),
):
    experiment = get_store().find_experiment(experiment_id, current_user["id"])
    if not experiment:
        raise ApiError(404, "Experiment not found", "NOT_FOUND")
    return {"data": experiment}


@router.patch("/{experiment_id}")
def update_experiment(
    experiment_id: str,
    payload: ExperimentUpdate,
    current_user: dict[str, Any] = Depends(require_lab_access),
):
    patch = payload.model_dump(exclude_unset=True, by_alias=True)
    experiment = get_store().update_experiment(experiment_id, current_user["id"], patch)
    if not experiment:
        raise ApiError(404, "Experiment not found", "NOT_FOUND")
    return {"data": experiment}


@router.delete("/{experiment_id}", status_code=204)
def delete_experiment(
    experiment_id: str,
    current_user: dict[str, Any] = Depends(require_lab_access),
) -> Response:
    if not get_store().delete_experiment(experiment_id, current_user["id"]):
        raise ApiError(404, "Experiment not found", "NOT_FOUND")
    return Response(status_code=204)


@router.post("/{experiment_id}/run")
def run_experiment(
    experiment_id: str,
    current_user: dict[str, Any] = Depends(require_lab_access),
):
    experiment = get_store().find_experiment(experiment_id, current_user["id"])
    if not experiment:
        raise ApiError(404, "Experiment not found", "NOT_FOUND")

    if experiment["subject"] == "chemistry":
        result = simulate_chemistry(experiment["items"])
    elif experiment["subject"] == "physics":
        result = simulate_physics(experiment["items"])
    else:
        result = {
            "status": "completed",
            "readings": [],
            "log": [{"level": "info", "message": "Simulation ran successfully"}],
            "charts": [],
        }
    return {"data": result}
