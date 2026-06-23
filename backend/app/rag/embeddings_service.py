from typing import List
from openai import AsyncOpenAI
from tenacity import retry, stop_after_attempt, wait_exponential

from app.core.config import settings

client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
CHUNK_SIZE = 800
CHUNK_OVERLAP = 100


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=5))
async def get_embedding(text: str) -> List[float]:
    response = await client.embeddings.create(
        model=settings.OPENAI_EMBEDDING_MODEL,
        input=text[:8000],
    )
    return response.data[0].embedding


async def get_embeddings_batch(texts: List[str]) -> List[List[float]]:
    response = await client.embeddings.create(
        model=settings.OPENAI_EMBEDDING_MODEL,
        input=[t[:8000] for t in texts],
    )
    return [item.embedding for item in sorted(response.data, key=lambda x: x.index)]


def chunk_text(text: str) -> List[str]:
    words = text.split()
    chunks = []
    for i in range(0, len(words), CHUNK_SIZE - CHUNK_OVERLAP):
        chunk = " ".join(words[i:i + CHUNK_SIZE])
        if chunk:
            chunks.append(chunk)
    return chunks


async def index_knowledge_document(doc_id: str, organization_id: str):
    """Background task: extract text, chunk, embed, store in DB."""
    from app.db.session import AsyncSessionLocal
    from app.models.models import KnowledgeDocument, DocumentChunk
    from sqlalchemy import select
    import io

    async with AsyncSessionLocal() as db:
        result = await db.execute(select(KnowledgeDocument).where(KnowledgeDocument.id == doc_id))
        doc = result.scalar_one_or_none()
        if not doc:
            return

        # Extract text
        try:
            with open(doc.file_path, "rb") as f:
                content = f.read()
            if doc.mime_type == "application/pdf":
                from pypdf import PdfReader
                reader = PdfReader(io.BytesIO(content))
                text = "\n".join(page.extract_text() or "" for page in reader.pages)
            else:
                import docx
                d = docx.Document(io.BytesIO(content))
                text = "\n".join(p.text for p in d.paragraphs)
        except Exception as e:
            doc.content = ""
            await db.commit()
            return

        # Clean text: remove null bytes and other problematic characters
        text = text.replace('\x00', '').replace('\r\n', '\n').strip()
        doc.content = text
        chunks = chunk_text(text)
        if not chunks:
            doc.is_indexed = True
            doc.chunk_count = 0
            await db.commit()
            return

        # Delete old chunks
        from sqlalchemy import delete
        await db.execute(delete(DocumentChunk).where(DocumentChunk.document_id == doc_id))

        # Get embeddings in batch
        embeddings = await get_embeddings_batch(chunks)

        for i, (chunk, embedding) in enumerate(zip(chunks, embeddings)):
            db_chunk = DocumentChunk(
                organization_id=organization_id,
                document_id=doc_id,
                content=chunk,
                chunk_index=i,
                embedding=embedding,
                chunk_metadata={"doc_title": doc.title, "chunk_index": i},
            )
            db.add(db_chunk)

        doc.chunk_count = len(chunks)
        doc.is_indexed = True
        await db.commit()
