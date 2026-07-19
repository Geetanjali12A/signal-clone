from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.database import get_db
from app import models, schemas, auth

router = APIRouter(prefix="/conversations", tags=["conversations"])


def _build_conversation_out(db: Session, conv: models.Conversation, current_user: models.User) -> schemas.ConversationOut:
    last_message = (
        db.query(models.Message)
        .filter(models.Message.conversation_id == conv.id, models.Message.is_deleted == False)
        .order_by(models.Message.created_at.desc())
        .first()
    )

    my_participant = next((p for p in conv.participants if p.user_id == current_user.id), None)
    unread_count = 0
    if my_participant:
        q = db.query(models.Message).filter(
            models.Message.conversation_id == conv.id,
            models.Message.sender_id != current_user.id,
        )
        if my_participant.last_read_message_id:
            last_read = db.query(models.Message).filter(models.Message.id == my_participant.last_read_message_id).first()
            if last_read:
                q = q.filter(models.Message.created_at > last_read.created_at)
        unread_count = q.count()

    out = schemas.ConversationOut(
        id=conv.id,
        type=conv.type.value,
        name=conv.name,
        avatar_color=conv.avatar_color,
        last_message_at=conv.last_message_at,
        participants=[schemas.ParticipantOut(user=p.user, is_admin=p.is_admin) for p in conv.participants],
        last_message=last_message,
        unread_count=unread_count,
    )
    return out


@router.get("", response_model=list[schemas.ConversationOut])
def list_conversations(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    participant_rows = (
        db.query(models.ConversationParticipant)
        .filter(models.ConversationParticipant.user_id == current_user.id)
        .all()
    )
    conv_ids = [p.conversation_id for p in participant_rows]
    conversations = (
        db.query(models.Conversation)
        .filter(models.Conversation.id.in_(conv_ids))
        .order_by(models.Conversation.last_message_at.desc())
        .all()
    )
    return [_build_conversation_out(db, c, current_user) for c in conversations]


@router.post("/direct", response_model=schemas.ConversationOut)
def create_or_get_direct(
    payload: schemas.DirectConversationCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    other = db.query(models.User).filter(models.User.id == payload.user_id).first()
    if not other:
        raise HTTPException(404, "User not found")

    # look for an existing direct conversation between these two users
    my_convs = (
        db.query(models.ConversationParticipant.conversation_id)
        .filter(models.ConversationParticipant.user_id == current_user.id)
        .subquery()
    )
    existing = (
        db.query(models.Conversation)
        .join(models.ConversationParticipant)
        .filter(
            models.Conversation.type == models.ConversationType.direct,
            models.Conversation.id.in_(my_convs),
            models.ConversationParticipant.user_id == other.id,
        )
        .first()
    )
    if existing:
        return _build_conversation_out(db, existing, current_user)

    conv = models.Conversation(type=models.ConversationType.direct, created_by=current_user.id)
    db.add(conv)
    db.flush()
    db.add(models.ConversationParticipant(conversation_id=conv.id, user_id=current_user.id))
    db.add(models.ConversationParticipant(conversation_id=conv.id, user_id=other.id))
    db.commit()
    db.refresh(conv)
    return _build_conversation_out(db, conv, current_user)


@router.post("/group", response_model=schemas.ConversationOut)
def create_group(
    payload: schemas.GroupConversationCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    if len(payload.member_ids) < 1:
        raise HTTPException(400, "A group needs at least one other member")

    conv = models.Conversation(
        type=models.ConversationType.group,
        name=payload.name,
        created_by=current_user.id,
    )
    db.add(conv)
    db.flush()

    db.add(models.ConversationParticipant(conversation_id=conv.id, user_id=current_user.id, is_admin=True))
    for uid in payload.member_ids:
        if uid == current_user.id:
            continue
        db.add(models.ConversationParticipant(conversation_id=conv.id, user_id=uid))

    db.commit()
    db.refresh(conv)
    return _build_conversation_out(db, conv, current_user)


@router.get("/{conversation_id}", response_model=schemas.ConversationOut)
def get_conversation(
    conversation_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    conv = db.query(models.Conversation).filter(models.Conversation.id == conversation_id).first()
    if not conv:
        raise HTTPException(404, "Conversation not found")
    if current_user.id not in [p.user_id for p in conv.participants]:
        raise HTTPException(403, "Not a participant")
    return _build_conversation_out(db, conv, current_user)


@router.post("/{conversation_id}/members")
def add_member(
    conversation_id: str,
    user_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    conv = db.query(models.Conversation).filter(models.Conversation.id == conversation_id).first()
    if not conv or conv.type != models.ConversationType.group:
        raise HTTPException(404, "Group not found")

    me = next((p for p in conv.participants if p.user_id == current_user.id), None)
    if not me or not me.is_admin:
        raise HTTPException(403, "Only admins can add members")

    if any(p.user_id == user_id for p in conv.participants):
        raise HTTPException(400, "Already a member")

    db.add(models.ConversationParticipant(conversation_id=conv.id, user_id=user_id))
    db.commit()
    return {"status": "added"}


@router.delete("/{conversation_id}/members/{user_id}")
def remove_member(
    conversation_id: str,
    user_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    conv = db.query(models.Conversation).filter(models.Conversation.id == conversation_id).first()
    if not conv or conv.type != models.ConversationType.group:
        raise HTTPException(404, "Group not found")

    me = next((p for p in conv.participants if p.user_id == current_user.id), None)
    if not me or not me.is_admin:
        raise HTTPException(403, "Only admins can remove members")

    participant = next((p for p in conv.participants if p.user_id == user_id), None)
    if not participant:
        raise HTTPException(404, "Member not found")

    db.delete(participant)
    db.commit()
    return {"status": "removed"}