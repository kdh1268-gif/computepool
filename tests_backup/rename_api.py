import os
import glob
import chardet

root_dir = r"c:\GPU-Grid 비즈니스"
target_dirs = ["GPU_Grid_App", "Marketplace"]

for d in target_dirs:
    dir_path = os.path.join(root_dir, d)
    for root, dirs, files in os.walk(dir_path):
        if "node_modules" in dirs:
            dirs.remove("node_modules")
        for file in files:
            if file.endswith((".js", ".html", ".css", ".md")):
                filepath = os.path.join(root, file)
                try:
                    with open(filepath, 'rb') as f:
                        raw_data = f.read()
                    encoding = chardet.detect(raw_data)['encoding']
                    if encoding is None: encoding = 'utf-8'
                    
                    with open(filepath, 'r', encoding=encoding, errors='replace') as f:
                        content = f.read()
                    
                    new_content = content.replace("http://localhost:3000", "https://computepool.app")
                    
                    if content != new_content:
                        with open(filepath, 'w', encoding='utf-8') as f:
                            f.write(new_content)
                        print(f"Updated API Endpoint: {filepath}")
                except Exception as e:
                    print(f"Error processing {filepath}: {e}")
