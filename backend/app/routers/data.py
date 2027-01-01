import os
import json
import pandas as pd
import numpy as np
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.database import get_db
from app import models, schemas, auth
from app.config import settings
from app.services import cleaning, analysis, visualization, insights, chat, report

router = APIRouter(prefix="/data", tags=["Data Processing & Insights"])

def get_user_api_keys(db: Session, user_id: int) -> dict:
    settings_list = db.query(models.SystemSetting).filter(models.SystemSetting.user_id == user_id).all()
    keys = {s.key: s.value for s in settings_list}
    if not keys.get("gemini_api_key") and settings.GEMINI_API_KEY:
        keys["gemini_api_key"] = settings.GEMINI_API_KEY
    if not keys.get("openai_api_key") and settings.OPENAI_API_KEY:
        keys["openai_api_key"] = settings.OPENAI_API_KEY
    # AIML API — OpenAI-compatible; treat as openai_api_key with a custom base URL
    if not keys.get("aimlapi_key") and settings.AIMLAPI_KEY:
        keys["aimlapi_key"] = settings.AIMLAPI_KEY
    if not keys.get("aimlapi_base_url"):
        keys["aimlapi_base_url"] = settings.AIMLAPI_BASE_URL
    return keys

@router.post("/upload", response_model=schemas.UploadedFileOut)
def upload_file(
    file: UploadFile = File(...),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    # Validate file extensions
    ext = os.path.splitext(file.filename)[1].lower()
    allowed_exts = {".csv", ".xlsx", ".json", ".pdf", ".png", ".jpg", ".jpeg", ".webp"}
    if ext not in allowed_exts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format. Supported formats: CSV, Excel, JSON, PDF, Images."
        )

    # Save file
    filepath = os.path.join(settings.UPLOAD_DIR, f"{current_user.id}_{int(pd.Timestamp.now().timestamp())}_{file.filename}")
    with open(filepath, "wb") as buffer:
        buffer.write(file.file.read())
        
    # Get mapping of file type
    file_type = "csv" if ext == ".csv" else "xlsx" if ext == ".xlsx" else "json" if ext == ".json" else "pdf" if ext == ".pdf" else "image"
    
    # Compute initial metadata for tabular datasets
    metadata_json = None
    if file_type in ["csv", "xlsx", "json"]:
        try:
            df = cleaning.load_file(filepath, file_type)
            meta = {
                "shape": df.shape,
                "columns": df.columns.tolist(),
                "dtypes": {col: str(df[col].dtype) for col in df.columns},
                "missing_values": df.isnull().sum().to_dict(),
                "row_count": len(df),
                "col_count": len(df.columns)
            }
            metadata_json = json.dumps(meta)
        except Exception as e:
            # Fallback if parsing fails on initial upload
            metadata_json = json.dumps({"error": f"Failed parsing metadata: {str(e)}"})

    db_file = models.UploadedFile(
        filename=file.filename,
        filepath=filepath,
        file_type=file_type,
        metadata_json=metadata_json,
        owner_id=current_user.id
    )
    db.add(db_file)
    db.commit()
    db.refresh(db_file)
    
    auth.log_activity(db, current_user.id, f"upload_file: {file.filename}")
    return db_file

@router.get("/files", response_model=list[schemas.UploadedFileOut])
def list_files(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    files = db.query(models.UploadedFile).filter(models.UploadedFile.owner_id == current_user.id).all()
    return files

@router.get("/files/{file_id}", response_model=schemas.UploadedFileOut)
def get_file(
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
    return db_file

@router.delete("/files/{file_id}")
def delete_file(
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
        
    # Clean up local storage files
    if os.path.exists(db_file.filepath):
        try:
            os.remove(db_file.filepath)
        except Exception:
            pass
    if db_file.clean_filepath and os.path.exists(db_file.clean_filepath):
        try:
            os.remove(db_file.clean_filepath)
        except Exception:
            pass
            
    db.delete(db_file)
    db.commit()
    return {"detail": "File deleted successfully"}

@router.get("/files/{file_id}/preview")
def get_file_preview(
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
        
    path = db_file.clean_filepath if db_file.clean_filepath else db_file.filepath
    
    if db_file.file_type not in ["csv", "xlsx", "json"]:
        raise HTTPException(status_code=400, detail="Preview only available for tabular datasets.")
        
    try:
        df = cleaning.load_file(path, db_file.file_type)
        preview_rows = df.head(30).replace({pd.NA: None, np.nan: None}).to_dict(orient="records")
        return {
            "columns": df.columns.tolist(),
            "data": preview_rows,
            "total_rows": len(df)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read file preview: {str(e)}")

@router.post("/clean")
def clean_data(
    options: schemas.CleanDataOptions,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    db_file = db.query(models.UploadedFile).filter(
        models.UploadedFile.id == options.file_id,
        models.UploadedFile.owner_id == current_user.id
    ).first()
    if not db_file:
        raise HTTPException(status_code=404, detail="File not found")
        
    try:
        report_data = cleaning.clean_dataset(
            filepath=db_file.filepath,
            file_type=db_file.file_type,
            impute_method=options.impute_method,
            remove_duplicates=options.remove_duplicates,
            remove_outliers=options.remove_outliers,
            outlier_method=options.outlier_method,
            detect_types=options.detect_types
        )
        
        # Save clean filepath in database
        db_file.clean_filepath = report_data["clean_filepath"]
        
        # Update metadata for cleaned file
        df = cleaning.load_file(report_data["clean_filepath"], db_file.file_type)
        meta = {
            "shape": df.shape,
            "columns": df.columns.tolist(),
            "dtypes": {col: str(df[col].dtype) for col in df.columns},
            "missing_values": df.isnull().sum().to_dict(),
            "row_count": len(df),
            "col_count": len(df.columns)
        }
        db_file.metadata_json = json.dumps(meta)
        db.commit()
        
        auth.log_activity(db, current_user.id, f"clean_file: {db_file.filename}")
        return report_data
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Data cleaning failed: {str(e)}")

@router.get("/files/{file_id}/analyze")
def run_analysis(
    file_id: int,
    target_column: str | None = None,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    db_file = db.query(models.UploadedFile).filter(
        models.UploadedFile.id == file_id,
        models.UploadedFile.owner_id == current_user.id
    ).first()
    if not db_file:
        raise HTTPException(status_code=404, detail="File not found")
        
    path = db_file.clean_filepath if db_file.clean_filepath else db_file.filepath
    try:
        analysis_data = analysis.analyze_dataset(path, db_file.file_type, target_column)
        return analysis_data
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

@router.get("/files/{file_id}/charts")
def get_charts(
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
        
    path = db_file.clean_filepath if db_file.clean_filepath else db_file.filepath
    try:
        charts = visualization.recommend_charts(path, db_file.file_type)
        return charts
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Chart recommendation failed: {str(e)}")

@router.get("/files/{file_id}/insights")
def get_insights(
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
        
    path = db_file.clean_filepath if db_file.clean_filepath else db_file.filepath
    api_keys = get_user_api_keys(db, current_user.id)
    
    try:
        ins = insights.generate_insights(path, db_file.file_type, api_keys)
        return {"insights": ins}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Insights generation failed: {str(e)}")

@router.post("/chat")
def chat_with_data(
    query_in: schemas.ChatQuery,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    db_file = db.query(models.UploadedFile).filter(
        models.UploadedFile.id == query_in.file_id,
        models.UploadedFile.owner_id == current_user.id
    ).first()
    if not db_file:
        raise HTTPException(status_code=404, detail="File not found")
        
    path = db_file.clean_filepath if db_file.clean_filepath else db_file.filepath
    api_keys = get_user_api_keys(db, current_user.id)
    
    # Serialize history for the service layer
    history = [{"role": m.role, "parts": m.parts} for m in query_in.history]
    
    res = chat.execute_chat_query(path, db_file.file_type, query_in.query, api_keys, history=history)
    return res

@router.post("/files/{file_id}/report")
def export_report(
    file_id: int,
    report_in: schemas.ReportCreate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    db_file = db.query(models.UploadedFile).filter(
        models.UploadedFile.id == file_id,
        models.UploadedFile.owner_id == current_user.id
    ).first()
    if not db_file:
        raise HTTPException(status_code=404, detail="File not found")
        
    path = db_file.clean_filepath if db_file.clean_filepath else db_file.filepath
    
    try:
        # Run stats & insights locally
        stats = analysis.analyze_dataset(path, db_file.file_type)
        ins = insights.generate_insights(path, db_file.file_type, get_user_api_keys(db, current_user.id))
        
        file_details = {
            "id": db_file.id,
            "filename": db_file.filename,
            "file_type": db_file.file_type,
            "row_count": stats["row_count"]
        }
        
        pdf_path = report.generate_pdf_report(report_in.title, file_details, ins, stats["summary_stats"])
        
        # Save report details in DB
        db_report = models.Report(
            title=report_in.title,
            file_path=pdf_path,
            insights_summary=", ".join(ins[:3]),
            owner_id=current_user.id
        )
        db.add(db_report)
        db.commit()
        db.refresh(db_report)
        
        auth.log_activity(db, current_user.id, f"generate_report: {report_in.title}")
        return FileResponse(
            pdf_path, 
            filename=os.path.basename(pdf_path),
            media_type="application/pdf"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Report export failed: {str(e)}")

@router.get("/reports", response_model=list[schemas.ReportOut])
def get_reports(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    reports = db.query(models.Report).filter(models.Report.owner_id == current_user.id).all()
    return reports

@router.post("/files/{file_id}/revert", response_model=schemas.UploadedFileOut)
def revert_file(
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
        
    if not db_file.clean_filepath:
        return db_file
        
    # Delete clean file from disk if it exists
    if os.path.exists(db_file.clean_filepath):
        try:
            os.remove(db_file.clean_filepath)
        except Exception:
            pass
            
    # Reset clean filepath reference
    db_file.clean_filepath = None
    
    # Recompute raw metadata metrics
    metadata_json = None
    if db_file.file_type in ["csv", "xlsx", "json"]:
        try:
            df = cleaning.load_file(db_file.filepath, db_file.file_type)
            meta = {
                "shape": df.shape,
                "columns": df.columns.tolist(),
                "dtypes": {col: str(df[col].dtype) for col in df.columns},
                "missing_values": df.isnull().sum().to_dict(),
                "row_count": len(df),
                "col_count": len(df.columns)
            }
            metadata_json = json.dumps(meta)
        except Exception as e:
            metadata_json = json.dumps({"error": f"Failed parsing metadata: {str(e)}"})
            
    db_file.metadata_json = metadata_json
    db.commit()
    db.refresh(db_file)
    
    auth.log_activity(db, current_user.id, f"revert_file: {db_file.filename}")
    return db_file
