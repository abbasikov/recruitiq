from typing import List, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, text

from app.models.models import DocumentChunk, KnowledgeDocument
from app.rag.embeddings_service import get_embedding


async def vector_search(
    query: str,
    organization_id: str,
    db: AsyncSession,
    top_k: int = 5,
) -> List[Dict[str, Any]]:
    """
    Search for similar documents using vector similarity.
    
    Args:
        query: Search query text
        organization_id: Organization ID for filtering
        db: Database session
        top_k: Number of results to return
    
    Returns:
        List of matching chunks with similarity scores
    """
    try:
        query_embedding = await get_embedding(query)
        
        # Convert embedding to PostgreSQL array format
        embedding_str = "[" + ",".join(map(str, query_embedding)) + "]"
        
        # Use pgvector cosine distance operator (<=>)
        # Use positional parameters for asyncpg compatibility
        sql = text("""
            SELECT 
                dc.id,
                dc.content,
                dc.document_id,
                dc.chunk_index,
                kd.title as doc_title,
                kd.doc_type,
                1 - (dc.embedding <=> $1::vector) as similarity
            FROM document_chunks dc
            JOIN knowledge_documents kd ON dc.document_id = kd.id
            WHERE dc.organization_id = $2
              AND dc.embedding IS NOT NULL
            ORDER BY dc.embedding <=> $1::vector
            LIMIT $3
        """)
        
        result = await db.execute(
            sql,
            [embedding_str, organization_id, top_k]  # Use positional list, not dict
        )
        
        rows = result.fetchall()
        return [
            {
                "chunk_id": row.id,
                "content": row.content,
                "document_id": row.document_id,
                "doc_title": row.doc_title,
                "doc_type": row.doc_type,
                "similarity": float(row.similarity),
            }
            for row in rows
        ]
    except Exception as e:
        print(f"ERROR in vector_search: {e}")
        import traceback
        traceback.print_exc()
        # Return empty results instead of raising
        return []
