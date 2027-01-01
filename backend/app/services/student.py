import re
import json
import httpx

# Technical skills bank
SKILLS_BANK = {
    "python", "javascript", "typescript", "java", "c++", "c#", "ruby", "php", "go", "rust", "scala",
    "sql", "nosql", "mongodb", "postgresql", "mysql", "sqlite", "redis", "cassandra",
    "react", "angular", "vue", "next.js", "node.js", "express", "django", "flask", "fastapi", "spring",
    "html", "css", "tailwind", "bootstrap", "sass",
    "machine learning", "deep learning", "nlp", "computer vision", "tensorflow", "pytorch", "scikit-learn", 
    "pandas", "numpy", "keras", "xgboost", "llm", "rag",
    "aws", "azure", "gcp", "docker", "kubernetes", "git", "github", "ci/cd", "jenkins", "terraform"
}

def analyze_resume_text(text: str, target_role: str = "Software Engineer", api_keys: dict = None) -> dict:
    openai_key = api_keys.get("openai_api_key") if api_keys else None
    gemini_key = api_keys.get("gemini_api_key") if api_keys else None
    
    if gemini_key or openai_key:
        prompt = f"""You are an expert technical recruiter and HR specialist. Review this resume text for a candidate applying for the target role: '{target_role}'.
        
Resume content (first 6000 chars):
{text[:6000]}

Please analyze the resume and respond with ONLY a valid JSON object matching this structure (no markdown formatting, no code blocks):
{{
  "score": 85,  // An overall score from 0 to 100
  "skills_detected": ["SKILL1", "SKILL2", ...],  // Tech skills found in the resume
  "role_match_percentage": 78.5,  // Likelihood match for the target role from 0 to 100
  "matched_skills": ["SKILL1", ...],  // Skills from the target role requirements that the candidate possesses
  "missing_skills": ["SKILL2", ...],  // Skills from the target role requirements that the candidate lacks
  "recommendations": [
    "recs 1",
    "recs 2",
    ...
  ]
}}
"""
        try:
            raw = ""
            if gemini_key:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"
                res = httpx.post(url, headers={"x-goog-api-key": gemini_key}, json={"contents": [{"parts": [{"text": prompt}]}]}, timeout=25.0)
                if res.status_code == 200:
                    raw = res.json()["candidates"][0]["content"]["parts"][0]["text"]
            elif openai_key:
                url = "https://api.openai.com/v1/chat/completions"
                res = httpx.post(
                    url,
                    headers={"Authorization": f"Bearer {openai_key}", "Content-Type": "application/json"},
                    json={"model": "gpt-4o-mini", "messages": [{"role": "user", "content": prompt}],
                          "response_format": {"type": "json_object"}, "temperature": 0.3},
                    timeout=25.0
                )
                if res.status_code == 200:
                    raw = res.json()["choices"][0]["message"]["content"]
                    
            if raw:

                clean_json = re.sub(r"```(?:json)?\n?(.*?)\n?```", r"\1", raw, flags=re.DOTALL).strip()
                parsed = json.loads(clean_json)
                
                score = int(parsed.get("score", 70))
                skills_detected = list(parsed.get("skills_detected", []))
                role_match_percentage = float(parsed.get("role_match_percentage", 50.0))
                matched_skills = list(parsed.get("matched_skills", []))
                missing_skills = list(parsed.get("missing_skills", []))
                recommendations = list(parsed.get("recommendations", []))
                
                return {
                    "score": score,
                    "skills_detected": skills_detected,
                    "section_coverage": {
                        "education": "education" in text.lower() or "degree" in text.lower(),
                        "experience": "experience" in text.lower() or "work" in text.lower() or "employment" in text.lower(),
                        "projects": "project" in text.lower() or "projects" in text.lower(),
                        "skills": "skill" in text.lower() or "skills" in text.lower()
                    },
                    "role_match_percentage": role_match_percentage,
                    "matched_skills": matched_skills,
                    "missing_skills": missing_skills,
                    "recommendations": recommendations,
                    "ai_enhanced": True
                }
        except Exception:
            pass  # Fall through to local parsing

    text_lower = text.lower()
    
    # 1. Detect skills
    found_skills = []
    for skill in SKILLS_BANK:
        # Match using word boundaries to prevent substring matching issues
        pattern = r'\b' + re.escape(skill) + r'\b'
        # Handle special cases like c++
        if skill == "c++":
            pattern = r'\bc\+\+'
        elif skill == "next.js":
            pattern = r'\bnext\.js\b'
        
        if re.search(pattern, text_lower):
            found_skills.append(skill.upper())
            
    # 2. Section scoring
    sections = {
        "education": ["education", "academic", "university", "college", "degree", "gpa"],
        "experience": ["experience", "employment", "work history", "intern", "professional experience"],
        "projects": ["projects", "personal projects", "academic projects", "key projects"],
        "skills": ["skills", "technical skills", "technologies", "proficiencies"]
    }
    
    section_scores = {}
    for sect, terms in sections.items():
        found = False
        for term in terms:
            if term in text_lower:
                found = True
                break
        section_scores[sect] = 20 if found else 0
        
    # 3. Overall Resume Score
    base_score = sum(section_scores.values()) # Max 80
    
    # Add score based on skills count
    skills_points = min(20, len(found_skills) * 2) # Max 20 points
    total_score = base_score + skills_points
    
    # Target role keyword matching
    role_requirements = {
        "Software Engineer": ["javascript", "typescript", "java", "c++", "git", "react", "node.js", "sql", "fastapi"],
        "Data Scientist": ["python", "sql", "machine learning", "nlp", "tensorflow", "pandas", "numpy", "scikit-learn"],
        "Data Analyst": ["sql", "excel", "python", "pandas", "tableau", "power bi", "statistics"],
        "Web Developer": ["html", "css", "javascript", "react", "vue", "tailwind", "node.js", "bootstrap"]
    }
    
    req_skills = role_requirements.get(target_role, ["python", "javascript", "sql", "git"])
    matched_role_skills = [s.upper() for s in req_skills if s in text_lower]
    missing_role_skills = [s.upper() for s in req_skills if s not in text_lower]
    
    # Placement prediction calculations
    role_match_pct = (len(matched_role_skills) / len(req_skills)) * 100 if req_skills else 100.0
    
    # Recommendations
    recs = []
    if section_scores["experience"] == 0:
        recs.append("Add a work history or internships section to show real-world application of skills.")
    if section_scores["projects"] == 0:
        recs.append("Add personal or academic projects to demonstrate hands-on coding capabilities.")
    if len(found_skills) < 5:
        recs.append("List more technical skills and developer tools (e.g. Git, Docker, Postgres) to enhance keyword matching.")
    if missing_role_skills:
        recs.append(f"Consider acquiring core skills needed for '{target_role}': {', '.join(missing_role_skills[:3])}.")
    if len(text.split()) < 150:
        recs.append("Your resume seems brief. Expand on project descriptions, using the STAR method (Situation, Task, Action, Result).")
    
    if not recs:
        recs.append("Your resume structure looks solid! Focus on adding quantifiable results to your experience bullet points.")
        
    return {
        "score": total_score,
        "skills_detected": found_skills,
        "section_coverage": {k: v > 0 for k, v in section_scores.items()},
        "role_match_percentage": round(role_match_pct, 1),
        "matched_skills": matched_role_skills,
        "missing_skills": missing_role_skills,
        "recommendations": recs
    }

def predict_student_placement(
    gpa: float,
    projects_count: int,
    internships_count: int,
    backlogs: int,
    aptitude_score: float, # 0-100
    communication_score: float # 0-100
) -> dict:
    # Rule-based predictive scoring (mimicking a logistic regression model trained on student data)
    # Weights: GPA (+15), Projects (+8), Internships (+12), Backlogs (-25), Aptitude (+0.3), Comm (+0.2)
    score = (gpa * 12) + (projects_count * 5) + (internships_count * 10) - (backlogs * 20) + (aptitude_score * 0.25) + (communication_score * 0.25)
    
    # Normalize score to percentage
    # A perfect student: GPA 4.0, Projects 4, Internships 2, Backlogs 0, Aptitude 100, Comm 100
    # Perfect score: 48 + 20 + 20 - 0 + 25 + 25 = 138
    # Baseline normalizer
    likelihood = (score / 120) * 100
    likelihood = max(5.0, min(99.0, likelihood)) # clamp between 5% and 99%
    
    recs = []
    if backlogs > 0:
        recs.append("Clear any active backlogs as many companies have strict zero-backlog policies.")
    if gpa < 3.0:
        recs.append("Work on raising your cumulative GPA above 3.0 to meet the cut-off for tier-1 recruiters.")
    if internships_count == 0:
        recs.append("Secure at least one internship or industrial training to build industrial experience.")
    if projects_count < 2:
        recs.append("Build 2-3 comprehensive projects demonstrating full-stack or data-science capability.")
    if aptitude_score < 70:
        recs.append("Practice aptitude questions and coding challenges daily to pass initial filtering rounds.")
    if communication_score < 70:
        recs.append("Participate in mock interviews and presentation rounds to build soft skills confidence.")
        
    if not recs:
        recs.append("Excellent profile! Focus on advanced algorithmic coding and system design preparation.")
        
    status = "High Likelihood" if likelihood > 75 else "Moderate Likelihood" if likelihood > 50 else "Action Required"
    
    return {
        "placement_chance": round(likelihood, 1),
        "status": status,
        "recommendations": recs
    }
