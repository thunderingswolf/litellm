"""
UI Audit Logging Endpoints

Independent audit log query endpoints for the new Angular UI.
Bypasses enterprise premium_user checks.

GET /ui/audit - Get all audit logs with filtering and pagination
"""

import json
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Union

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from litellm.proxy._types import CommonProxyErrors
from litellm.proxy.auth.user_api_key_auth import user_api_key_auth

router = APIRouter()


class AuditLogResponse(BaseModel):
    """Response model for a single audit log entry"""

    id: str
    updated_at: datetime
    changed_by: str
    changed_by_api_key: Optional[str] = None
    action: str
    table_name: str
    object_id: str
    before_value: Optional[Union[str, Dict[str, Any]]] = None
    updated_values: Optional[Union[str, Dict[str, Any]]] = None


class PaginatedAuditLogResponse(BaseModel):
    """Response model for paginated audit logs"""

    audit_logs: List[AuditLogResponse]
    total: int = Field(..., description="Total number of audit logs matching the filters")
    page: int = Field(..., description="Current page number")
    page_size: int = Field(..., description="Number of items per page")
    total_pages: int = Field(..., description="Total number of pages")


@router.get(
    "/audit",
    tags=["UI Audit Logging"],
    dependencies=[Depends(user_api_key_auth)],
    response_model=PaginatedAuditLogResponse,
)
async def get_ui_audit_logs(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    changed_by: Optional[str] = Query(
        None, description="Filter by user or system that performed the action"
    ),
    action: Optional[str] = Query(
        None, description="Filter by action type (created, updated, deleted)"
    ),
    table_name: Optional[str] = Query(
        None, description="Filter by table name that was modified"
    ),
    object_id: Optional[str] = Query(
        None, description="Filter by ID of the object that was modified"
    ),
    start_date: Optional[str] = Query(None, description="Filter logs after this date"),
    end_date: Optional[str] = Query(None, description="Filter logs before this date"),
    sort_by: Optional[str] = Query(
        None,
        description="Column to sort by (e.g. 'updated_at', 'action', 'table_name')",
    ),
    sort_order: str = Query("desc", description="Sort order ('asc' or 'desc')"),
):
    """
    Get all audit logs with filtering and pagination.

    Returns a paginated response of audit logs matching the specified filters.
    This endpoint is independent from the enterprise /audit endpoint and does
    not require a premium license.
    """
    from litellm.proxy.proxy_server import prisma_client

    if prisma_client is None:
        raise HTTPException(
            status_code=500,
            detail={"message": CommonProxyErrors.db_not_connected_error.value},
        )

    # Build filter conditions
    where_conditions: Dict[str, Any] = {}
    if changed_by:
        where_conditions["changed_by"] = changed_by
    if action:
        where_conditions["action"] = action
    if table_name:
        where_conditions["table_name"] = table_name
    if object_id:
        where_conditions["object_id"] = object_id
    if start_date or end_date:
        date_filter: Dict[str, Any] = {}
        if start_date:
            date_filter["gte"] = datetime.strptime(start_date, "%Y-%m-%d")
        if end_date:
            # Include the entire end date day
            date_filter["lt"] = datetime.strptime(end_date, "%Y-%m-%d") + timedelta(days=1)
        where_conditions["updated_at"] = date_filter

    # Build sort conditions
    order_by: Dict[str, Any] = {}
    if sort_by and isinstance(sort_by, str):
        order_by[sort_by] = sort_order
    else:
        order_by["updated_at"] = sort_order

    # Get paginated results
    audit_logs = await prisma_client.db.litellm_auditlog.find_many(
        where=where_conditions,
        order=order_by,
        skip=(page - 1) * page_size,
        take=page_size,
    )

    # Get total count for pagination
    total_count = await prisma_client.db.litellm_auditlog.count(where=where_conditions)
    total_pages = -(-total_count // page_size)

    def _serialize(v: Any) -> Optional[Union[str, Dict[str, Any]]]:
        if v is None:
            return None
        if isinstance(v, dict):
            return v
        if isinstance(v, str):
            return v
        try:
            return json.dumps(v, default=str)
        except Exception:
            return str(v)

    # Return paginated response
    return PaginatedAuditLogResponse(
        audit_logs=[
            AuditLogResponse(
                id=audit_log.id,
                updated_at=audit_log.updated_at,
                changed_by=audit_log.changed_by,
                changed_by_api_key=getattr(audit_log, "changed_by_api_key", None),
                action=audit_log.action,
                table_name=audit_log.table_name,
                object_id=audit_log.object_id,
                before_value=_serialize(getattr(audit_log, "before_value", None)),
                updated_values=_serialize(getattr(audit_log, "updated_values", None)),
            )
            for audit_log in (audit_logs or [])
        ],
        total=total_count,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )
