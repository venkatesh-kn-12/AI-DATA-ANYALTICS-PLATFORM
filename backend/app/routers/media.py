from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app import models, schemas, auth
from app.config import settings
from app.services import document, image

router = APIRouter(prefix="/media", tags=["Media Analytics (PDFs & Images)"])

def get_user_api_keys(db: Session, user_id: int) -> dict:
    settings_list = db.query(models.SystemSetting).filter(models.SystemSetting.user_id == user_id).all()
    keys = {s.key: s.value for s in settings_list}
    if not keys.get("gemini_api_key") and settings.GEMINI_API_KEY:
        keys["gemini_api_key"] = settings.GEMINI_API_KEY
    if not keys.get("openai_api_key") and settings.OPENAI_API_KEY:
        keys["openai_api_key"] = settings.OPENAI_API_KEY
    return keys

@router.get("/document/{file_id}/summarize")
def summarize_document(
    file_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    db_file = db.query(models.UploadedFile).filter(
        models.UploadedFile.id == file_id,
        models.UploadedFile.owner_id == current_user.id
    ).first()
    if not db_file:
        raise HTTPException(status_code=404, detail="File not found")
        
    if db_file.file_type != "pdf":
        raise HTTPException(status_code=400, detail="Summarization only supported for PDF files.")
        
    api_keys = get_user_api_keys(db, current_user.id)
    
    try:
        res = document.analyze_pdf_document(db_file.filepath, api_keys)
        auth.log_activity(db, current_user.id, f"summarize_document: {db_file.filename}")
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Document analysis failed: {str(e)}")

@router.get("/image/{file_id}/ocr")
def ocr_image(
    file_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    db_file = db.query(models.UploadedFile).filter(
        models.UploadedFile.id == file_id,
        models.UploadedFile.owner_id == current_user.id
    ).first()
    if not db_file:
        raise HTTPException(status_code=404, detail="File not found")
        
    if db_file.file_type != "image":
        raise HTTPException(status_code=400, detail="OCR / Image analysis only supported for Image files.")
        
    api_keys = get_user_api_keys(db, current_user.id)
    
    try:
        res = image.analyze_image_metadata(db_file.filepath, api_keys)
        auth.log_activity(db, current_user.id, f"ocr_image: {db_file.filename}")
        return res
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Image analysis failed: {str(e)}")
