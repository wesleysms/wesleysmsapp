from fastapi import FastAPI, APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import bcrypt
import jwt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

JWT_SECRET = os.environ.get('JWT_SECRET', 'biblical-lessons-secret-key-2024')
security = HTTPBearer()

# --- MODELS ---
class UserCreate(BaseModel):
    name: str
    email: str
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    email: str
    created_at: str

class TokenResponse(BaseModel):
    token: str
    user: UserResponse

class QuestionItem(BaseModel):
    context: str
    question: str
    answer: str
    icon: str
    color: str
    sticker_title: str
    sticker_desc: str

class LessonCreate(BaseModel):
    title: str
    description: str
    cover_image: Optional[str] = None
    topics: List[str]
    questions: List[QuestionItem]

class LessonResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    title: str
    description: str
    cover_image: Optional[str]
    topics: List[str]
    questions: List[dict]
    created_at: str
    total_questions: int

class ProgressUpdate(BaseModel):
    lesson_id: str
    current_step: int
    completed: bool = False

class UserProgressResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    lesson_id: str
    current_step: int
    completed: bool
    completed_at: Optional[str] = None

# --- AUTH HELPERS ---
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())

def create_token(user_id: str) -> str:
    payload = {
        "user_id": user_id,
        "exp": datetime.now(timezone.utc).timestamp() + 86400 * 7
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=["HS256"])
        user_id = payload.get("user_id")
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# --- AUTH ROUTES ---
@api_router.post("/auth/register", response_model=TokenResponse)
async def register(data: UserCreate):
    existing = await db.users.find_one({"email": data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email já cadastrado")
    
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "name": data.name,
        "email": data.email,
        "password": hash_password(data.password),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user_doc)
    
    token = create_token(user_id)
    return TokenResponse(
        token=token,
        user=UserResponse(
            id=user_id,
            name=data.name,
            email=data.email,
            created_at=user_doc["created_at"]
        )
    )

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(data: UserLogin):
    user = await db.users.find_one({"email": data.email}, {"_id": 0})
    if not user or not verify_password(data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Email ou senha inválidos")
    
    token = create_token(user["id"])
    return TokenResponse(
        token=token,
        user=UserResponse(
            id=user["id"],
            name=user["name"],
            email=user["email"],
            created_at=user["created_at"]
        )
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(user: dict = Depends(get_current_user)):
    return UserResponse(
        id=user["id"],
        name=user["name"],
        email=user["email"],
        created_at=user["created_at"]
    )

# --- LESSONS ROUTES ---
@api_router.get("/lessons", response_model=List[LessonResponse])
async def get_lessons():
    lessons = await db.lessons.find({}, {"_id": 0}).to_list(100)
    return [LessonResponse(
        id=l["id"],
        title=l["title"],
        description=l["description"],
        cover_image=l.get("cover_image"),
        topics=l["topics"],
        questions=l["questions"],
        created_at=l["created_at"],
        total_questions=len(l["questions"])
    ) for l in lessons]

@api_router.get("/lessons/{lesson_id}", response_model=LessonResponse)
async def get_lesson(lesson_id: str):
    lesson = await db.lessons.find_one({"id": lesson_id}, {"_id": 0})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lição não encontrada")
    return LessonResponse(
        id=lesson["id"],
        title=lesson["title"],
        description=lesson["description"],
        cover_image=lesson.get("cover_image"),
        topics=lesson["topics"],
        questions=lesson["questions"],
        created_at=lesson["created_at"],
        total_questions=len(lesson["questions"])
    )

@api_router.post("/lessons", response_model=LessonResponse)
async def create_lesson(data: LessonCreate, user: dict = Depends(get_current_user)):
    lesson_id = str(uuid.uuid4())
    lesson_doc = {
        "id": lesson_id,
        "title": data.title,
        "description": data.description,
        "cover_image": data.cover_image,
        "topics": data.topics,
        "questions": [q.model_dump() for q in data.questions],
        "created_at": datetime.now(timezone.utc).isoformat(),
        "created_by": user["id"]
    }
    await db.lessons.insert_one(lesson_doc)
    return LessonResponse(
        id=lesson_id,
        title=data.title,
        description=data.description,
        cover_image=data.cover_image,
        topics=data.topics,
        questions=lesson_doc["questions"],
        created_at=lesson_doc["created_at"],
        total_questions=len(data.questions)
    )

# --- PROGRESS ROUTES ---
@api_router.get("/progress", response_model=List[UserProgressResponse])
async def get_user_progress(user: dict = Depends(get_current_user)):
    progress = await db.progress.find({"user_id": user["id"]}, {"_id": 0}).to_list(100)
    return [UserProgressResponse(
        lesson_id=p["lesson_id"],
        current_step=p["current_step"],
        completed=p["completed"],
        completed_at=p.get("completed_at")
    ) for p in progress]

@api_router.post("/progress", response_model=UserProgressResponse)
async def update_progress(data: ProgressUpdate, user: dict = Depends(get_current_user)):
    progress_doc = {
        "user_id": user["id"],
        "lesson_id": data.lesson_id,
        "current_step": data.current_step,
        "completed": data.completed,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    if data.completed:
        progress_doc["completed_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.progress.update_one(
        {"user_id": user["id"], "lesson_id": data.lesson_id},
        {"$set": progress_doc},
        upsert=True
    )
    
    return UserProgressResponse(
        lesson_id=data.lesson_id,
        current_step=data.current_step,
        completed=data.completed,
        completed_at=progress_doc.get("completed_at")
    )

# --- SEED DATA ---
@api_router.post("/seed")
async def seed_data():
    existing = await db.lessons.find_one({"id": "licao-6-verbo-de-deus"})
    if existing:
        return {"message": "Dados já existem"}
    
    lesson = {
        "id": "licao-6-verbo-de-deus",
        "title": "Lição 6: O Verbo de Deus",
        "description": "Explore a natureza divina de Jesus Cristo através do prólogo do Evangelho de João.",
        "cover_image": "https://images.unsplash.com/photo-1617565085015-13cb9d366120?crop=entropy&cs=srgb&fm=jpg&q=85",
        "topics": ["I. O VERBO ETERNO", "II. O CRIADOR", "III. A REVELAÇÃO"],
        "questions": [
            {
                "topic": "I. O VERBO ETERNO",
                "context": "I.1 Preexistência",
                "question": "O versículo diz 'No princípio era o Verbo'. Isso significa que Jesus foi criado?",
                "answer": "Não! Ele sempre existiu. Ele é Preexistente.",
                "icon": "Clock",
                "color": "#6B4423",
                "sticker_title": "Eterno",
                "sticker_desc": "Já existia antes de tudo (Gn 1.1, Jo 1.1)."
            },
            {
                "topic": "I. O VERBO ETERNO",
                "context": "I.2 Pessoa Distinta",
                "question": "João diz que 'o Verbo estava COM Deus'. O que isso indica sobre a Trindade?",
                "answer": "Indica relacionamento face a face. Ele é uma Pessoa distinta do Pai.",
                "icon": "Users",
                "color": "#6B4423",
                "sticker_title": "Pessoa",
                "sticker_desc": "Comunhão perfeita com o Pai."
            },
            {
                "topic": "I. O VERBO ETERNO",
                "context": "I.3 Mesma Essência",
                "question": "Alguns dizem que Jesus é um 'deus menor'. O que João 1:1c afirma?",
                "answer": "O Verbo ERA DEUS. Ele tem a mesma essência divina.",
                "icon": "Crown",
                "color": "#6B4423",
                "sticker_title": "Deus",
                "sticker_desc": "Mesma substância (Homoousios)."
            },
            {
                "topic": "II. O CRIADOR",
                "context": "II.1 Agente da Criação",
                "question": "Olhe para o universo. Quem foi o agente ativo que criou tudo do nada?",
                "answer": "Jesus! 'Todas as coisas foram feitas por Ele'.",
                "icon": "Globe",
                "color": "#C9A227",
                "sticker_title": "Criador",
                "sticker_desc": "Arquiteto do Universo (Jo 1.3)."
            },
            {
                "topic": "II. O CRIADOR",
                "context": "II.2 Fonte da Vida",
                "question": "Jesus precisa de nós para existir? De onde vem a vida dEle?",
                "answer": "N'Ele estava a Vida. Ele tem vida em Si mesmo (Autossuficiência).",
                "icon": "Heart",
                "color": "#C9A227",
                "sticker_title": "Vida",
                "sticker_desc": "Fonte original e absoluta."
            },
            {
                "topic": "II. O CRIADOR",
                "context": "II.3 Luz dos Homens",
                "question": "Quando acendemos uma luz no escuro, o que acontece com as trevas?",
                "answer": "A Luz vence! As trevas não puderam detê-Lo.",
                "icon": "Sun",
                "color": "#C9A227",
                "sticker_title": "Luz",
                "sticker_desc": "Ilumina e vence o mal."
            },
            {
                "topic": "III. A REVELAÇÃO",
                "context": "III.1 Encarnação",
                "question": "O texto diz que Ele 'habitou' entre nós. Qual o sentido original dessa palavra?",
                "answer": "Ele 'Tabernaculou'. Armou sua tenda humana entre nós.",
                "icon": "Tent",
                "color": "#4A7C59",
                "sticker_title": "Tenda",
                "sticker_desc": "Deus Conosco (Eskēnōsen)."
            },
            {
                "topic": "III. A REVELAÇÃO",
                "context": "III.2 Graça e Verdade",
                "question": "Moisés nos deu a Lei. O que Jesus trouxe em plenitude?",
                "answer": "Graça (favor) e Verdade (realidade divina).",
                "icon": "Gift",
                "color": "#4A7C59",
                "sticker_title": "Graça",
                "sticker_desc": "Favor imerecido e Verdade plena."
            },
            {
                "topic": "III. A REVELAÇÃO",
                "context": "III.3 O Revelador",
                "question": "Ninguém nunca viu Deus. Como podemos conhecê-Lo então?",
                "answer": "O Filho Unigênito O revelou. Quem vê Jesus, vê o Pai.",
                "icon": "Eye",
                "color": "#4A7C59",
                "sticker_title": "Revelação",
                "sticker_desc": "A imagem visível de Deus."
            }
        ],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.lessons.insert_one(lesson)
    return {"message": "Dados semeados com sucesso!"}

@api_router.get("/")
async def root():
    return {"message": "Biblical Lessons API"}

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
