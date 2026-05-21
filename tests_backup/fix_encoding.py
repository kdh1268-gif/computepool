import os

src_dir = r"C:\GPU-Grid 작업\GPU_Grid_App"
dest_dir = r"C:\computepool\Client_App"

files_to_restore = [
    "host_dashboard.html",
    "consumer_market.html",
    "mode_select.html"
]

for filename in files_to_restore:
    src_path = os.path.join(src_dir, filename)
    dest_path = os.path.join(dest_dir, filename)
    
    if os.path.exists(src_path):
        try:
            with open(src_path, 'r', encoding='utf-8') as f:
                text = f.read()
                encoding_used = 'utf-8'
        except UnicodeDecodeError:
            with open(src_path, 'r', encoding='cp949') as f:
                text = f.read()
                encoding_used = 'cp949'
                
        # For host_dashboard, add the iamport script back!
        if filename == "host_dashboard.html":
            text = text.replace("</head>", "    <!-- PortOne PG SDK -->\n    <script src=\"https://cdn.iamport.kr/v1/iamport.js\"></script>\n</head>")
        
        with open(dest_path, 'w', encoding='utf-8') as f:
            f.write(text)
        print(f"Restored and converted {filename} to UTF-8 from {encoding_used}")
    else:
        print(f"Source file not found: {src_path}")
