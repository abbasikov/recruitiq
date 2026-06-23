from typing import List, Dict, Any
from datetime import datetime, timedelta
from openai import AsyncOpenAI
from tenacity import retry, stop_after_attempt, wait_exponential
from sqlalchemy import select, and_
from sqlalchemy.orm import selectinload

from app.core.config import settings

client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

SYSTEM_PROMPT = """You are an intelligent and friendly HR assistant with access to the organization's HR documents, policies, and knowledge base. 

Your role is to:
- Greet users warmly and professionally
- Help with HR-related queries including interviews, schedules, policies, and general questions
- Answer questions accurately based on the provided context
- When context is available, cite which document your answer comes from
- When information is not in the knowledge base, use your general HR knowledge to provide helpful guidance
- Ask clarifying questions when needed to better assist the user
- Be conversational, professional, concise, and helpful

For greetings like "Hello" or "Hi", respond warmly and offer to assist.
For vague queries like "today's interview", ask for specific details like:
- Which interview (candidate name, position, or interviewer)?
- What information they need (schedule, preparation tips, candidate details)?
- Or offer to show them today's interview schedule if available."""


async def get_interview_context(question: str, organization_id: str, db) -> str:
    """
    Fetch relevant interview data based on the question.
    Returns formatted interview information as context.
    """
    from app.models.models import Interview, Candidate, Job, User
    
    question_lower = question.lower()
    context_parts = []
    
    # Check if asking about today's interviews
    if any(word in question_lower for word in ["today", "today's", "this day"]):
        today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
        today_end = today_start + timedelta(days=1)
        
        result = await db.execute(
            select(Interview)
            .where(
                and_(
                    Interview.organization_id == organization_id,
                    Interview.scheduled_at >= today_start,
                    Interview.scheduled_at < today_end,
                    Interview.status == "scheduled"
                )
            )
            .options(
                selectinload(Interview.candidate),
                selectinload(Interview.job),
                selectinload(Interview.created_by_user)
            )
            .order_by(Interview.scheduled_at)
        )
        interviews = result.scalars().all()
        
        if interviews:
            context_parts.append("=== TODAY'S SCHEDULED INTERVIEWS ===")
            for interview in interviews:
                interview_info = [
                    f"\nInterview: {interview.title}",
                    f"Candidate: {interview.candidate.full_name}",
                    f"Position: {interview.job.title}",
                    f"Time: {interview.scheduled_at.strftime('%I:%M %p')}",
                    f"Duration: {interview.duration_minutes} minutes",
                    f"Type: {interview.interview_type}",
                ]
                if interview.location:
                    interview_info.append(f"Location: {interview.location}")
                if interview.meeting_link:
                    interview_info.append(f"Meeting Link: {interview.meeting_link}")
                if interview.notes:
                    interview_info.append(f"Notes: {interview.notes}")
                
                context_parts.append("\n".join(interview_info))
    
    # Check if asking about upcoming interviews (next 7 days)
    elif any(word in question_lower for word in ["upcoming", "next", "scheduled", "future"]):
        now = datetime.utcnow()
        week_later = now + timedelta(days=7)
        
        result = await db.execute(
            select(Interview)
            .where(
                and_(
                    Interview.organization_id == organization_id,
                    Interview.scheduled_at >= now,
                    Interview.scheduled_at < week_later,
                    Interview.status == "scheduled"
                )
            )
            .options(
                selectinload(Interview.candidate),
                selectinload(Interview.job),
                selectinload(Interview.created_by_user)
            )
            .order_by(Interview.scheduled_at)
            .limit(10)
        )
        interviews = result.scalars().all()
        
        if interviews:
            context_parts.append("=== UPCOMING INTERVIEWS (Next 7 Days) ===")
            for interview in interviews:
                interview_info = [
                    f"\nInterview: {interview.title}",
                    f"Candidate: {interview.candidate.full_name}",
                    f"Position: {interview.job.title}",
                    f"Date & Time: {interview.scheduled_at.strftime('%Y-%m-%d %I:%M %p')}",
                    f"Duration: {interview.duration_minutes} minutes",
                    f"Type: {interview.interview_type}",
                ]
                if interview.location:
                    interview_info.append(f"Location: {interview.location}")
                if interview.meeting_link:
                    interview_info.append(f"Meeting Link: {interview.meeting_link}")
                
                context_parts.append("\n".join(interview_info))
    
    return "\n\n".join(context_parts) if context_parts else ""


async def answer_question(
    question: str,
    organization_id: str,
    db,  # Accept db session as parameter
    history: List[Dict[str, str]] = None,
) -> Dict[str, Any]:
    """
    Answer a question using RAG (Retrieval Augmented Generation).
    
    Args:
        question: User's question
        organization_id: Organization ID for filtering documents
        db: Database session (AsyncSession)
        history: Previous conversation messages
    
    Returns:
        Dict with 'answer' and 'sources'
    """
    from app.rag.vector_search import vector_search

    sources = []
    context_text = ""
    interview_context = ""

    # Check if the question is about interviews and fetch relevant data
    question_lower = question.lower()
    if any(word in question_lower for word in ["interview", "interviews", "scheduled", "today", "upcoming"]):
        try:
            interview_context = await get_interview_context(question, organization_id, db)
        except Exception as e:
            print(f"ERROR fetching interview context: {e}")
            import traceback
            traceback.print_exc()

    # Search for relevant context using the provided db session
    try:
        results = await vector_search(question, organization_id, db, top_k=5)
        if results:
            sources = [
                {
                    "document_id": r["document_id"],
                    "doc_title": r["doc_title"],
                    "similarity": r["similarity"],
                    "excerpt": r["content"][:200] + "..." if len(r["content"]) > 200 else r["content"],
                }
                for r in results
                if r["similarity"] > 0.3
            ]
            context_text = "\n\n".join(
                f"[From: {r['doc_title']}]\n{r['content']}"
                for r in results[:3]
                if r["similarity"] > 0.3
            )
    except Exception as e:
        print(f"ERROR in vector_search: {e}")
        import traceback
        traceback.print_exc()
        context_text = ""
        sources = []

    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    
    # Add interview context if available
    if interview_context:
        messages.append({
            "role": "system",
            "content": f"Current interview information from the database:\n\n{interview_context}",
        })
    
    # Add document context if available
    if context_text:
        messages.append({
            "role": "system",
            "content": f"Relevant context from HR documents:\n\n{context_text}",
        })
    
    # Add note when no context is available
    if not interview_context and not context_text:
        messages.append({
            "role": "system",
            "content": "Note: No relevant documents or interview data found for this query. Respond naturally using general HR knowledge and best practices. If this is a greeting, respond warmly. If this requires specific organizational information (like schedules, names, or dates), politely ask for clarification or explain what information you would need access to.",
        })
    
    if history:
        messages.extend(history[-10:])
    messages.append({"role": "user", "content": question})

    # Use retry on just the OpenAI call
    try:
        response = await _call_openai_with_retry(messages)
        answer_text = response.choices[0].message.content
        if not answer_text:
            answer_text = "I apologize, but I couldn't generate a response. Please try rephrasing your question."
        
        return {
            "answer": answer_text,
            "sources": sources,
        }
    except Exception as e:
        print(f"ERROR calling OpenAI: {e}")
        import traceback
        traceback.print_exc()
        return {
            "answer": "I apologize, but I'm having trouble generating a response right now. Please try again in a moment.",
            "sources": [],
        }


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=5))
async def _call_openai_with_retry(messages: List[Dict[str, str]]):
    """Separate function for OpenAI call with retry logic."""
    return await client.chat.completions.create(
        model=settings.OPENAI_MODEL,
        messages=messages,
        max_tokens=1000,
        temperature=0.3,
    )
