#!/usr/bin/env python3
import os
import sys
import shutil
import zipfile
import hashlib
import io

def validate_zip(file_path):
    if not os.path.exists(file_path):
        return False, "File does not exist", 0, ""

    size = os.path.getsize(file_path)
    if size < 10000:
        return False, f"File size too small ({size} bytes)", size, ""

    try:
        with open(file_path, "rb") as f:
            data = f.read()

        if not data.startswith(b"PK\x03\x04"):
            return False, "Invalid ZIP magic bytes", size, ""

        if b"\xef\xbf\xbd" in data:
            return False, "File contains UTF-8 replacement bytes (corrupted binary content)", size, ""

        sha256 = hashlib.sha256(data).hexdigest()

        with zipfile.ZipFile(io.BytesIO(data), "r") as zf:
            test_result = zf.testzip()
            if test_result is not None:
                return False, f"Corrupted file in ZIP archive: {test_result}", size, sha256

            namelist = zf.namelist()
            has_wp = any(f.startswith("wp-newsmaster/") for f in namelist)
            has_ai = any(f.startswith("ai-news-auto-publisher/") for f in namelist)
            if not (has_wp or has_ai):
                return False, "ZIP does not contain valid plugin folder structure", size, sha256

            if has_wp and "wp-newsmaster/wp-newsmaster.php" not in namelist:
                return False, "ZIP missing main bootstrap file 'wp-newsmaster/wp-newsmaster.php'", size, sha256

    except Exception as e:
        return False, f"Zipfile verification error: {str(e)}", size, ""

    return True, "Valid", size, sha256

def restore():
    candidates = [
        "backups/master_v2.0.7_stable.zip",
        "backups/master_v2.0.6_original.zip",
        "original_downloaded.zip"
    ]

    backup_path = None
    backup_sha = None
    backup_size = None

    for cand in candidates:
        is_valid, reason, size, sha = validate_zip(cand)
        if is_valid:
            backup_path = cand
            backup_sha = sha
            backup_size = size
            print(f"[RESTORE VERIFIED] Selected valid backup archive: '{cand}' | Size: {size} bytes | SHA-256: {sha}")
            break
        else:
            print(f"[RESTORE AUDIT] Skipping invalid backup candidate '{cand}': {reason}")

    if not backup_path:
        print("[FATAL RESTORE ERROR] No valid stable backup archive found! Restore aborted to protect plugin state.")
        sys.exit(1)

    # 1. Restore original_downloaded.zip
    shutil.copy2(backup_path, "original_downloaded.zip")

    # 2. Extract into plugin directories
    temp_dir = "temp_gdrive_extract"
    if os.path.exists(temp_dir):
        shutil.rmtree(temp_dir)

    with zipfile.ZipFile(backup_path, 'r') as zf:
        zf.extractall(temp_dir)

    extracted_wp = os.path.join(temp_dir, 'wp-newsmaster')
    extracted_ai = os.path.join(temp_dir, 'ai-news-auto-publisher')
    source_root = extracted_wp if os.path.exists(extracted_wp) else extracted_ai

    if not os.path.exists(source_root):
        print(f"[FATAL RESTORE ERROR] Extracted archive root not found inside {temp_dir}")
        sys.exit(1)

    for target in ['wp-content/plugins/ai-news-auto-publisher', 'stable-plugin', 'wp-content/plugins/wp-newsmaster']:
        if os.path.exists(target):
            shutil.rmtree(target)
        os.makedirs(target, exist_ok=True)
        for item in os.listdir(source_root):
            s = os.path.join(source_root, item)
            d = os.path.join(target, item)
            if os.path.isdir(s):
                shutil.copytree(s, d)
            else:
                shutil.copy2(s, d)

        main_wp = os.path.join(target, 'wp-newsmaster.php')
        main_ainap = os.path.join(target, 'ai-news-auto-publisher.php')
        if os.path.exists(main_wp) and not os.path.exists(main_ainap):
            shutil.copy2(main_wp, main_ainap)
        elif os.path.exists(main_ainap) and not os.path.exists(main_wp):
            shutil.copy2(main_ainap, main_wp)

    if os.path.exists(temp_dir):
        shutil.rmtree(temp_dir)

    # 3. Copy verified zip files to root, public, and dist
    zip_names = [
        "wp-newsmaster.zip",
        "wpnewsmaster-v2.0.6.zip",
        "wpnewsmaster-v2.0.7.zip",
        "wpnewsmaster-v2.0.20.zip",
        "ai-news-auto-publisher.zip",
        "ai-news-auto-publisher-v2.0.6.zip",
        "ai-news-auto-publisher-v2.0.7.zip",
        "ai-news-auto-publisher-v2.0.20.zip"
    ]

    for target_dir in [".", "public", "dist"]:
        os.makedirs(target_dir, exist_ok=True)
        for zname in zip_names:
            out_path = os.path.join(target_dir, zname)
            shutil.copy2(backup_path, out_path)

    print(f"[RESTORE SUCCESS] Version 2.0.7 restored cleanly from '{backup_path}' (SHA-256: {backup_sha}) to all target locations.")

if __name__ == "__main__":
    restore()


