import os
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy.orm import Session
from app.database import get_db
from app import models, schemas, auth
from app.services import ml, student, document
from app.services.storage import save_upload

router = APIRouter(prefix="/ml", tags=["Machine Learning & Student Mode"])

@router.post("/train")
def train_model(
    options: schemas.MLTrainOptions,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    db_file = db.query(models.UploadedFile).filter(
        models.UploadedFile.id == options.file_id,
        models.UploadedFile.owner_id == current_user.id
    ).first()
    if not db_file:
        raise HTTPException(status_code=404, detail="File not found")
        
    path = db_file.filepath
    
    res = ml.train_automl(
        filepath=path,
        file_type=db_file.file_type,
        target_column=options.target_column,
        task_type=options.task_type,
        features=options.features,
        split_ratio=options.split_ratio,
        selected_model=options.model_name,
        owner_id=current_user.id, file_id=db_file.id
    )
    
    if not res.get("success", False):
        raise HTTPException(status_code=400, detail=res.get("error", "Training failed"))
        
    auth.log_activity(db, current_user.id, f"train_model: {res.get('best_model')}")
    return res

@router.post("/predict")
def predict_data(
    options: schemas.PredictOptions,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    if not db.query(models.UploadedFile).filter_by(id=options.file_id, owner_id=current_user.id).first():
        raise HTTPException(404, "Dataset not found")
    res = ml.run_predictions(options.model_id, options.input_data, current_user.id, options.file_id)
    if not res.get("success", False):
        raise HTTPException(status_code=400, detail=res.get("error", "Prediction failed"))
    return res

@router.post("/forecast")
def forecast_data(
    options: schemas.ForecastOptions,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    db_file = db.query(models.UploadedFile).filter(
        models.UploadedFile.id == options.file_id,
        models.UploadedFile.owner_id == current_user.id
    ).first()
    if not db_file:
        raise HTTPException(status_code=404, detail="File not found")
        
    path = db_file.clean_filepath if db_file.clean_filepath else db_file.filepath
    
    res = ml.run_forecasting(
        filepath=path,
        file_type=db_file.file_type,
        date_column=options.date_column,
        value_column=options.value_column,
        periods=options.periods
    )
    
    if not res.get("success", False):
        raise HTTPException(status_code=400, detail=res.get("error", "Forecasting failed"))
        
    auth.log_activity(db, current_user.id, f"forecast_data: {options.value_column}")
    return res

# --- STUDENT MODE ENDPOINTS ---

@router.post("/student/placement")
def predict_placement(
    gpa: float = Form(...),
    projects: int = Form(...),
    internships: int = Form(...),
    backlogs: int = Form(...),
    aptitude: float = Form(...),
    communication: float = Form(...),
    current_user: models.User = Depends(auth.get_current_student),
    db: Session = Depends(get_db)
):
    res = student.predict_student_placement(
        gpa=gpa,
        projects_count=projects,
        internships_count=internships,
        backlogs=backlogs,
        aptitude_score=aptitude,
        communication_score=communication
    )
    auth.log_activity(db, current_user.id, "predict_student_placement")
    return res

@router.post("/student/resume")
def analyze_resume(
    file: UploadFile = File(...),
    target_role: str = Form("Software Engineer"),
    current_user: models.User = Depends(auth.get_current_student),
    db: Session = Depends(get_db)
):
    temp_path, _ = save_upload(file, current_user.id, {".pdf"})
    try:
        # Extract text using document service
        resume_text, _ = document.extract_pdf_text(temp_path)
        if resume_text.startswith("Error"):
            raise HTTPException(status_code=500, detail=resume_text)
            
        # Fetch API keys to pass to student service
        from app.routers.auth import get_user_api_keys
        api_keys = get_user_api_keys(db, current_user.id)
        
        # Analyze resume using student service
        analysis_res = student.analyze_resume_text(resume_text, target_role, api_keys)
        
        # Clean up temp file
        if os.path.exists(temp_path):
            os.remove(temp_path)
            
        auth.log_activity(db, current_user.id, f"analyze_resume: {target_role}")
        return analysis_res
    except Exception as e:
        if os.path.exists(temp_path):
            os.remove(temp_path)
        raise HTTPException(status_code=500, detail="Resume analysis failed")

@router.post("/explain-model")
def explain_model(
    options: schemas.ModelExplainOptions,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db)
):
    from app.routers.auth import get_user_api_keys
    api_keys = get_user_api_keys(db, current_user.id)
    
    insights = ml.get_model_insights(options.model_id, current_user.id)
    if "error" in insights:
        raise HTTPException(status_code=404, detail=insights["error"])
        
    explanation = ml.explain_trained_model(insights, api_keys)
    return {"explanation": explanation}
