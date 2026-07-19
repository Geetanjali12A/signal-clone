from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class RequestOTPRequest(BaseModel):
    phone_number: str


class RequestOTPResponse(BaseModel):
    message: str
    otp: str  # mocked: shown directly since we're not sending real SMS


class VerifyOTPRequest(BaseModel):
    phone_number: str
    otp: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    is_onboarded: bool


class OnboardRequest(BaseModel):
    display_name: str
    avatar_color: str = "#2C6BED"


class UserOut(BaseModel):
    id: str
    phone_number: Optional[str] = None
    username: Optional[str] = None
    display_name: str
    about: str
    avatar_color: str
    is_onboarded: bool
    is_online: bool
    last_seen: datetime

    class Config:
        from_attributes = True
        
class ContactCreate(BaseModel):
    phone_number: str
    nickname: Optional[str] = None


class ContactOut(BaseModel):
    id: str
    nickname: Optional[str] = None
    user: UserOut

    class Config:
        from_attributes = True


class MessageOut(BaseModel):
    id: str
    conversation_id: str
    sender_id: str
    content: str
    reply_to_id: Optional[str] = None
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


class MessageCreate(BaseModel):
    content: str
    reply_to_id: Optional[str] = None


class ParticipantOut(BaseModel):
    user: UserOut
    is_admin: bool

    class Config:
        from_attributes = True


class ConversationOut(BaseModel):
    id: str
    type: str
    name: Optional[str] = None
    avatar_color: str
    last_message_at: datetime
    participants: list[ParticipantOut]
    last_message: Optional[MessageOut] = None
    unread_count: int = 0

    class Config:
        from_attributes = True


class DirectConversationCreate(BaseModel):
    user_id: str


class GroupConversationCreate(BaseModel):
    name: str
    member_ids: list[str]        