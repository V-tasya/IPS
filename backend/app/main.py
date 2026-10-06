from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from app.mqtt import mqtt

app = FastAPI(
    title="Indoor Positioning System",
    version="1.0.0",
    description="Backend part"
)

mqtt.init_app(app)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # frontend 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def root():
    return {"status": "App is running...", "docs": "/docs"}

@app.websocket("/ws/{client_id}")
async def websocket_endpoint(websocket: WebSocket, client_id: int):
    await websocket.accept()
    try:
        while True:
            data = await websocket.receive_text()
            await websocket.send_text(f"Server's answer: {data}")
    except WebSocketDisconnect:
        print(f"Client #{client_id} has disconnected")
