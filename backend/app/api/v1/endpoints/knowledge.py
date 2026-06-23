import os
import uuid
import aiofiles
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db.session import get_db
from app.models.models import KnowledgeDocument, ChatConversation, ChatMessage, User
from app.schemas.schemas import (
    KnowledgeDocumentResponse, ChatRequest, ChatMessageResponse,
    ChatConversationResponse, PaginatedResponse
)
from app.auth.dependencies import get_current_user, require_non_viewer
from app.rag.chat_service import answer_question
from app.rag.embeddings_service import index_knowledge_document
from app.core.config import settings

router = APIRouter(prefix="/knowledge", tags=["knowledge"])
chat_router = APIRouter(prefix="/chat", tags=["chat"])


@router.get("", response_model=list[KnowledgeDocumentResponse])
async def list_knowledge_docs(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(KnowledgeDocument)
        .where(KnowledgeDocument.organization_id == current_user.organization_id)
        .order_by(KnowledgeDocument.created_at.desc())
    )
    return result.scalars().all()


@router.post("/upload", response_model=KnowledgeDocumentResponse, status_code=201)
async def upload_knowledge_doc(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    title: str = Form(...),
    doc_type: str = Form("general"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    content = await file.read()
    upload_dir = os.path.join(settings.STORAGE_PATH, current_user.organization_id, "knowledge")
    os.makedirs(upload_dir, exist_ok=True)
    file_ext = os.path.splitext(file.filename)[1]
    stored_name = f"{uuid.uuid4()}{file_ext}"
    file_path = os.path.join(upload_dir, stored_name)

    async with aiofiles.open(file_path, "wb") as f:
        await f.write(content)

    doc = KnowledgeDocument(
        organization_id=current_user.organization_id,
        title=title,
        file_name=file.filename,
        file_path=file_path,
        file_size=len(content),
        mime_type=file.content_type,
        doc_type=doc_type,
    )
    db.add(doc)
    await db.flush()
    doc_id = doc.id
    await db.refresh(doc)

    background_tasks.add_task(index_knowledge_document, doc_id, current_user.organization_id)
    return doc


@router.delete("/{doc_id}", status_code=204)
async def delete_knowledge_doc(
    doc_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_non_viewer),
):
    result = await db.execute(
        select(KnowledgeDocument).where(
            KnowledgeDocument.id == doc_id,
            KnowledgeDocument.organization_id == current_user.organization_id,
        )
    )
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    await db.delete(doc)


# Chat
@chat_router.get("/conversations", response_model=list[ChatConversationResponse])
async def list_conversations(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from sqlalchemy.orm import selectinload
    result = await db.execute(
        select(ChatConversation)
        .where(
            ChatConversation.organization_id == current_user.organization_id,
            ChatConversation.user_id == current_user.id,
        )
        .options(selectinload(ChatConversation.messages))
        .order_by(ChatConversation.updated_at.desc())
    )
    return result.scalars().all()


@chat_router.post("/message", response_model=ChatMessageResponse)
async def send_message(
    data: ChatRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from sqlalchemy.orm import selectinload

    # Get or create conversation
    if data.conversation_id:
        conv_result = await db.execute(
            select(ChatConversation)
            .where(
                ChatConversation.id == data.conversation_id,
                ChatConversation.user_id == current_user.id,
            )
            .options(selectinload(ChatConversation.messages))
        )
        conversation = conv_result.scalar_one_or_none()
        if not conversation:
            raise HTTPException(status_code=404, detail="Conversation not found")
        history = [{"role": m.role, "content": m.content} for m in conversation.messages]
    else:
        conversation = ChatConversation(
            organization_id=current_user.organization_id,
            user_id=current_user.id,
            title=data.message[:50],
        )
        db.add(conversation)
        await db.flush()
        history = []

    # Save user message
    user_msg = ChatMessage(
        conversation_id=conversation.id,
        role="user",
        content=data.message,
    )
    db.add(user_msg)
    await db.flush()

    # Get AI response (don't let errors abort the transaction)
    try:
        ai_result = await answer_question(
            question=data.message,
            organization_id=current_user.organization_id,
            db=db,
            history=history,
        )
        answer_text = ai_result["answer"]
        sources = ai_result.get("sources", [])
    except Exception as e:
        print(f"ERROR in answer_question: {e}")
        import traceback
        traceback.print_exc()
        # Provide fallback response instead of failing
        answer_text = "I apologize, but I encountered an error processing your request. Please try again."
        sources = []

    # Save assistant message
    assistant_msg = ChatMessage(
        conversation_id=conversation.id,
        role="assistant",
        content=answer_text,
        sources=sources,
    )
    db.add(assistant_msg)
    await db.flush()
    await db.refresh(assistant_msg)
    return assistant_msg
