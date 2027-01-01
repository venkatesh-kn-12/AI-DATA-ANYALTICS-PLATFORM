import os
import re
import json
import math
import httpx
from pypdf import PdfReader
from collections import Counter

# ─────────────────────────────────────────────────────────────────────────────
# Stopwords
# ─────────────────────────────────────────────────────────────────────────────
STOPWORDS = {
    "i", "me", "my", "myself", "we", "our", "ours", "ourselves", "you", "your",
    "yours", "yourself", "yourselves", "he", "him", "his", "himself", "she",
    "her", "hers", "herself", "it", "its", "itself", "they", "them", "their",
    "theirs", "themselves", "what", "which", "who", "whom", "this", "that",
    "these", "those", "am", "is", "are", "was", "were", "be", "been", "being",
    "have", "has", "had", "having", "do", "does", "did", "doing", "a", "an",
    "the", "and", "but", "if", "or", "because", "as", "until", "while", "of",
    "at", "by", "for", "with", "about", "against", "between", "into", "through",
    "during", "before", "after", "above", "below", "to", "from", "up", "down",
    "in", "out", "on", "off", "over", "under", "again", "further", "then",
    "once", "here", "there", "when", "where", "why", "how", "all", "any",
    "both", "each", "few", "more", "most", "other", "some", "such", "no",
    "nor", "not", "only", "own", "same", "so", "than", "too", "very", "s",
    "t", "can", "will", "just", "don", "should", "now", "also", "its",
    "may", "might", "shall", "would", "could", "must", "et", "al", "fig",
    "table", "section", "chapter", "page", "note", "example", "given", "let",
    "using", "used", "use", "thus", "hence", "therefore", "since", "however",
    "although", "despite", "whereas", "whether", "within", "without", "upon",
    "following", "along", "across", "among", "per", "via", "see", "shown",
    "defined", "called", "known", "based", "made", "used", "used", "first",
    "second", "third", "one", "two", "three", "four", "five", "six", "seven",
    "eight", "nine", "ten"
}

# ─────────────────────────────────────────────────────────────────────────────
# PDF Text Extraction
# ─────────────────────────────────────────────────────────────────────────────
def extract_pdf_text(filepath: str) -> tuple[str, int]:
    """Returns (full_text, page_count)."""
    try:
        reader = PdfReader(filepath)
        pages_text = []
        for page in reader.pages:
            t = page.extract_text()
            pages_text.append(t or "")
        return "\n".join(pages_text).strip(), len(reader.pages)
    except Exception as e:
        return "Error reading PDF", 0


# ─────────────────────────────────────────────────────────────────────────────
# Reading Statistics & Readability
# ─────────────────────────────────────────────────────────────────────────────
def count_syllables(word: str) -> int:
    """Approximate syllable count for a word."""
    word = word.lower().strip(".,!?;:\"'")
    if len(word) <= 3:
        return 1
    vowels = "aeiouy"
    count = 0
    prev_vowel = False
    for ch in word:
        is_v = ch in vowels
        if is_v and not prev_vowel:
            count += 1
        prev_vowel = is_v
    # Silent e
    if word.endswith("e") and count > 1:
        count -= 1
    return max(1, count)


def compute_reading_stats(text: str, page_count: int) -> dict:
    """
    Returns word_count, sentence_count, avg_sentence_length, 
    syllable_count, flesch_score, grade_level, reading_time_mins, difficulty_label.
    """
    clean = re.sub(r'\s+', ' ', text).strip()
    words = re.findall(r'\b[a-zA-Z]+\b', clean)
    word_count = len(words)

    # Sentence splitting
    sentences = re.split(r'(?<=[.!?])\s+', clean)
    sentences = [s for s in sentences if len(s.strip()) > 5]
    sentence_count = max(1, len(sentences))

    avg_sentence_length = round(word_count / sentence_count, 1)

    # Syllable count (sample first 500 words for speed)
    sample_words = words[:500]
    syllable_count = sum(count_syllables(w) for w in sample_words)
    # Scale to full text
    if len(sample_words) > 0:
        syllable_count = int(syllable_count * (word_count / len(sample_words)))

    # Flesch Reading Ease
    if word_count > 0 and sentence_count > 0:
        flesch = 206.835 - 1.015 * (word_count / sentence_count) - 84.6 * (syllable_count / max(1, word_count))
        flesch = round(max(0, min(100, flesch)), 1)
    else:
        flesch = 50.0

    # Flesch-Kincaid Grade Level
    if word_count > 0:
        fk_grade = 0.39 * (word_count / sentence_count) + 11.8 * (syllable_count / max(1, word_count)) - 15.59
        fk_grade = round(max(1, min(18, fk_grade)), 1)
    else:
        fk_grade = 8.0

    # Reading time (avg 238 wpm)
    reading_time_mins = round(word_count / 238, 1)

    # Difficulty label
    if flesch >= 70:
        difficulty = "Easy"
    elif flesch >= 50:
        difficulty = "Moderate"
    elif flesch >= 30:
        difficulty = "Difficult"
    else:
        difficulty = "Very Difficult"

    return {
        "word_count": word_count,
        "sentence_count": sentence_count,
        "page_count": page_count,
        "avg_sentence_length": avg_sentence_length,
        "flesch_score": flesch,
        "grade_level": fk_grade,
        "reading_time_mins": reading_time_mins,
        "difficulty": difficulty
    }


# ─────────────────────────────────────────────────────────────────────────────
# Section / Chapter Detection
# ─────────────────────────────────────────────────────────────────────────────
def detect_sections(text: str) -> list[dict]:
    """
    Heuristically split the document into titled sections.
    Returns list of { title, content, word_count }.
    """
    lines = text.split('\n')
    sections = []
    current_title = "Introduction"
    current_lines = []

    # Patterns that look like section headers:
    # - ALL CAPS line (length 4-80)
    # - Lines starting with digits like "1.", "1.1", "Chapter 1"
    # - Lines where most words are Title Case and line length < 80
    header_patterns = [
        r'^(Chapter|CHAPTER|Section|SECTION|Unit|UNIT|Topic|TOPIC|Part|PART)\s+[\dIVXivx]+',
        r'^\d+[\.\)]\s+[A-Z][A-Za-z\s]{3,60}$',
        r'^\d+\.\d+[\s\.\)]+[A-Z][A-Za-z\s]{3,50}$',
        r'^[A-Z][A-Z\s]{4,60}$',   # ALL CAPS (short lines)
    ]
    compiled = [re.compile(p) for p in header_patterns]

    def is_header(line: str) -> bool:
        stripped = line.strip()
        if len(stripped) < 3 or len(stripped) > 100:
            return False
        for pat in compiled:
            if pat.match(stripped):
                return True
        # Title Case check: most words are capitalized and line is short
        words_in_line = stripped.split()
        if 2 <= len(words_in_line) <= 10:
            caps = sum(1 for w in words_in_line if w and w[0].isupper())
            if caps / len(words_in_line) >= 0.7 and len(stripped) < 70:
                return True
        return False

    for line in lines:
        if is_header(line) and len(current_lines) > 5:
            # Save previous section
            content = " ".join(current_lines).strip()
            if content:
                sections.append({
                    "title": current_title,
                    "content": content,
                    "word_count": len(content.split())
                })
            current_title = line.strip()
            current_lines = []
        else:
            current_lines.append(line)

    # Final section
    content = " ".join(current_lines).strip()
    if content:
        sections.append({
            "title": current_title,
            "content": content,
            "word_count": len(content.split())
        })

    # If no sections detected, return the whole doc as one section
    if not sections:
        sections = [{"title": "Document Content", "content": text[:5000], "word_count": len(text.split())}]

    return sections[:12]  # Limit to 12 sections


# ─────────────────────────────────────────────────────────────────────────────
# Study Notes Generator
# ─────────────────────────────────────────────────────────────────────────────
def generate_study_notes(sections: list[dict]) -> list[dict]:
    """
    For each section, extract bullet-point key sentences using TF scoring.
    Returns list of { section, points }.
    """
    result = []

    for sec in sections:
        content = sec["content"]
        sents = re.split(r'(?<=[.!?])\s+', content)
        sents = [s.strip() for s in sents if len(s.strip()) > 20]

        if not sents:
            continue

        # Score sentences: prefer those with numbers, definitions, key verbs
        scored = []
        for s in sents:
            score = 0
            # Contains a number
            if re.search(r'\d+', s):
                score += 2
            # Contains definition-like words
            if re.search(r'\b(is|are|defined|refers|means|denotes|represents|describes|called)\b', s, re.I):
                score += 3
            # Contains important academic verbs
            if re.search(r'\b(results?|shows?|proves?|demonstrates?|indicates?|concludes?|therefore|thus|hence|formula|equation)\b', s, re.I):
                score += 2
            # Capitalized term followed by explanation
            if re.match(r'^[A-Z][A-Za-z]+\s+(is|are|was|were|refers|means)', s):
                score += 3
            # Length bonus (medium sentences are best)
            wlen = len(s.split())
            if 8 <= wlen <= 30:
                score += 1
            scored.append((score, s))

        # Take top 5 sorted by score
        top = sorted(scored, key=lambda x: x[0], reverse=True)[:5]
        points = [s for _, s in top if s]

        if points:
            result.append({
                "section": sec["title"],
                "points": points
            })

    return result[:10]


# ─────────────────────────────────────────────────────────────────────────────
# Flashcard Generator
# ─────────────────────────────────────────────────────────────────────────────
def extract_flashcards(text: str) -> list[dict]:
    """
    Extract term-definition pairs using multiple heuristic patterns.
    Returns list of { term, definition }.
    """
    flashcards = []
    seen_terms = set()

    # Pattern 1: "Term: definition text" or "Term – definition"
    pat1 = re.compile(
        r'([A-Z][A-Za-z\s\-]{2,40})'     # Term (starts with capital)
        r'\s*(?:[:–—])\s*'                # Separator
        r'([A-Za-z][^.\n]{15,200}\.)',    # Definition (ends with period)
    )
    # Pattern 2: "Term is/are/refers to/means ..."
    pat2 = re.compile(
        r'([A-Z][a-zA-Z\s]{2,35})\s+'
        r'\b(?:is|are|refers? to|means?|denotes?|defined as|known as|called)\b\s+'
        r'([a-zA-Z][^.\n]{10,200}\.)',
        re.IGNORECASE
    )
    # Pattern 3: Numbered definitions "1. Term - definition"
    pat3 = re.compile(
        r'^\s*\d+[\.\)]\s+([A-Z][A-Za-z\s]{2,35})\s*[-–:]\s*([A-Za-z][^.\n]{10,150}\.)',
        re.MULTILINE
    )

    for pat in [pat1, pat2, pat3]:
        for m in pat.finditer(text):
            term = m.group(1).strip().rstrip(' -–:')
            definition = m.group(2).strip()
            term_key = term.lower()

            if (term_key not in seen_terms
                    and len(term.split()) <= 6
                    and len(definition) > 15
                    and len(flashcards) < 20):
                seen_terms.add(term_key)
                # Capitalize and clean
                flashcards.append({
                    "term": term.strip(),
                    "definition": definition.strip()
                })

    # Fallback: extract sentences with "is defined as" or "is the"
    if len(flashcards) < 5:
        for sent in re.split(r'(?<=[.!?])\s+', text):
            m = re.match(
                r'([A-Z][a-zA-Z\s]{2,30})\s+(?:is|are)\s+(?:the|a|an)\s+([^.!?]{15,200}[.!?])',
                sent.strip()
            )
            if m and len(flashcards) < 20:
                term = m.group(1).strip()
                defn = f"{m.group(1).strip()} is {m.group(2).strip()}"
                term_key = term.lower()
                if term_key not in seen_terms and len(term.split()) <= 5:
                    seen_terms.add(term_key)
                    flashcards.append({"term": term, "definition": defn})

    return flashcards[:5]


# ─────────────────────────────────────────────────────────────────────────────
# Key Facts & Entity Extraction
# ─────────────────────────────────────────────────────────────────────────────
def extract_key_entities(text: str) -> dict:
    """
    Extracts: dates, numbers-with-context, formulas/equations, 
    acronyms, and quoted terms.
    """
    # Dates
    date_pattern = re.compile(
        r'\b(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}|\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:,\s*\d{4})?|\b\d{4}\b)',
        re.IGNORECASE
    )
    dates = list(set(date_pattern.findall(text)))[:8]

    # Numbers with surrounding context (meaningful stats)
    num_ctx_pattern = re.compile(
        r'([A-Za-z\s]{3,30})\s*(?:is|are|=|:|was)\s*(\d+(?:\.\d+)?(?:\s*%|ms|kb|mb|gb|hz|khz|mhz|nm|km|cm|mm|kg|g|ml|l|m|s)?)',
        re.IGNORECASE
    )
    numbers = []
    for m in num_ctx_pattern.finditer(text):
        ctx = m.group(1).strip()
        val = m.group(2).strip()
        if len(ctx) > 3:
            numbers.append(f"{ctx} = {val}")
    numbers = list(dict.fromkeys(numbers))[:10]  # deduplicate

    # Formulas/equations: lines with =, ∑, ∫, variables like x=, y=, f(x)
    formula_pattern = re.compile(
        r'(?:[A-Za-z_]\w*\s*=\s*[^,\n]{3,60}|[∑∫∂∇√±×÷≤≥≠∞][^\n]{3,60})',
    )
    formulas = [m.group().strip() for m in formula_pattern.finditer(text)]
    formulas = [f for f in formulas if len(f) > 5][:8]

    # Acronyms: ALLCAPS words 2-6 letters
    acronym_pattern = re.compile(r'\b([A-Z]{2,6})\b')
    all_acronyms = Counter(acronym_pattern.findall(text))
    # Filter common English words
    ignore = {"I", "A", "OK", "IN", "IS", "IT", "OF", "OR", "TO", "AS", "AT", "BY", "DO", "NO"}
    acronyms = [(word, count) for word, count in all_acronyms.most_common(12) if word not in ignore]

    # Quoted/defined terms: "term" or 'term'
    quoted = re.findall(r'[""\']([\w\s]{2,30})[""\']\s*(?:is|are|refers|means|denotes)', text)
    quoted = list(set(quoted))[:6]

    return {
        "dates": dates,
        "statistics": numbers,
        "formulas": formulas,
        "acronyms": [{"term": a[0], "count": a[1]} for a in acronyms],
        "defined_terms": quoted
    }


# ─────────────────────────────────────────────────────────────────────────────
# Concept Frequency
# ─────────────────────────────────────────────────────────────────────────────
def compute_concept_frequency(text: str) -> list[dict]:
    """
    Returns top 15 meaningful terms with their frequency and relative weight.
    """
    clean = re.sub(r'[^a-zA-Z\s]', ' ', text.lower())
    words = re.findall(r'\b[a-z]{4,}\b', clean)
    filtered = [w for w in words if w not in STOPWORDS]

    # Bigrams (two-word phrases)
    bigrams = []
    for i in range(len(words) - 1):
        w1, w2 = words[i], words[i + 1]
        if w1 not in STOPWORDS and w2 not in STOPWORDS and len(w1) > 3 and len(w2) > 3:
            bigrams.append(f"{w1} {w2}")

    word_freq = Counter(filtered)
    bigram_freq = Counter(bigrams)

    # Merge: bigrams that appear 3+ times are preferred
    combined = {}
    for phrase, count in bigram_freq.most_common(20):
        if count >= 2:
            combined[phrase] = count * 2  # weight bigrams higher

    for word, count in word_freq.most_common(30):
        if word not in combined:
            combined[word] = count

    # Sort and take top 15
    sorted_terms = sorted(combined.items(), key=lambda x: x[1], reverse=True)[:15]
    max_count = sorted_terms[0][1] if sorted_terms else 1

    return [
        {
            "term": term,
            "count": count,
            "weight": round(count / max_count * 100)
        }
        for term, count in sorted_terms
    ]


# ─────────────────────────────────────────────────────────────────────────────
# Vocabulary / Glossary Extractor
# ─────────────────────────────────────────────────────────────────────────────
def extract_vocabulary(text: str) -> list[dict]:
    """
    Extract domain-specific / uncommon terms with their usage context.
    """
    # Consider words with 8+ characters that aren't stopwords as "domain terms"
    words = re.findall(r'\b[a-zA-Z]{8,}\b', text)
    filtered = [w.lower() for w in words if w.lower() not in STOPWORDS]
    freq = Counter(filtered)

    # Pick words that appear 2-15 times (uncommon but repeated = domain terms)
    domain_terms = [(w, c) for w, c in freq.most_common(60) if 1 <= c <= 20][:25]

    result = []
    for term, count in domain_terms:
        # Find first usage context (a sentence containing the term)
        pattern = re.compile(r'[^.!?]*\b' + re.escape(term) + r'\b[^.!?]*[.!?]', re.IGNORECASE)
        match = pattern.search(text)
        context = match.group().strip() if match else ""
        # Trim context
        if len(context) > 200:
            context = context[:200] + "..."
        result.append({
            "term": term,
            "frequency": count,
            "context": context
        })

    return result[:15]


# ─────────────────────────────────────────────────────────────────────────────
# Key Takeaways
# ─────────────────────────────────────────────────────────────────────────────
def extract_key_takeaways(text: str) -> list[str]:
    """
    Extract the most important sentences from the document as takeaways.
    These are sentences that contain important signals.
    """
    sents = re.split(r'(?<=[.!?])\s+', re.sub(r'\s+', ' ', text))
    sents = [s.strip() for s in sents if 15 < len(s.strip()) < 300]

    # Score signals
    importance_words = re.compile(
        r'\b(important|key|critical|note|remember|summary|conclude|result|therefore|thus|hence|'
        r'essential|significant|major|primary|main|core|fundamental|principle|theorem|law|rule|'
        r'formula|equation|definition|prove|proof|shown|demonstrated|established)\b',
        re.IGNORECASE
    )

    scored = []
    for s in sents:
        score = len(importance_words.findall(s))
        # Bonus for numbers (stats are key facts)
        score += len(re.findall(r'\d+', s)) * 0.5
        # Bonus for definition patterns
        if re.search(r'\b(is defined|is called|is known|refers to|means that)\b', s, re.I):
            score += 2
        scored.append((score, s))

    top = sorted(scored, key=lambda x: x[0], reverse=True)[:8]
    takeaways = [s for _, s in top if s]

    # Fallback: just take first sentences from each section
    if not takeaways:
        takeaways = sents[:5]

    return takeaways[:8]


# ─────────────────────────────────────────────────────────────────────────────
# Summary Generator (TF-score based)
# ─────────────────────────────────────────────────────────────────────────────
def local_summary(text: str, n: int = 5) -> str:
    clean = re.sub(r'\s+', ' ', text)
    sents = re.split(r'(?<=[.!?])\s+', clean)
    sents = [s.strip() for s in sents if len(s.strip()) > 20]
    if not sents:
        return "Document too short or unreadable."

    words = re.findall(r'\b\w+\b', clean.lower())
    words = [w for w in words if w not in STOPWORDS and len(w) > 3]
    freq = Counter(words)

    scores = {}
    for i, sent in enumerate(sents):
        sw = re.findall(r'\b\w+\b', sent.lower())
        score = sum(freq[w] for w in sw if w in freq) / max(1, len(sw))
        scores[i] = score

    top = sorted(scores, key=scores.get, reverse=True)[:n]
    top.sort()
    return " ".join(sents[i] for i in top)


# ─────────────────────────────────────────────────────────────────────────────
# Main Analysis Entry Point
# ─────────────────────────────────────────────────────────────────────────────
def analyze_pdf_document(filepath: str, api_keys: dict = None) -> dict:
    text, page_count = extract_pdf_text(filepath)

    if text.startswith("Error reading PDF"):
        return {"success": False, "error": text}
    if not text or len(text.strip()) < 50:
        return {"success": False, "error": "No readable text could be extracted from this PDF."}

    # Always run local analysis (fast, no API needed)
    reading_stats = compute_reading_stats(text, page_count)
    sections = detect_sections(text)
    study_notes = generate_study_notes(sections)
    flashcards = extract_flashcards(text)
    concept_frequency = compute_concept_frequency(text)
    keywords = [item["term"] for item in concept_frequency[:8]]
    topics = [item["term"].title() for item in concept_frequency[:5]]

    local_summary_text = local_summary(text, n=12)

    # Section mini-summaries
    for sec in sections:
        sec["summary"] = local_summary(sec["content"], n=2)

    # Try AI enhancement if API keys are available
    openai_key = api_keys.get("openai_api_key") if api_keys else None
    gemini_key = api_keys.get("gemini_api_key") if api_keys else None
    aimlapi_key = api_keys.get("aimlapi_key") if api_keys else None
    aimlapi_base_url = (api_keys or {}).get("aimlapi_base_url", "https://api.aimlapi.com/v1")

    # Prefer AIML API over raw OpenAI
    effective_openai_key = aimlapi_key or openai_key
    effective_base_url = aimlapi_base_url if aimlapi_key else "https://api.openai.com/v1"

    ai_summary = None
    ai_qa = []
    ai_topics = []
    ai_keywords = []
    ai_study_notes = None
    ai_flashcards = None
    ai_vocabulary = None
    ai_key_entities = None
    ai_key_takeaways = None

    if gemini_key or effective_openai_key:
        prompt = f"""You are an expert academic study assistant. Analyze this document text and respond ONLY with a valid JSON object (no markdown, no code blocks).

Document text (first 6000 chars):
{text[:6000]}

Generate this JSON:
{{
  "summary": "A clear, 4-5 sentence academic summary of the main content.",
  "keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5", "keyword6", "keyword7", "keyword8"],
  "topics": ["Topic Area 1", "Topic Area 2", "Topic Area 3", "Topic Area 4", "Topic Area 5"],
  "qa": [
    {{"question": "...", "answer": "..."}},
    {{"question": "...", "answer": "..."}},
    {{"question": "...", "answer": "..."}},
    {{"question": "...", "answer": "..."}},
    {{"question": "...", "answer": "..."}}
  ],
  "key_takeaways": ["takeaway 1", "takeaway 2", "takeaway 3", "takeaway 4", "takeaway 5"],
  "study_notes": [
    {{"section": "Section/Topic Title", "points": ["bullet 1", "bullet 2", "bullet 3"]}}
  ],
  "flashcards": [
    {{"term": "concept name", "definition": "detailed definition"}}
  ],
  "vocabulary": [
    {{"term": "term", "definition": "definition in context", "context": "example usage sentence"}}
  ],
  "key_entities": {{
    "acronyms": [{{"term": "AI", "expansion": "Artificial Intelligence"}}],
    "statistics": ["statistic/number 1", "statistic/number 2"],
    "formulas": ["formula 1"]
  }}
}}"""

        try:
            raw = ""
            if gemini_key:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"
                res = httpx.post(url, headers={"x-goog-api-key": gemini_key}, json={"contents": [{"parts": [{"text": prompt}]}]}, timeout=30.0)
                if res.status_code == 200:
                    raw = res.json()["candidates"][0]["content"]["parts"][0]["text"]
            elif effective_openai_key:
                url = f"{effective_base_url.rstrip('/')}/chat/completions"
                res = httpx.post(
                    url,
                    headers={"Authorization": f"Bearer {effective_openai_key}", "Content-Type": "application/json"},
                    json={"model": "gpt-4o-mini", "messages": [{"role": "user", "content": prompt}],
                          "response_format": {"type": "json_object"}, "temperature": 0.3},
                    timeout=30.0
                )
                if res.status_code == 200:
                    raw = res.json()["choices"][0]["message"]["content"]

            if raw:
                clean_json = re.sub(r"```(?:json)?\n?(.*?)\n?```", r"\1", raw, flags=re.DOTALL).strip()
                parsed = json.loads(clean_json)
                ai_summary = parsed.get("summary")
                ai_qa = parsed.get("qa", [])
                ai_topics = parsed.get("topics", [])
                ai_keywords = parsed.get("keywords", [])
                ai_key_takeaways = parsed.get("key_takeaways")
                ai_study_notes = parsed.get("study_notes")
                ai_flashcards = parsed.get("flashcards")
                ai_vocabulary = parsed.get("vocabulary")
                ai_key_entities = parsed.get("key_entities")

        except Exception:
            pass  # Fall through to local results

    return {
        "success": True,
        "summary": ai_summary or local_summary_text,
        "keywords": ai_keywords if ai_keywords else keywords,
        "topics": ai_topics if ai_topics else topics,
        "qa": ai_qa,
        "reading_stats": reading_stats,
        "sections": [
            {"title": s["title"], "word_count": s["word_count"], "summary": s["summary"]}
            for s in sections
        ],
        "study_notes": ai_study_notes if ai_study_notes else study_notes,
        "flashcards": ai_flashcards if ai_flashcards else flashcards,
        "key_entities": ai_key_entities,
        "concept_frequency": concept_frequency,
        "vocabulary": ai_vocabulary,
        "key_takeaways": ai_key_takeaways,
    }
