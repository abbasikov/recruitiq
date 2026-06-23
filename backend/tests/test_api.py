"""Basic API tests."""
import pytest
import asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
import os

os.environ.setdefault("DATABASE_URL", "postgresql://recruitiq:recruitiq_pass@localhost:5432/recruitiq_test")
os.environ.setdefault("JWT_SECRET", "test-secret-key-that-is-long-enough-for-testing")
os.environ.setdefault("JWT_REFRESH_SECRET", "test-refresh-key-that-is-long-enough-for-testing")
os.environ.setdefault("OPENAI_API_KEY", "test-key")

from app.main import app
from app.db.session import get_db, Base


TEST_DB_URL = os.environ["DATABASE_URL"].replace("postgresql://", "postgresql+asyncpg://")
test_engine = create_async_engine(TEST_DB_URL)
TestSession = async_sessionmaker(test_engine, class_=AsyncSession, expire_on_commit=False)


async def override_get_db():
    async with TestSession() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(scope="session")
def event_loop():
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()


@pytest.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


@pytest.mark.asyncio
async def test_health(client):
    response = await client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


@pytest.mark.asyncio
async def test_register_and_login(client):
    # Register
    res = await client.post("/api/v1/auth/register", json={
        "organization_name": "Test Org",
        "full_name": "Test User",
        "email": "testuser_unique@test.com",
        "password": "Password123!",
    })
    assert res.status_code in (201, 400), res.text
    if res.status_code == 201:
        data = res.json()
        assert "access_token" in data
        assert "refresh_token" in data

    # Login
    res = await client.post("/api/v1/auth/login", json={
        "email": "testuser_unique@test.com",
        "password": "Password123!",
    })
    assert res.status_code == 200
    token = res.json()["access_token"]

    # Me
    res = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert res.json()["email"] == "testuser_unique@test.com"


@pytest.mark.asyncio
async def test_jobs_crud(client):
    # Login first
    await client.post("/api/v1/auth/register", json={
        "organization_name": "Jobs Test Org",
        "full_name": "Jobs Tester",
        "email": "jobstester@test.com",
        "password": "Password123!",
    })
    login = await client.post("/api/v1/auth/login", json={
        "email": "jobstester@test.com", "password": "Password123!"
    })
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Create job
    res = await client.post("/api/v1/jobs", json={
        "title": "Test Engineer",
        "department": "QA",
        "status": "open",
        "skills": ["Python", "Testing"],
    }, headers=headers)
    assert res.status_code == 201
    job_id = res.json()["id"]

    # Get job
    res = await client.get(f"/api/v1/jobs/{job_id}", headers=headers)
    assert res.status_code == 200
    assert res.json()["title"] == "Test Engineer"

    # List jobs
    res = await client.get("/api/v1/jobs", headers=headers)
    assert res.status_code == 200
    assert res.json()["total"] >= 1

    # Update
    res = await client.patch(f"/api/v1/jobs/{job_id}", json={"status": "closed"}, headers=headers)
    assert res.status_code == 200

    # Delete
    res = await client.delete(f"/api/v1/jobs/{job_id}", headers=headers)
    assert res.status_code == 204
