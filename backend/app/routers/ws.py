import json
from datetime import datetime

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app import models, auth
from app.websocket_manager import manager

router = APIRouter(tags=["websocket"])


def _get_user_from_token(token: str, db: Session):
    try:
        payload = jwt.decode(token, auth.SECRET_KEY, algorithms=[auth.ALGORITHM])
        user_id = payload.get("sub")
    except JWTError:
        return None
    if not user_id:
        return None
    return db.query(models.User).filter(models.User.id == user_id).first()


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, token: str = Query(...)):
    db = SessionLocal()
    user = _get_user_from_token(token, db)
    if not user:
        await websocket.close(code=4001)
        db.close()
        return

    await manager.connect(user.id, websocket)

    # mark online + tell their contacts
    user.is_online = True
    db.commit()
    contact_ids = _get_related_user_ids(db, user.id)
    await manager.send_to_users(contact_ids, {
        "type": "presence:update",
        "payload": {"user_id": user.id, "is_online": True}
    })

    try:
        while True:
            raw = await websocket.receive_text()
            try:
                data = json.loads(raw)
            except json.JSONDecodeError:
                continue

            event_type = data.get("type")
            payload = data.get("payload", {})

            if event_type == "typing:start" or event_type == "typing:stop":
                conversation_id = payload.get("conversation_id")
                if not conversation_id:
                    continue
                other_ids = _get_conversation_participant_ids(db, conversation_id, exclude_user_id=user.id)
                await manager.send_to_users(other_ids, {
                    "type": event_type,
                    "payload": {"conversation_id": conversation_id, "user_id": user.id}
                })

            elif event_type == "message:send":
                conversation_id = payload.get("conversation_id")
                content = payload.get("content")
                reply_to_id = payload.get("reply_to_id")
                if not conversation_id or not content:
                    continue

                is_participant = db.query(models.ConversationParticipant).filter(
                    models.ConversationParticipant.conversation_id == conversation_id,
                    models.ConversationParticipant.user_id == user.id
                ).first()
                if not is_participant:
                    continue

                message = models.Message(
                    conversation_id=conversation_id,
                    sender_id=user.id,
                    content=content,
                    reply_to_id=reply_to_id,
                    status=models.MessageStatus.sent,
                )
                db.add(message)

                conversation = db.query(models.Conversation).filter(
                    models.Conversation.id == conversation_id
                ).first()
                conversation.last_message_at = datetime.utcnow()

                db.commit()
                db.refresh(message)

                message_payload = {
                    "id": message.id,
                    "conversation_id": message.conversation_id,
                    "sender_id": message.sender_id,
                    "content": message.content,
                    "reply_to_id": message.reply_to_id,
                    "status": message.status.value,
                    "created_at": message.created_at.isoformat(),
                }

                other_ids = _get_conversation_participant_ids(db, conversation_id, exclude_user_id=user.id)
                await manager.send_to_users(other_ids, {
                    "type": "message:new",
                    "payload": message_payload
                })
                await websocket.send_text(json.dumps({
                    "type": "message:ack",
                    "payload": message_payload
                }))

            elif event_type == "message:read":
                conversation_id = payload.get("conversation_id")
                message_id = payload.get("message_id")
                if not conversation_id or not message_id:
                    continue

                participant = db.query(models.ConversationParticipant).filter(
                    models.ConversationParticipant.conversation_id == conversation_id,
                    models.ConversationParticipant.user_id == user.id
                ).first()
                if not participant:
                    continue

                participant.last_read_message_id = message_id
                participant.last_read_at = datetime.utcnow()

                db.query(models.Message).filter(
                    models.Message.conversation_id == conversation_id,
                    models.Message.sender_id != user.id,
                    models.Message.status != models.MessageStatus.read
                ).update({"status": models.MessageStatus.read})
                db.commit()

                other_ids = _get_conversation_participant_ids(db, conversation_id, exclude_user_id=user.id)
                await manager.send_to_users(other_ids, {
                    "type": "message:read",
                    "payload": {"conversation_id": conversation_id, "reader_id": user.id, "message_id": message_id}
                })
            elif event_type == "ping":
                await websocket.send_text(json.dumps({"type": "pong", "payload": {}}))

    except WebSocketDisconnect:
        pass
    finally:
        manager.disconnect(user.id, websocket)
        if not manager.is_online(user.id):
            user.is_online = False
            user.last_seen = datetime.utcnow()
            db.commit()
            await manager.send_to_users(contact_ids, {
                "type": "presence:update",
                "payload": {"user_id": user.id, "is_online": False, "last_seen": user.last_seen.isoformat()}
            })
        db.close()


def _get_conversation_participant_ids(db: Session, conversation_id: str, exclude_user_id: str = None):
    q = db.query(models.ConversationParticipant.user_id).filter(
        models.ConversationParticipant.conversation_id == conversation_id
    )
    ids = [row[0] for row in q.all()]
    if exclude_user_id:
        ids = [i for i in ids if i != exclude_user_id]
    return ids


def _get_related_user_ids(db: Session, user_id: str):
    """Everyone who shares a conversation with this user — used for presence broadcasts."""
    conv_ids = [
        row[0] for row in db.query(models.ConversationParticipant.conversation_id)
        .filter(models.ConversationParticipant.user_id == user_id).all()
    ]
    if not conv_ids:
        return []
    ids = [
        row[0] for row in db.query(models.ConversationParticipant.user_id)
        .filter(models.ConversationParticipant.conversation_id.in_(conv_ids))
        .distinct()
        .all()
    ]
    return [i for i in ids if i != user_id]