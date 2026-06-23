#!/usr/bin/env python3
"""Seed the database with demo data."""
import asyncio
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.session import AsyncSessionLocal
from app.models.models import (
    Organization, User, Job, Candidate, Application, Interview,
    UserRole, JobStatus, EmploymentType, CandidateStatus, ApplicationStage, InterviewStatus
)
from app.core.security import hash_password


async def seed():
    async with AsyncSessionLocal() as db:
        existing = await db.scalar(select(Organization).where(Organization.slug == "acme-corp"))
        if existing:
            print("⏭️  Seed data already exists, skipping.")
            return

        # Organization
        org = Organization(
            id=str(uuid.uuid4()),
            name="Acme Corp",
            slug="acme-corp",
            description="A leading technology company",
            industry="Technology",
            size="51-200",
        )
        db.add(org)
        await db.flush()

        # Users
        users_data = [
            ("admin@acme.com", "Alice Admin", UserRole.ADMIN),
            ("recruiter@acme.com", "Bob Recruiter", UserRole.RECRUITER),
            ("recruiter2@acme.com", "Carol Chen", UserRole.RECRUITER),
            ("manager@acme.com", "Dave Manager", UserRole.HIRING_MANAGER),
            ("viewer@acme.com", "Eve Viewer", UserRole.VIEWER),
        ]
        users = []
        for email, name, role in users_data:
            user = User(
                id=str(uuid.uuid4()),
                organization_id=org.id,
                email=email,
                hashed_password=hash_password("Password123!"),
                full_name=name,
                role=role,
            )
            db.add(user)
            users.append(user)
        await db.flush()

        admin_user = users[0]

        # Jobs
        jobs_data = [
            {
                "title": "Senior Full-Stack Engineer",
                "department": "Engineering",
                "location": "San Francisco, CA",
                "employment_type": EmploymentType.FULL_TIME,
                "salary_min": 150000,
                "salary_max": 200000,
                "description": "We are looking for a Senior Full-Stack Engineer to join our team.",
                "requirements": "5+ years of experience, React, Node.js, PostgreSQL",
                "skills": ["React", "Node.js", "TypeScript", "PostgreSQL", "AWS"],
                "status": JobStatus.OPEN,
            },
            {
                "title": "Product Manager",
                "department": "Product",
                "location": "New York, NY",
                "employment_type": EmploymentType.FULL_TIME,
                "salary_min": 130000,
                "salary_max": 170000,
                "description": "Lead product strategy and roadmap for our core platform.",
                "requirements": "3+ years PM experience, technical background preferred",
                "skills": ["Product Strategy", "Agile", "Data Analysis", "Roadmapping"],
                "status": JobStatus.OPEN,
            },
            {
                "title": "DevOps Engineer",
                "department": "Engineering",
                "location": "Remote",
                "employment_type": EmploymentType.FULL_TIME,
                "salary_min": 120000,
                "salary_max": 160000,
                "description": "Build and maintain our cloud infrastructure.",
                "requirements": "4+ years DevOps, Kubernetes, AWS, CI/CD",
                "skills": ["Kubernetes", "AWS", "Docker", "Terraform", "CI/CD"],
                "status": JobStatus.OPEN,
            },
        ]
        jobs = []
        for jd in jobs_data:
            job = Job(id=str(uuid.uuid4()), organization_id=org.id, created_by=admin_user.id, **jd)
            db.add(job)
            jobs.append(job)
        await db.flush()

        # Candidates
        candidates_data = [
            ("John Smith", "john.smith@email.com", "Software Engineer", "TechCorp", 6.0,
             ["React", "Node.js", "TypeScript", "PostgreSQL", "AWS", "Docker"],
             "Experienced full-stack developer with strong React and Node.js skills."),
            ("Sarah Johnson", "sarah.j@email.com", "Senior Developer", "StartupXYZ", 8.0,
             ["React", "Python", "Django", "AWS", "TypeScript"],
             "Senior developer with extensive Python and React experience."),
            ("Michael Chen", "mchen@email.com", "DevOps Lead", "CloudCo", 7.0,
             ["Kubernetes", "AWS", "Docker", "Terraform", "Python", "CI/CD"],
             "DevOps specialist with strong cloud infrastructure experience."),
            ("Emily Davis", "emily.davis@email.com", "Product Manager", "ProductCo", 5.0,
             ["Product Strategy", "Agile", "Data Analysis", "Jira", "Roadmapping"],
             "Experienced PM with track record of shipping successful products."),
            ("Alex Rodriguez", "alex.r@email.com", "Full Stack Developer", "WebAgency", 4.0,
             ["React", "Node.js", "MongoDB", "Express", "AWS"],
             "Full-stack developer passionate about building scalable web applications."),
            ("Jessica Lee", "jess.lee@email.com", "Cloud Engineer", "CloudNine", 5.5,
             ["AWS", "Kubernetes", "Docker", "Terraform", "Python"],
             "Cloud engineer specializing in AWS and container orchestration."),
            ("David Kim", "d.kim@email.com", "Frontend Engineer", "UIStudio", 3.0,
             ["React", "TypeScript", "CSS", "Vue.js", "Next.js"],
             "Frontend specialist focused on creating exceptional user experiences."),
            ("Lisa Wang", "lisa.wang@email.com", "Backend Engineer", "DataSystems", 5.0,
             ["Python", "FastAPI", "PostgreSQL", "Redis", "Docker"],
             "Backend engineer with expertise in Python APIs and database optimization."),
            ("Robert Taylor", "r.taylor@email.com", "Platform Engineer", "PlatformInc", 9.0,
             ["Kubernetes", "AWS", "Go", "Python", "Terraform", "CI/CD"],
             "Senior platform engineer with decade of infrastructure experience."),
            ("Amanda Wilson", "a.wilson@email.com", "Senior PM", "BigTech", 7.0,
             ["Product Strategy", "Analytics", "A/B Testing", "SQL", "Roadmapping"],
             "Senior PM with deep analytics background and strong stakeholder management."),
        ]

        candidates = []
        for name, email, title, company, exp, skills, summary in candidates_data:
            candidate = Candidate(
                id=str(uuid.uuid4()),
                organization_id=org.id,
                full_name=name,
                email=email,
                current_title=title,
                current_company=company,
                years_experience=exp,
                skills=skills,
                summary=summary,
                status=CandidateStatus.ACTIVE,
                work_history=[{
                    "title": title,
                    "company": company,
                    "start_date": "2020-01",
                    "is_current": True,
                    "description": f"Working as {title} at {company}",
                }],
                education=[{
                    "degree": "Bachelor's",
                    "field": "Computer Science",
                    "institution": "State University",
                    "end_year": 2018,
                }],
            )
            db.add(candidate)
            candidates.append(candidate)
        await db.flush()

        # Applications
        applications_data = [
            (jobs[0].id, candidates[0].id, ApplicationStage.INTERVIEW),
            (jobs[0].id, candidates[1].id, ApplicationStage.SHORTLISTED),
            (jobs[0].id, candidates[4].id, ApplicationStage.APPLIED),
            (jobs[0].id, candidates[6].id, ApplicationStage.APPLIED),
            (jobs[1].id, candidates[3].id, ApplicationStage.OFFER),
            (jobs[1].id, candidates[9].id, ApplicationStage.INTERVIEW),
            (jobs[2].id, candidates[2].id, ApplicationStage.INTERVIEW),
            (jobs[2].id, candidates[5].id, ApplicationStage.SHORTLISTED),
            (jobs[2].id, candidates[8].id, ApplicationStage.APPLIED),
            (jobs[0].id, candidates[7].id, ApplicationStage.SHORTLISTED),
        ]

        applications = []
        for job_id, cand_id, stage in applications_data:
            app = Application(
                id=str(uuid.uuid4()),
                organization_id=org.id,
                job_id=job_id,
                candidate_id=cand_id,
                stage=stage,
            )
            db.add(app)
            applications.append(app)
        await db.flush()

        # Interviews
        now = datetime.now(timezone.utc)
        interviews_data = [
            (jobs[0].id, candidates[0].id, applications[0].id, "Technical Interview", now + timedelta(days=2)),
            (jobs[1].id, candidates[3].id, applications[4].id, "Final Round", now + timedelta(days=1)),
            (jobs[2].id, candidates[2].id, applications[6].id, "Technical Screen", now + timedelta(days=3)),
            (jobs[1].id, candidates[9].id, applications[5].id, "Behavioral Interview", now + timedelta(days=4)),
            (jobs[0].id, candidates[1].id, applications[1].id, "System Design", now + timedelta(days=5)),
        ]

        for job_id, cand_id, app_id, title, scheduled_at in interviews_data:
            interview = Interview(
                id=str(uuid.uuid4()),
                organization_id=org.id,
                job_id=job_id,
                candidate_id=cand_id,
                application_id=app_id,
                created_by=admin_user.id,
                title=title,
                scheduled_at=scheduled_at,
                duration_minutes=60,
                meeting_link="https://meet.google.com/demo",
                status=InterviewStatus.SCHEDULED,
            )
            db.add(interview)

        await db.commit()
        print("✅ Seed data created successfully!")
        print(f"   Organization: {org.name} (slug: {org.slug})")
        print(f"   Users: {len(users)} created")
        print(f"   Login: admin@acme.com / Password123!")
        print(f"   Jobs: {len(jobs)} created")
        print(f"   Candidates: {len(candidates)} created")
        print(f"   Applications: {len(applications_data)} created")


if __name__ == "__main__":
    asyncio.run(seed())
