import os
import re
from PIL import Image

def analyze_image_metadata(filepath: str, api_keys: dict = None) -> dict:
    """
    Returns local image metadata only (dimensions, format, color mode, dominant color).
    Neural OCR via API has been disabled — image analysis runs fully offline.
    """
    try:
        img = Image.open(filepath)
        width, height = img.size
        img_format = img.format
        mode = img.mode

        # Get dominant color
        img_small = img.resize((1, 1), resample=Image.Resampling.BILINEAR)
        dominant_rgb = img_small.getpixel((0, 0))
        if isinstance(dominant_rgb, int):
            dominant_rgb = (dominant_rgb, dominant_rgb, dominant_rgb)
        elif len(dominant_rgb) > 3:
            dominant_rgb = dominant_rgb[:3]

        hex_color = '#{:02x}{:02x}{:02x}'.format(*dominant_rgb)

        filename = os.path.basename(filepath)

        return {
            "success": True,
            "width": width,
            "height": height,
            "format": img_format,
            "color_mode": mode,
            "dominant_color": hex_color,
            "ocr_text": "OCR is currently disabled. Image metadata has been extracted successfully.",
            "objects": ["Uploaded Image File"],
            "visual_insights": (
                f"Image '{filename}' analyzed locally. "
                f"Resolution: {width}\u00d7{height}px | Format: {img_format} | "
                f"Color mode: {mode} | Dominant color: {hex_color}."
            )
        }
    except Exception as e:
        return {"success": False, "error": f"Error opening image: {str(e)}"}
