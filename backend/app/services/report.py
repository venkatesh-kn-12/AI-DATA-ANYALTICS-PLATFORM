import os
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

REPORT_DIR = "reports"
os.makedirs(REPORT_DIR, exist_ok=True)

def generate_pdf_report(title: str, file_details: dict, insights: list[str], summary_stats: dict) -> str:
    filename = f"report_{file_details.get('id', 'temp')}_{int(colors.HexColor('#000000').red * 1000)}.pdf"
    # Make a clean filename
    import time
    filename = f"report_{file_details.get('id', 'temp')}_{int(time.time())}.pdf"
    filepath = os.path.join(REPORT_DIR, filename)
    
    doc = SimpleDocTemplate(filepath, pagesize=letter, rightMargin=54, leftMargin=54, topMargin=54, bottomMargin=54)
    
    styles = getSampleStyleSheet()
    
    # Custom Palette styles
    primary_color = colors.HexColor("#0f172a") # Slate 900
    accent_color = colors.HexColor("#3b82f6")  # Blue 500
    text_color = colors.HexColor("#334155")    # Slate 700
    
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=24,
        textColor=primary_color,
        spaceAfter=15
    )
    
    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=12,
        textColor=colors.HexColor("#64748b"),
        spaceAfter=30
    )
    
    h1_style = ParagraphStyle(
        'SectionH1',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=16,
        textColor=primary_color,
        spaceBefore=15,
        spaceAfter=10,
        borderColor=accent_color,
        borderWidth=1,
        borderPadding=4
    )
    
    body_style = ParagraphStyle(
        'BodyTextCustom',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10.5,
        textColor=text_color,
        leading=14,
        spaceAfter=10
    )
    
    bullet_style = ParagraphStyle(
        'BulletCustom',
        parent=body_style,
        leftIndent=15,
        firstLineIndent=-10,
        spaceAfter=6
    )

    story = []
    
    # Header block
    story.append(Paragraph(title, title_style))
    story.append(Paragraph(f"Generated on: {time.strftime('%Y-%m-%d %H:%M:%S')} | Source Dataset: {file_details.get('filename')}", subtitle_style))
    story.append(Spacer(1, 15))
    
    # Executive Summary / Insights Section
    story.append(Paragraph("Executive Analytical Insights", h1_style))
    story.append(Paragraph("The platform automatically extracted the following insights and recommendations from the dataset:", body_style))
    story.append(Spacer(1, 5))
    
    for ins in insights:
        story.append(Paragraph(f"&bull; {ins}", bullet_style))
        
    story.append(Spacer(1, 20))
    
    # Dataset Metadata Section
    story.append(Paragraph("Dataset Characteristics", h1_style))
    meta_data = [
        [Paragraph("<b>Attribute</b>", body_style), Paragraph("<b>Value</b>", body_style)],
        [Paragraph("File Name", body_style), Paragraph(file_details.get('filename', 'Unknown'), body_style)],
        [Paragraph("File Type", body_style), Paragraph(file_details.get('file_type', 'Unknown').upper(), body_style)],
        [Paragraph("Rows Cleaned", body_style), Paragraph(str(file_details.get('row_count', 'N/A')), body_style)]
    ]
    
    t_meta = Table(meta_data, colWidths=[200, 300])
    t_meta.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#f1f5f9")),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('PADDING', (0,0), (-1,-1), 6),
    ]))
    story.append(t_meta)
    
    story.append(Spacer(1, 20))
    
    # Summary Statistics table (top 8 columns to fit page)
    story.append(Paragraph("Statistical Breakdown", h1_style))
    story.append(Paragraph("Key distribution metrics computed for numerical features:", body_style))
    story.append(Spacer(1, 5))
    
    stats_data = [
        [
            Paragraph("<b>Feature Name</b>", body_style),
            Paragraph("<b>Mean</b>", body_style),
            Paragraph("<b>Min</b>", body_style),
            Paragraph("<b>Max</b>", body_style),
            Paragraph("<b>Std Dev</b>", body_style)
        ]
    ]
    
    count_limit = 0
    for col, st in summary_stats.items():
        if st.get("type") == "numeric" and count_limit < 10:
            stats_data.append([
                Paragraph(col, body_style),
                Paragraph(f"{st.get('mean', 0):.2f}", body_style),
                Paragraph(f"{st.get('min', 0):.2f}", body_style),
                Paragraph(f"{st.get('max', 0):.2f}", body_style),
                Paragraph(f"{st.get('std', 0):.2f}", body_style)
            ])
            count_limit += 1
            
    if len(stats_data) > 1:
        t_stats = Table(stats_data, colWidths=[150, 80, 80, 80, 110])
        t_stats.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#f1f5f9")),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
            ('PADDING', (0,0), (-1,-1), 5),
            ('ALIGN', (1,0), (-1,-1), 'RIGHT'),
        ]))
        story.append(t_stats)
    else:
        story.append(Paragraph("No numerical columns available for statistics summary.", body_style))
        
    doc.build(story)
    
    return filepath
