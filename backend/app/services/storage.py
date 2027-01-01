from pathlib import Path
from uuid import uuid4
from fastapi import HTTPException, UploadFile
from app.config import settings

def save_upload(upload: UploadFile, owner_id: int, extensions: set[str]) -> tuple[str, str]:
    name = upload.filename or ""
    if not name or len(name) > 255 or "/" in name or "\\" in name or any(ord(c) < 32 for c in name):
        raise HTTPException(400, "Invalid filename")
    suffix = Path(name).suffix.lower()
    if suffix not in extensions:
        raise HTTPException(400, "Unsupported file format")
    directory = Path(settings.UPLOAD_DIR) / str(owner_id)
    directory.mkdir(parents=True, exist_ok=True)
    path = directory / (uuid4().hex + suffix)
    try:
        size = 0
        with path.open("xb") as target:
            while chunk := upload.file.read(1024 * 1024):
                size += len(chunk)
                if size > settings.MAX_UPLOAD_BYTES:
                    raise HTTPException(413, "File exceeds the upload limit")
                target.write(chunk)
        if not size:
            raise HTTPException(400, "Empty file")
        return str(path), name
    except Exception:
        path.unlink(missing_ok=True)
        raise
