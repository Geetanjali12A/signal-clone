import json
from typing import Dict, List
from fastapi import WebSocket


class ConnectionManager:
    def __init__(self):
        # one user can have multiple tabs/devices open, so we track a list per user
        self.active_connections: Dict[str, List[WebSocket]] = {}

    async def connect(self, user_id: str, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.setdefault(user_id, []).append(websocket)

    def disconnect(self, user_id: str, websocket: WebSocket):
        conns = self.active_connections.get(user_id, [])
        if websocket in conns:
            conns.remove(websocket)
        if not conns and user_id in self.active_connections:
            del self.active_connections[user_id]

    def is_online(self, user_id: str) -> bool:
        return len(self.active_connections.get(user_id, [])) > 0

    async def send_to_user(self, user_id: str, event: dict):
        conns = self.active_connections.get(user_id, [])
        dead = []
        for ws in conns:
            try:
                await ws.send_text(json.dumps(event))
            except Exception:
                dead.append(ws)
        for ws in dead:
            conns.remove(ws)

    async def send_to_users(self, user_ids: List[str], event: dict):
        for uid in user_ids:
            await self.send_to_user(uid, event)


manager = ConnectionManager()