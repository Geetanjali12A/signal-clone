from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas, auth

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("", response_model=list[schemas.ContactOut])
def list_contacts(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    contacts = (
        db.query(models.Contact)
        .filter(models.Contact.owner_id == current_user.id)
        .all()
    )
    return contacts


@router.post("", response_model=schemas.ContactOut)
def add_contact(
    payload: schemas.ContactCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    target = db.query(models.User).filter(models.User.phone_number == payload.phone_number).first()
    if not target:
        raise HTTPException(404, "No user found with that phone number")
    if target.id == current_user.id:
        raise HTTPException(400, "You can't add yourself as a contact")

    existing = (
        db.query(models.Contact)
        .filter(
            models.Contact.owner_id == current_user.id,
            models.Contact.contact_user_id == target.id,
        )
        .first()
    )
    if existing:
        raise HTTPException(400, "Contact already added")

    contact = models.Contact(
        owner_id=current_user.id,
        contact_user_id=target.id,
        nickname=payload.nickname,
    )
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return contact


@router.get("/search", response_model=list[schemas.UserOut])
def search_users(
    q: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    results = (
        db.query(models.User)
        .filter(
            models.User.id != current_user.id,
            (models.User.display_name.ilike(f"%{q}%"))
            | (models.User.phone_number.ilike(f"%{q}%"))
            | (models.User.username.ilike(f"%{q}%")),
        )
        .limit(20)
        .all()
    )
    return results