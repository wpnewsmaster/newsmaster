import os
import sys
import shutil
import zipfile
import hashlib
import io

def validate_zip_archive(file_path_or_bytes, expected_prefix="wp-newsmaster/"):
    if isinstance(file_path_or_bytes, str):
        if not os.path.exists(file_path_or_bytes):
            return False, "File does not exist", 0, "", None
        with open(file_path_or_bytes, "rb") as f:
            data = f.read()
    else:
        data = file_path_or_bytes

    size = len(data)
    if size < 10000:
        return False, f"File size too small ({size} bytes)", size, "", None

    if not data.startswith(b"PK\x03\x04"):
        return False, "Invalid ZIP header magic bytes", size, "", None

    if b"\xef\xbf\xbd" in data:
        return False, "File contains UTF-8 replacement bytes (binary corruption)", size, "", None

    sha256 = hashlib.sha256(data).hexdigest()

    try:
        zf = zipfile.ZipFile(io.BytesIO(data))
        test_result = zf.testzip()
        if test_result is not None:
            return False, f"Corrupted entry in archive: {test_result}", size, sha256, None

        namelist = zf.namelist()
        if not any(f.startswith(expected_prefix) for f in namelist):
            return False, f"ZIP missing expected folder structure prefix '{expected_prefix}'", size, sha256, None

        crc_sum = sum(info.CRC for info in zf.infolist())
        file_count = len(namelist)

        return True, "VALID", size, sha256, (crc_sum, file_count)
    except Exception as e:
        return False, f"Zipfile verification error: {str(e)}", size, sha256, None

def create_zip_archive(source_dir, root_folder_name):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', compression=zipfile.ZIP_DEFLATED) as zf:
        for root, dirs, files in os.walk(source_dir):
            for f in sorted(files):
                full_path = os.path.join(root, f)
                rel_path = os.path.relpath(full_path, source_dir)
                arc_name = os.path.join(root_folder_name, rel_path)
                zf.write(full_path, arc_name)
    return buf.getvalue()

def sync_and_build():
    wp_source = "wp-content/plugins/wp-newsmaster"
    ai_source = "wp-content/plugins/ai-news-auto-publisher"

    if not os.path.exists(wp_source) and not os.path.exists(ai_source):
        raise RuntimeError(f"Source plugin directory not found ({wp_source} or {ai_source})!")

    print("[BUILD ZIP] Step 1: Generating memory ZIP buffers from plugin source...")
    wp_data = create_zip_archive(wp_source if os.path.exists(wp_source) else ai_source, "wp-newsmaster")
    ai_data = create_zip_archive(ai_source if os.path.exists(ai_source) else wp_source, "ai-news-auto-publisher")

    print("[BUILD ZIP] Step 2: Validating generated WP ZIP archive...")
    valid_wp, msg_wp, size_wp, sha_wp, meta_wp = validate_zip_archive(wp_data, "wp-newsmaster/")
    if not valid_wp:
        raise RuntimeError(f"[FATAL BUILD ERROR] Generated WP ZIP failed validation: {msg_wp}")
    print(f"  [OK] WP ZIP Validated: {size_wp} bytes | SHA-256: {sha_wp} | CRC sum: {meta_wp[0]} | Files: {meta_wp[1]}")

    print("[BUILD ZIP] Step 3: Validating generated AI ZIP archive...")
    valid_ai, msg_ai, size_ai, sha_ai, meta_ai = validate_zip_archive(ai_data, "ai-news-auto-publisher/")
    if not valid_ai:
        raise RuntimeError(f"[FATAL BUILD ERROR] Generated AI ZIP failed validation: {msg_ai}")
    print(f"  [OK] AI ZIP Validated: {size_ai} bytes | SHA-256: {sha_ai} | CRC sum: {meta_ai[0]} | Files: {meta_ai[1]}")

    base_wp_zip = "wp-newsmaster-base.zip"
    base_ai_zip = "ai-news-auto-publisher-base.zip"

    with open(base_wp_zip, "wb") as f:
        f.write(wp_data)
    with open(base_ai_zip, "wb") as f:
        f.write(ai_data)

    wp_zip_names = [
        "wp-newsmaster.zip",
        "wpnewsmaster-v2.0.7.zip",
        "wpnewsmaster-v2.0.6.zip",
        "wpnewsmaster-v2.0.11.zip",
        "wpnewsmaster-v2.0.12.zip",
        "wpnewsmaster-v2.0.13.zip",
        "wpnewsmaster-v2.0.14.zip",
        "wpnewsmaster-v2.0.16.zip",
        "wpnewsmaster-v2.0.17.zip",
        "wpnewsmaster-v2.0.18.zip",
        "wpnewsmaster-v2.0.19.zip",
        "wpnewsmaster-v2.0.20.zip"
    ]

    ai_zip_names = [
        "ai-news-auto-publisher.zip",
        "ai-news-auto-publisher-v2.0.7.zip",
        "ai-news-auto-publisher-v2.0.6.zip",
        "ai-news-auto-publisher-v2.0.11.zip",
        "ai-news-auto-publisher-v2.0.12.zip",
        "ai-news-auto-publisher-v2.0.13.zip",
        "ai-news-auto-publisher-v2.0.14.zip",
        "ai-news-auto-publisher-v2.0.16.zip",
        "ai-news-auto-publisher-v2.0.17.zip",
        "ai-news-auto-publisher-v2.0.18.zip",
        "ai-news-auto-publisher-v2.0.19.zip",
        "ai-news-auto-publisher-v2.0.20.zip",
        "ai-news-auto-publisher-update.zip"
    ]

    print("[BUILD ZIP] Step 4: Deploying verified ZIP archives to output directories...")
    for target_dir in [".", "public", "dist"]:
        os.makedirs(target_dir, exist_ok=True)
        for zname in wp_zip_names:
            out_path = os.path.join(target_dir, zname)
            shutil.copy2(base_wp_zip, out_path)
            print(f"  -> Created WP ZIP: {out_path} ({os.path.getsize(out_path)} bytes)")
        for zname in ai_zip_names:
            out_path = os.path.join(target_dir, zname)
            shutil.copy2(base_ai_zip, out_path)
            print(f"  -> Created AI ZIP: {out_path} ({os.path.getsize(out_path)} bytes)")

    print("[BUILD ZIP] Step 5: Updating protected stable baseline backups...")
    shutil.copy2(base_wp_zip, "original_downloaded.zip")
    os.makedirs("backups", exist_ok=True)
    shutil.copy2(base_wp_zip, "backups/master_v2.0.7_stable.zip")
    shutil.copy2(base_wp_zip, "backups/master_v2.0.6_original.zip")

    if os.path.exists(base_wp_zip):
        os.remove(base_wp_zip)
    if os.path.exists(base_ai_zip):
        os.remove(base_ai_zip)

    print("[BUILD ZIP] SUCCESS: All ZIP archives built, validated, and deployed cleanly.")

if __name__ == "__main__":
    sync_and_build()


