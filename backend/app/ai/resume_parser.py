import io
import json
from typing import Any
from openai import AsyncOpenAI
from tenacity import retry, stop_after_attempt, wait_exponential
from pypdf import PdfReader

from app.core.config import settings

client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

RESUME_SCHEMA = {
    "type": "object",
    "properties": {
        "name": {"type": "string"},
        "email": {"type": "string"},
        "phone": {"type": "string"},
        "location": {"type": "string"},
        "linkedin": {"type": "string"},
        "github": {"type": "string"},
        "portfolio": {"type": "string"},
        "current_title": {"type": "string"},
        "current_company": {"type": "string"},
        "years_experience": {"type": "number"},
        "summary": {"type": "string"},
        "skills": {"type": "array", "items": {"type": "string"}},
        "work_history": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "company": {"type": "string"},
                    "location": {"type": "string"},
                    "start_date": {"type": "string"},
                    "end_date": {"type": "string"},
                    "is_current": {"type": "boolean"},
                    "description": {"type": "string"},
                },
                "required": ["title", "company"],
            },
        },
        "education": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "degree": {"type": "string"},
                    "field": {"type": "string"},
                    "institution": {"type": "string"},
                    "start_year": {"type": "integer"},
                    "end_year": {"type": "integer"},
                },
            },
        },
        "certifications": {"type": "array", "items": {"type": "string"}},
        "projects": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": {"type": "string"},
                    "description": {"type": "string"},
                    "technologies": {"type": "array", "items": {"type": "string"}},
                },
            },
        },
    },
    "required": ["name", "email", "skills"],
}


def extract_text_from_pdf(content: bytes) -> str:
    reader = PdfReader(io.BytesIO(content))
    return "\n".join(page.extract_text() or "" for page in reader.pages)


def extract_text_from_docx(content: bytes) -> str:
    try:
        import docx
        doc = docx.Document(io.BytesIO(content))
        return "\n".join(p.text for p in doc.paragraphs)
    except Exception:
        return ""


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
async def parse_resume(content: bytes, mime_type: str) -> dict[str, Any]:
    if mime_type == "application/pdf":
        raw_text = extract_text_from_pdf(content)
    else:
        raw_text = extract_text_from_docx(content)

    if not raw_text.strip():
        return {"name": "Unknown", "email": "unknown@example.com", "skills": [], "raw_text": ""}

    response = await client.chat.completions.create(
        model=settings.OPENAI_MODEL,
        messages=[
            {
                "role": "system",
                "content": """You are an expert resume parser. Extract structured information from the resume text. 
Return ONLY valid JSON with these fields:
- name, email, phone, location, linkedin, github, portfolio
- current_title, current_company, years_experience
- summary (professional summary or objective)
- skills (array of technical and professional skills)
- work_history (array of jobs with: title, company, location, start_date, end_date, is_current, description)
- education (array with: degree, field, institution, start_year, end_year)
- certifications (array of certification names)
- projects (array with: name, description, technologies)

IMPORTANT:
- Extract ALL skills mentioned in the resume, including technologies, frameworks, tools, languages
- Extract ALL work experiences with complete details
- For dates, use format like "March 2022" or "2022" or "Present"
- Ensure all arrays are populated if data exists""",
            },
            {
                "role": "user",
                "content": f"Parse this resume and extract all relevant information:\n\n{raw_text[:8000]}",
            },
        ],
        response_format={"type": "json_object"},
        max_tokens=3000,
        temperature=0,
    )

    try:
        parsed = json.loads(response.choices[0].message.content)
        parsed["raw_text"] = raw_text
        for field in ("skills", "work_history", "education", "certifications", "projects"):
            val = parsed.get(field)
            if val is None:
                parsed[field] = []
            elif isinstance(val, dict):
                parsed[field] = [val]
        return parsed
    except json.JSONDecodeError:
        return {"name": "Unknown", "email": "unknown@example.com", "skills": [], "raw_text": raw_text}
