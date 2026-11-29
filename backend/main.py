import io
import logging
import os
import sqlite3
import tempfile
import wave
from pathlib import Path
from typing import Any

os.environ.setdefault("CACTUS_TELEMETRY", "0")

logger = logging.getLogger("formease")
PROJECT_ROOT = Path(__file__).resolve().parent.parent

import av
import numpy as np
from cactus import Whistle
from fastapi import FastAPI, File, Form, HTTPException, Request, Response as FastapiResponse, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response as PdfResponse
from pydantic import BaseModel

from backend import auth, db, emotion, features, forms, llm, rag, recovery

MODEL_FILES = {
    "telugu": PROJECT_ROOT / "datasets/models/shruti_telugu/shruti-telugu.cact",
    "hindi": PROJECT_ROOT / "datasets/models/shruti_hindi/shruti.cact",
}
LANGUAGES = {
    "telugu": ("telugu", None),
    "te": ("telugu", None),
    "hindi": ("hindi", None),
    "hi": ("hindi", None),
    "english": ("hindi", "en"),
    "en": ("hindi", "en"),
}
CACHE: dict[str, Whistle] = {}


class AssistantRequest(BaseModel):
    message: str
    language: str = "English"
    model: str | None = None
    history: list[dict[str, Any]] = []


class FormPdfRequest(BaseModel):
    form_key: str
    values: dict[str, str]
    language: str = "English"


class FormConverseRequest(BaseModel):
    message: str
    form_key: str | None = None
    values: dict[str, str] = {}
    language: str = "English"
    history: list[dict[str, Any]] = []
    model: str | None = None


class DocumentPdfRequest(BaseModel):
    title: str = "FormEase AI"
    lines: list[str] = []
    language: str = "English"
    filename: str = "formease_document.pdf"


class RegisterRequest(BaseModel):
    full_name: str
    email: str
    password: str
    phone: str | None = None
    preferred_language: str = "English"


class LoginRequest(BaseModel):
    email: str
    password: str


class ProfileUpdateRequest(BaseModel):
    full_name: str | None = None
    email: str | None = None
    phone: str | None = None
    preferred_language: str | None = None


class TextRequest(BaseModel):
    message: str
    language: str = "English"


class FactRequest(BaseModel):
    key: str
    value: str
    language: str = "English"
    consent: bool = True


class DocketDocument(BaseModel):
    label: str = "Proof"
    text: str


class DocketRequest(BaseModel):
    form_key: str
    values: dict[str, str]
    documents: list[DocketDocument] = []
    language: str = "English"


class DocketPdfRequest(DocketRequest):
    mode: str = "docket"
    counter_script: str = ""
    checklist: list[str] = []


class JargonRequest(BaseModel):
    text: str
    language: str = "English"


class GrievanceRequest(BaseModel):
    issue: str
    application: str = ""
    language: str = "English"
    channel: str = ""


class StoredGrievanceRequest(GrievanceRequest):
    pass


class StatusRequest(BaseModel):
    application: str
    reference: str = ""
    stage: str = "Submitted"
    submitted_at: str
    expected_days: int = 30
    notes: str = ""
    language: str = "English"


class StatusUpdateRequest(BaseModel):
    stage: str | None = None
    notes: str | None = None
    expected_days: int | None = None


class DeadlineRequest(BaseModel):
    title: str
    due_date: str
    source_url: str = ""
    notes: str = ""
    language: str = "English"


class CounterScriptRequest(BaseModel):
    need: str
    application: str = ""
    language: str = "English"


SESSION_COOKIE = "formease_session"

app = FastAPI(title="FormEase AI API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost",
        "capacitor://localhost",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=True,
)

db.init_db()


def set_session_cookie(response: FastapiResponse, token: str) -> None:
    secure = os.getenv("FORMEASE_SECURE_COOKIES", "0") == "1"
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=auth.SESSION_DAYS * 24 * 60 * 60,
        httponly=True,
        samesite="none" if secure else "lax",
        secure=secure,
        path="/",
    )


def current_user(request: Request):
    user = auth.find_user_by_session(request.cookies.get(SESSION_COOKIE))
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user


def get_model(key: str) -> Whistle:
    if key not in CACHE:
        CACHE[key] = Whistle(str(MODEL_FILES[key]))
    return CACHE[key]


def decode_to_wav16k(data: bytes, destination: Path) -> None:
    container = av.open(io.BytesIO(data))
    resampler = av.audio.resampler.AudioResampler(format="s16", layout="mono", rate=16000)
    parts = []
    for frame in container.decode(audio=0):
        for out in resampler.resample(frame):
            parts.append(out.to_ndarray().reshape(-1).astype("<i2").tobytes())
    for out in resampler.resample(None):
        parts.append(out.to_ndarray().reshape(-1).astype("<i2").tobytes())
    container.close()
    audio = b"".join(parts)
    if not audio:
        raise ValueError("The audio file contained no decodable speech frames")
    with wave.open(str(destination), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(16000)
        wav.writeframes(audio)


@app.get("/api/health")
def health() -> dict:
    return {
        "status": "ok",
        "loaded_models": sorted(CACHE),
        "rag_records": len(rag.load_corpus()),
        "llm_model": llm.active_model(),
        "llm_models": llm.model_status(),
        "emotion_engine": "lexicon+adaptive-tone",
    }


@app.post("/api/speech/transcribe")
async def transcribe(
    file: UploadFile = File(...),
    language: str = Form("telugu"),
) -> dict:
    key = LANGUAGES.get(language.lower())
    if not key:
        raise HTTPException(status_code=400, detail=f"Unsupported language: {language}")

    model_key, forced_language = key
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty audio file")

    try:
        model = get_model(model_key)
        with tempfile.TemporaryDirectory() as tmp_dir:
            wav_path = Path(tmp_dir) / "clip.wav"
            decode_to_wav16k(data, wav_path)
            if forced_language:
                result = model.transcribe(str(wav_path), language=forced_language)
            else:
                result = model.transcribe(str(wav_path))
    except Exception as exc:
        logger.exception("Speech transcription failed for language %s", language)
        raise HTTPException(status_code=400, detail=f"Transcription failed: {exc}") from exc

    text = result.get("text", "") if isinstance(result, dict) else str(result)
    return {
        "text": text,
        "language": language.lower(),
        "engine": "shruti",
        "model": model_key,
    }


@app.post("/api/assistant")
def assistant(payload: AssistantRequest) -> dict:
    message = payload.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Message is required")

    requested_language = payload.language if payload.language in {"English", "Telugu", "Hindi"} else "English"
    records = rag.retrieve(message, top_k=3)
    if not records:
        raise HTTPException(status_code=404, detail="No official-source match found")

    context = rag.build_context(records)
    sources = rag.format_sources(records)
    feeling = emotion.detect_emotion(message, requested_language)
    try:
        reply = llm.generate_reply(
            message,
            requested_language,
            context,
            sources,
            model=payload.model,
            tone_hint=feeling["tone"],
            history=payload.history,
        )
    except Exception:
        reply = llm.fallback_reply(records, requested_language)
    reply["language"] = requested_language
    reply["emotion"] = feeling["emotion"]
    reply["source_count"] = len(records)
    reply["sources"] = [
        {
            "title": record.get("source_title", "Official source"),
            "url": record.get("source_url", ""),
            "last_checked": record.get("last_checked", ""),
            "excerpt": record.get("text", "")[:600],
        }
        for record in records
    ]
    reply["refusal_receipt"] = None
    return reply


@app.get("/api/forms/templates")
def form_templates() -> dict:
    return {"templates": forms.list_templates()}


@app.post("/api/forms/analyze")
async def analyze_form(
    file: UploadFile | None = File(None),
    form_key: str | None = Form(None),
    text: str | None = Form(None),
    language: str = Form("English"),
) -> dict:
    extracted = (text or "").strip()
    ocr_engine = "manual"

    if file is not None:
        content_type = (file.content_type or "").lower()
        if not content_type.startswith("image/"):
            raise HTTPException(status_code=400, detail="Upload a PNG, JPG, JPEG or WEBP form photo")
        data = await file.read()
        if not data:
            raise HTTPException(status_code=400, detail="Empty form photo")
        try:
            ocr_text = forms.ocr_image(data)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"OCR failed: {exc}") from exc
        extracted = "\n".join(part for part in [extracted, ocr_text] if part)
        ocr_engine = "rapidocr"

    key = form_key
    form_engine = "selected"
    if not key:
        if not extracted:
            raise HTTPException(status_code=422, detail="Select a form or upload a readable form photo")
        key, form_engine = forms.infer_form_key(extracted)

    template = forms.get_template(key)
    if not template and extracted:
        template = forms.build_generic_template(extracted, language)
        forms.save_generated_template(template, extracted)
        key = template["key"]
        form_engine = "generic-ocr"
    if not template:
        raise HTTPException(status_code=422, detail="Could not read this form. Upload a clearer photo or type the field labels.")

    values = forms.extract_values(extracted, template) if extracted else {}
    return {
        "template": forms.public_template(template),
        "values": values,
        "missing": forms.missing_questions(template, values, language),
        "ocr_text": extracted,
        "ocr_engine": ocr_engine,
        "form_engine": form_engine,
        "source_url": template["source_url"],
    }


@app.post("/api/forms/converse")
def form_converse(payload: FormConverseRequest) -> dict:
    message = payload.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Message is required")
    return forms.converse(
        message,
        payload.form_key,
        payload.values,
        payload.language,
        payload.history,
        payload.model,
    )


@app.post("/api/forms/pdf")
def form_pdf(payload: FormPdfRequest) -> PdfResponse:
    template = forms.get_template(payload.form_key)
    if not template:
        raise HTTPException(status_code=404, detail="Unknown form type")
    pdf_bytes = forms.make_pdf(template, payload.values, payload.language)
    return PdfResponse(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{Path(payload.form_key).name}_filled.pdf"'},
    )


@app.post("/api/documents/pdf")
def document_pdf(payload: DocumentPdfRequest) -> PdfResponse:
    filename = Path(payload.filename).name or "formease_document.pdf"
    if not filename.lower().endswith(".pdf"):
        filename += ".pdf"
    pdf_bytes = forms.make_document_pdf(payload.title, payload.lines, payload.language)
    return PdfResponse(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.post("/api/auth/register")
def register(payload: RegisterRequest, response: FastapiResponse) -> dict:
    try:
        values = auth.validate_registration(payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    try:
        user = auth.create_user(values)
    except sqlite3.IntegrityError as exc:
        raise HTTPException(status_code=409, detail="An account with this email already exists") from exc

    token = auth.create_session(user["id"])
    set_session_cookie(response, token)
    return auth.profile_dict(user)


@app.post("/api/auth/login")
def login(payload: LoginRequest, response: FastapiResponse) -> dict:
    try:
        values = auth.validate_login(payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    user = auth.find_user_by_email(values["email"])
    if not user or not auth.verify_password(values["password"], user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = auth.create_session(user["id"])
    set_session_cookie(response, token)
    return auth.profile_dict(user)


@app.post("/api/auth/logout")
def logout(request: Request, response: FastapiResponse) -> dict:
    auth.delete_session(request.cookies.get(SESSION_COOKIE))
    response.delete_cookie(SESSION_COOKIE, path="/")
    return {"ok": True}


@app.get("/api/auth/me")
def me(request: Request) -> dict:
    return auth.profile_dict(current_user(request))


@app.patch("/api/auth/profile")
def update_profile(payload: ProfileUpdateRequest, request: Request) -> dict:
    user = current_user(request)
    try:
        updates = auth.validate_profile(payload.model_dump(exclude_unset=True), user)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    try:
        updated = auth.update_user(user["id"], updates)
    except sqlite3.IntegrityError as exc:
        raise HTTPException(status_code=409, detail="An account with this email already exists") from exc

    return auth.profile_dict(updated)


@app.post("/api/features/journey")
def journey(payload: TextRequest) -> dict:
    message = payload.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Describe the application or life event first")
    return features.journey_plan(message, payload.language)


@app.post("/api/features/source-truth")
def source_truth(payload: TextRequest) -> dict:
    message = payload.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Enter a question or official term")
    return features.source_truth(message, payload.language)


@app.post("/api/features/docket/check")
def docket_check(payload: DocketRequest) -> dict:
    try:
        return features.docket_check(
            payload.form_key,
            payload.values,
            [item.model_dump() for item in payload.documents],
            payload.language,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/features/docket/pdf")
def docket_pdf(payload: DocketPdfRequest) -> PdfResponse:
    try:
        result = features.docket_check(
            payload.form_key,
            payload.values,
            [item.model_dump() for item in payload.documents],
            payload.language,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    if payload.mode == "counter":
        script = features.counter_script(payload.counter_script, result["title"], payload.language)
        result["counter_script"] = script["script"]
        result["checklist"] = script["checklist"]

    filename = f"{payload.form_key}_{payload.mode}.pdf".replace('"', "")
    return PdfResponse(
        content=forms.make_docket_pdf(result, payload.language, payload.mode),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.post("/api/features/jargon/decode")
def decode_jargon(payload: JargonRequest) -> dict:
    if not payload.text.strip():
        raise HTTPException(status_code=400, detail="Enter text to decode")
    return features.decode_jargon(payload.text, payload.language)


@app.post("/api/features/grievance/draft")
def grievance_draft(payload: GrievanceRequest) -> dict:
    if not payload.issue.strip():
        raise HTTPException(status_code=400, detail="Describe the issue first")
    return features.grievance_draft(payload.issue, payload.application, payload.language)


@app.post("/api/features/counter-script")
def counter_script(payload: CounterScriptRequest) -> dict:
    if not payload.need.strip():
        raise HTTPException(status_code=400, detail="Describe what you need at the counter")
    return features.counter_script(payload.need, payload.application, payload.language)


@app.get("/api/features/export")
def export_user_data(request: Request) -> dict:
    user = current_user(request)
    return features.export_user_data(user["id"])


@app.get("/api/features/facts")
def get_facts(request: Request) -> dict:
    user = current_user(request)
    return {"facts": features.get_facts(user["id"])}


@app.post("/api/features/facts")
def save_fact(payload: FactRequest, request: Request) -> dict:
    user = current_user(request)
    try:
        return features.save_fact(user["id"], payload.key, payload.value, payload.language, payload.consent)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.delete("/api/features/facts/{key}")
def delete_fact(key: str, request: Request) -> dict:
    user = current_user(request)
    features.delete_fact(user["id"], key)
    return {"ok": True}


@app.post("/api/features/cases")
def save_case(payload: TextRequest, request: Request) -> dict:
    user = current_user(request)
    message = payload.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Describe the application or life event first")
    plan = features.journey_plan(message, payload.language)
    return features.save_case(user["id"], message, plan)


@app.get("/api/features/cases")
def get_cases(request: Request) -> dict:
    user = current_user(request)
    return {"cases": features.get_cases(user["id"])}


@app.get("/api/features/statuses")
def get_statuses(request: Request) -> dict:
    user = current_user(request)
    return {"statuses": features.get_statuses(user["id"])}


@app.post("/api/features/statuses")
def save_status(payload: StatusRequest, request: Request) -> dict:
    user = current_user(request)
    try:
        return features.save_status(user["id"], payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.patch("/api/features/statuses/{status_id}")
def update_status(status_id: str, payload: StatusUpdateRequest, request: Request) -> dict:
    user = current_user(request)
    try:
        return features.update_status(user["id"], status_id, payload.model_dump(exclude_unset=True))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/features/deadlines")
def get_deadlines(request: Request) -> dict:
    user = current_user(request)
    return {"deadlines": features.get_deadlines(user["id"])}


@app.post("/api/features/deadlines")
def save_deadline(payload: DeadlineRequest, request: Request) -> dict:
    user = current_user(request)
    try:
        return features.save_deadline(user["id"], payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.delete("/api/features/deadlines/{deadline_id}")
def delete_deadline(deadline_id: str, request: Request) -> dict:
    user = current_user(request)
    features.delete_deadline(user["id"], deadline_id)
    return {"ok": True}


@app.post("/api/features/grievances")
def save_grievance(payload: StoredGrievanceRequest, request: Request) -> dict:
    user = current_user(request)
    draft = features.grievance_draft(payload.issue, payload.application, payload.language)
    return features.save_grievance(user["id"], payload.model_dump(), draft)


@app.get("/api/features/grievances")
def get_grievances(request: Request) -> dict:
    user = current_user(request)
    return {"grievances": features.get_grievances(user["id"])}


@app.post("/api/recovery/ocr/review")
def recovery_ocr_review(payload: dict[str, Any]) -> dict:
    try:
        return recovery.ocr_review(payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/recovery/aliases/generate")
def recovery_generate_aliases(payload: dict[str, Any]) -> dict:
    try:
        variants = recovery.generate_alias_variants(
            str(payload.get("fact_key") or ""),
            str(payload.get("value") or ""),
            str(payload.get("language") or "English"),
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return {"fact_key": payload.get("fact_key"), "variants": variants}


@app.post("/api/recovery/errors/decode")
def recovery_decode_error(payload: dict[str, Any]) -> dict:
    return recovery.decode_error(payload)


@app.post("/api/recovery/handoff")
def recovery_handoff(payload: dict[str, Any]) -> dict:
    return recovery.handoff_packet(payload)


@app.post("/api/recovery/field-cards")
def recovery_field_cards(payload: dict[str, Any]) -> dict:
    try:
        return recovery.field_cards(payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/recovery/citations/lint")
def recovery_citation_lint(payload: dict[str, Any]) -> dict:
    return recovery.lint_citations(payload)


@app.post("/api/recovery/preflight")
def recovery_preflight(payload: dict[str, Any]) -> dict:
    try:
        return recovery.preflight_card(payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/api/recovery/privacy")
def recovery_privacy(request: Request) -> dict:
    session_user = auth.find_user_by_session(request.cookies.get(SESSION_COOKIE))
    return recovery.privacy_snapshot(session_user["id"] if session_user else None)


@app.post("/api/recovery/language-overlay")
def recovery_language_overlay(payload: dict[str, Any]) -> dict:
    try:
        return recovery.language_overlay(payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/recovery/accessibility/export")
def recovery_accessibility_export(payload: dict[str, Any]) -> dict:
    return recovery.accessibility_export(payload)


@app.post("/api/recovery/ask-document")
def recovery_ask_document(payload: dict[str, Any]) -> dict:
    try:
        return recovery.ask_document(payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/recovery/ocr/router")
def recovery_ocr_router(payload: dict[str, Any]) -> dict:
    try:
        return recovery.ocr_router(payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/recovery/ocr/router/image")
async def recovery_ocr_router_image(
    file: UploadFile = File(...),
    language: str = Form("English"),
) -> dict:
    content_type = (file.content_type or "").lower()
    if not content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Upload a PNG, JPG, JPEG or WEBP image")
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty image")
    try:
        boxes = forms.ocr_boxes(data)
        text = "\n".join(item["text"] for item in boxes)
        return recovery.ocr_router({"text": text, "boxes": boxes, "language": language}, boxes)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"OCR routing failed: {exc}") from exc


@app.get("/api/recovery/model-health")
def recovery_model_health() -> dict:
    return recovery.model_health()


@app.get("/api/recovery/drafts")
def recovery_get_drafts(request: Request) -> dict:
    user = current_user(request)
    return {"drafts": recovery.get_drafts(user["id"])}


@app.post("/api/recovery/drafts")
def recovery_save_draft(payload: dict[str, Any], request: Request) -> dict:
    user = current_user(request)
    try:
        return recovery.save_draft(user["id"], payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/api/recovery/drafts/{draft_id}/export")
def recovery_export_draft(draft_id: str, request: Request) -> dict:
    user = current_user(request)
    try:
        return recovery.export_draft(user["id"], draft_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/recovery/ocr/save")
def recovery_save_ocr_reviews(payload: dict[str, Any], request: Request) -> dict:
    user = current_user(request)
    try:
        return {"saved": recovery.save_ocr_reviews(user["id"], payload)}
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/api/recovery/ocr/reviews")
def recovery_get_ocr_reviews(request: Request) -> dict:
    user = current_user(request)
    return {"reviews": recovery.get_ocr_reviews(user["id"])}


@app.get("/api/recovery/aliases")
def recovery_get_aliases(request: Request) -> dict:
    user = current_user(request)
    return {"aliases": recovery.get_aliases(user["id"])}


@app.post("/api/recovery/aliases")
def recovery_save_aliases(payload: dict[str, Any], request: Request) -> dict:
    user = current_user(request)
    try:
        return {"saved": recovery.save_aliases(user["id"], payload)}
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.delete("/api/recovery/aliases/{alias_id}")
def recovery_delete_alias(alias_id: str, request: Request) -> dict:
    user = current_user(request)
    recovery.delete_alias(user["id"], alias_id)
    return {"ok": True}


@app.get("/api/recovery/handoff")
def recovery_get_handoff(request: Request) -> dict:
    user = current_user(request)
    return {"packets": recovery.get_handoff_packets(user["id"])}


@app.post("/api/recovery/handoff/save")
def recovery_save_handoff(payload: dict[str, Any], request: Request) -> dict:
    user = current_user(request)
    return recovery.handoff_packet(payload, user["id"], True)


@app.get("/api/recovery/receipts")
def recovery_get_receipts(request: Request) -> dict:
    user = current_user(request)
    return {"receipts": recovery.get_receipts(user["id"])}


@app.post("/api/recovery/receipts")
def recovery_save_receipt(payload: dict[str, Any], request: Request) -> dict:
    user = current_user(request)
    try:
        return recovery.save_receipt(user["id"], payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/recovery/receipts/{receipt_id}/confirm")
def recovery_confirm_receipt(receipt_id: str, payload: dict[str, Any], request: Request) -> dict:
    user = current_user(request)
    try:
        return recovery.confirm_receipt(user["id"], receipt_id, payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.delete("/api/recovery/receipts/{receipt_id}")
def recovery_delete_receipt(receipt_id: str, request: Request) -> dict:
    user = current_user(request)
    recovery.delete_receipt(user["id"], receipt_id)
    return {"ok": True}


@app.get("/api/recovery/consents")
def recovery_get_consents(request: Request) -> dict:
    user = current_user(request)
    return {"consents": recovery.get_consents(user["id"])}


@app.post("/api/recovery/consents")
def recovery_save_consent(payload: dict[str, Any], request: Request) -> dict:
    user = current_user(request)
    try:
        return recovery.save_consent(user["id"], payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.delete("/api/recovery/consents/{consent_id}")
def recovery_delete_consent(consent_id: str, request: Request) -> dict:
    user = current_user(request)
    recovery.delete_consent(user["id"], consent_id)
    return {"ok": True}


@app.get("/api/recovery/documents")
def recovery_get_documents(request: Request) -> dict:
    user = current_user(request)
    return {"documents": recovery.get_documents(user["id"])}


@app.post("/api/recovery/documents")
def recovery_save_document(payload: dict[str, Any], request: Request) -> dict:
    user = current_user(request)
    try:
        return recovery.save_document(user["id"], payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.delete("/api/recovery/documents/{document_id}")
def recovery_delete_document(document_id: str, request: Request) -> dict:
    user = current_user(request)
    recovery.delete_document(user["id"], document_id)
    return {"ok": True}


@app.get("/api/recovery/export")
def recovery_export(request: Request) -> dict:
    user = current_user(request)
    return recovery.export_recovery_data(user["id"])


@app.delete("/api/recovery/data")
def recovery_delete_data(request: Request) -> dict:
    user = current_user(request)
    return recovery.delete_recovery_data(user["id"])


DIST_ROOT = PROJECT_ROOT / "dist"


if DIST_ROOT.is_dir():

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str) -> FileResponse:
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        root = DIST_ROOT.resolve()
        target = (root / full_path).resolve()
        if root in target.parents and target.is_file():
            return FileResponse(target)
        return FileResponse(root / "index.html")
