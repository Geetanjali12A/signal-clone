from app.websocket_manager import manager
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime

from app.database import get_db
from app import models, schemas, auth

router = APIRouter(prefix="/conversations", tags=["messages"])


def _assert_participant(db: Session, conversation_id: str, user_id: str) -> models.Conversation:
    conv = db.query(models.Conversation).filter(models.Conversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(404, "Conversation not found")
    if not any(p.user_id == user_id for p in conv.participants):
        raise HTTPException(403, "Not a participant")
    return conv


@router.get("/{conversation_id}/messages", response_model=list[schemas.MessageOut])
def get_messages(
    conversation_id: str,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    _assert_participant(db, conversation_id, current_user.id)
    messages = (
        db.query(models.Message)
        .filter(models.Message.conversation_id == conversation_id, models.Message.is_deleted == False)
        .order_by(models.Message.created_at.desc())
        .limit(limit)
        .all()
    )
    return list(reversed(messages))


@router.post("/{conversation_id}/messages", response_model=schemas.MessageOut)
async def send_message(
    conversation_id: str,
    payload: schemas.MessageCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    conv = _assert_participant(db, conversation_id, current_user.id)

    message = models.Message(
        conversation_id=conversation_id,
        sender_id=current_user.id,
        content=payload.content,
        reply_to_id=payload.reply_to_id,
        status=models.MessageStatus.sent,
    )
    db.add(message)
    conv.last_message_at = datetime.utcnow()
    db.commit()
    db.refresh(message)

    other_ids = [p.user_id for p in conv.participants if p.user_id != current_user.id]
    await manager.send_to_users(other_ids, {
        "type": "message:new",
        "payload": {
            "id": message.id,
            "conversation_id": message.conversation_id,
            "sender_id": message.sender_id,
            "content": message.content,
            "reply_to_id": message.reply_to_id,
            "status": message.status.value,
            "created_at": message.created_at.isoformat(),
        },
    })

    return message


@router.post("/{conversation_id}/read")
async def mark_read(
    conversation_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    conv = _assert_participant(db, conversation_id, current_user.id)

    latest = (
        db.query(models.Message)
        .filter(models.Message.conversation_id == conversation_id)
        .order_by(models.Message.created_at.desc())
        .first()
    )
    if not latest:
        return {"status": "nothing to mark"}

    participant = next(p for p in conv.participants if p.user_id == current_user.id)
    participant.last_read_message_id = latest.id
    participant.last_read_at = datetime.utcnow()
    db.commit()

    # NOTE: WebSocket read-receipt broadcast will be added in Step 6
    return {"status": "read", "up_to": latest.id}