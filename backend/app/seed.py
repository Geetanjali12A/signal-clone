"""
Seed script — populates the database with sample users, contacts,
conversations, and messages so the app is immediately usable.

Run with:
    cd backend
    .venv\\Scripts\\activate
    python -m app.seed
"""

from datetime import datetime, timedelta

from app.database import SessionLocal, engine, Base
from app import models


def run():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    # Wipe existing data for a clean seed (dev only)
    db.query(models.Message).delete()
    db.query(models.ConversationParticipant).delete()
    db.query(models.Conversation).delete()
    db.query(models.Contact).delete()
    db.query(models.User).delete()
    db.commit()

    # --- Users ---
    users_data = [
        {"phone_number": "9000000001", "display_name": "Aarav Sharma", "avatar_color": "#2C6BED", "about": "Busy busy busy"},
        {"phone_number": "9000000002", "display_name": "Priya Nair", "avatar_color": "#00A884", "about": "At the gym"},
        {"phone_number": "9000000003", "display_name": "Rohan Mehta", "avatar_color": "#E17055", "about": "Available"},
        {"phone_number": "9000000004", "display_name": "Sneha Iyer", "avatar_color": "#6C5CE7", "about": "In a meeting"},
        {"phone_number": "9000000005", "display_name": "Karan Verma", "avatar_color": "#FD79A8", "about": "Sleeping"},
    ]

    users = []
    for u in users_data:
        user = models.User(
            phone_number=u["phone_number"],
            display_name=u["display_name"],
            avatar_color=u["avatar_color"],
            about=u["about"],
            is_onboarded=True,
            is_online=False,
            last_seen=datetime.utcnow(),
        )
        db.add(user)
        users.append(user)
    db.commit()
    for u in users:
        db.refresh(u)

    aarav, priya, rohan, sneha, karan = users

    # --- Contacts (mutual, everyone knows everyone for simplicity) ---
    for owner in users:
        for contact in users:
            if owner.id != contact.id:
                db.add(models.Contact(owner_id=owner.id, contact_user_id=contact.id))
    db.commit()

    # --- Direct conversation: Aarav <-> Priya, with messages ---
    convo1 = models.Conversation(
        type=models.ConversationType.direct,
        created_by=aarav.id,
        last_message_at=datetime.utcnow(),
    )
    db.add(convo1)
    db.commit()
    db.refresh(convo1)

    db.add_all([
        models.ConversationParticipant(conversation_id=convo1.id, user_id=aarav.id),
        models.ConversationParticipant(conversation_id=convo1.id, user_id=priya.id),
    ])
    db.commit()

    now = datetime.utcnow()
    msgs1 = [
        (aarav.id, "Hey Priya! Are we still on for the trip planning call?", now - timedelta(minutes=40), models.MessageStatus.read),
        (priya.id, "Yes! Give me 10 mins, just finishing up something", now - timedelta(minutes=38), models.MessageStatus.read),
        (aarav.id, "No rush, I'll be here", now - timedelta(minutes=37), models.MessageStatus.read),
        (priya.id, "Okay calling you now", now - timedelta(minutes=25), models.MessageStatus.delivered),
    ]
    for sender_id, content, ts, status in msgs1:
        db.add(models.Message(
            conversation_id=convo1.id, sender_id=sender_id, content=content,
            created_at=ts, status=status,
        ))
    convo1.last_message_at = msgs1[-1][2]
    db.commit()

    # --- Direct conversation: Aarav <-> Rohan, with messages ---
    convo2 = models.Conversation(
        type=models.ConversationType.direct,
        created_by=rohan.id,
        last_message_at=datetime.utcnow(),
    )
    db.add(convo2)
    db.commit()
    db.refresh(convo2)

    db.add_all([
        models.ConversationParticipant(conversation_id=convo2.id, user_id=aarav.id),
        models.ConversationParticipant(conversation_id=convo2.id, user_id=rohan.id),
    ])
    db.commit()

    msgs2 = [
        (rohan.id, "Bro did you push the latest changes?", now - timedelta(hours=2), models.MessageStatus.read),
        (aarav.id, "Yeah just pushed, check the repo", now - timedelta(hours=1, minutes=58), models.MessageStatus.read),
        (rohan.id, "Nice, pulling now", now - timedelta(hours=1, minutes=55), models.MessageStatus.sent),
    ]
    for sender_id, content, ts, status in msgs2:
        db.add(models.Message(
            conversation_id=convo2.id, sender_id=sender_id, content=content,
            created_at=ts, status=status,
        ))
    convo2.last_message_at = msgs2[-1][2]
    db.commit()

    # --- Direct conversation: Aarav <-> Sneha, NO messages yet (fresh chat) ---
    convo3 = models.Conversation(
        type=models.ConversationType.direct,
        created_by=sneha.id,
        last_message_at=datetime.utcnow() - timedelta(days=3),
    )
    db.add(convo3)
    db.commit()
    db.refresh(convo3)

    db.add_all([
        models.ConversationParticipant(conversation_id=convo3.id, user_id=aarav.id),
        models.ConversationParticipant(conversation_id=convo3.id, user_id=sneha.id),
    ])
    db.commit()

    # --- Group conversation: "Weekend Trip" ---
    group1 = models.Conversation(
        type=models.ConversationType.group,
        name="Weekend Trip",
        avatar_color="#00B894",
        created_by=aarav.id,
        last_message_at=datetime.utcnow(),
    )
    db.add(group1)
    db.commit()
    db.refresh(group1)

    db.add_all([
        models.ConversationParticipant(conversation_id=group1.id, user_id=aarav.id, is_admin=True),
        models.ConversationParticipant(conversation_id=group1.id, user_id=priya.id),
        models.ConversationParticipant(conversation_id=group1.id, user_id=rohan.id),
        models.ConversationParticipant(conversation_id=group1.id, user_id=karan.id),
    ])
    db.commit()

    group_msgs = [
        (aarav.id, "Hey everyone! Planning a trip this weekend, who's in?", now - timedelta(hours=5), models.MessageStatus.read),
        (priya.id, "Count me in!", now - timedelta(hours=4, minutes=55), models.MessageStatus.read),
        (rohan.id, "Same here, where are we thinking?", now - timedelta(hours=4, minutes=50), models.MessageStatus.read),
        (karan.id, "I'm down too, let's do the mountains", now - timedelta(hours=4, minutes=30), models.MessageStatus.delivered),
    ]
    for sender_id, content, ts, status in group_msgs:
        db.add(models.Message(
            conversation_id=group1.id, sender_id=sender_id, content=content,
            created_at=ts, status=status,
        ))
    group1.last_message_at = group_msgs[-1][2]
    db.commit()

    db.close()

    print("Seed complete.")
    print("Sample login phone numbers (use POST /auth/request-otp to get OTP each time):")
    for u in users_data:
        print(f"  {u['display_name']:15s} -> {u['phone_number']}")


if __name__ == "__main__":
    run()