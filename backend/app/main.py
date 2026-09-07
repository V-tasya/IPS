from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="Indoor Positioning System",
    version="1.0.0",
    description="Backend part"
)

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
