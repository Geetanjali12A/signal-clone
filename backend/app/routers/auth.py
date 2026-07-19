from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas, auth

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/request-otp", response_model=schemas.RequestOTPResponse)
def request_otp(payload: schemas.RequestOTPRequest, db: Session = Depends(get_db)):
    phone = payload.phone_number.strip()
    if not phone:
        raise HTTPException(400, "Phone number is required")

    # create the user record now if they don't exist yet
    user = db.query(models.User).filter(models.User.phone_number == phone).first()
    if not user:
        user = models.User(phone_number=phone)
        db.add(user)
        db.commit()

    otp = auth.store_otp(phone)
    return schemas.RequestOTPResponse(
        message=f"OTP sent to {phone} (mocked — shown here since no real SMS provider is connected)",
        otp=otp,
    )


@router.post("/verify-otp", response_model=schemas.TokenResponse)
def verify_otp(payload: schemas.VerifyOTPRequest, db: Session = Depends(get_db)):
    if not auth.verify_otp(payload.phone_number, payload.otp):
        raise HTTPException(400, "Invalid or expired OTP")

    user = db.query(models.User).filter(models.User.phone_number == payload.phone_number).first()
    if not user:
        raise HTTPException(404, "User not found")

    token = auth.create_access_token(user.id)
    return schemas.TokenResponse(access_token=token, is_onboarded=user.is_onboarded)


@router.post("/onboard", response_model=schemas.UserOut)
def onboard(
    payload: schemas.OnboardRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    current_user.display_name = payload.display_name
    current_user.avatar_color = payload.avatar_color
    current_user.is_onboarded = True
    db.commit()
    db.refresh(current_user)
    return current_user


@router.get("/me", response_model=schemas.UserOut)
def get_me(current_user: models.User = Depends(auth.get_current_user)):
    return current_user