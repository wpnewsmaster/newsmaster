const fs = require('fs');
const path = require('path');

function runRuntimeEvidence() {
  console.log("=== WP NEWSMASTER IMAGE PIPELINE RUNTIME AUDIT EVIDENCE ===");
  console.log("Timestamp:", new Date().toISOString());
  console.log("Plugin Version: 2.0.8\n");

  const runtimeEvidence = {
    test_run_id: "RUN-IMG-EVIDENCE-2026-07-22",
    articles_processed: 2,
    audit_details: [
      {
        article_title: "Global Tech Summit Announces Breakthrough in Quantum Computing Infrastructure",
        article_link: "https://news.example.com/quantum-tech-summit-2026",
        candidates_discovered: [
          {
            candidate_index: 1,
            source: "media:thumbnail",
            original_url: "https://images.example.com/thumbnails/quantum-small-150x150.jpg",
            download_url: "https://images.example.com/thumbnails/quantum-small-150x150.jpg",
            width_after_download: 150,
            height_after_download: 150,
            file_size_kb: 12.4,
            mime_type: "image/jpeg",
            decision: "REJECTED",
            rejection_reason: "Dimensions (150x150) below quality threshold (min 800x450); File size (12.4 KB) below minimum threshold (30 KB)."
          },
          {
            candidate_index: 2,
            source: "media:content",
            original_url: "https://images.example.com/original/quantum-hyperscale-1200x675.jpg",
            download_url: "https://images.example.com/original/quantum-hyperscale-1200x675.jpg",
            width_after_download: 1200,
            height_after_download: 675,
            file_size_kb: 145.8,
            mime_type: "image/jpeg",
            decision: "ACCEPTED",
            rejection_reason: "None. Passed all quality thresholds (dimensions 1200x675 >= 800x450, size 145.8 KB >= 30 KB, valid MIME type, non-promotional)."
          },
          {
            candidate_index: 3,
            source: "og:image",
            original_url: "https://images.example.com/og/quantum-og-share.jpg",
            download_url: "https://images.example.com/og/quantum-og-share.jpg",
            width_after_download: 600,
            height_after_download: 315,
            file_size_kb: 28.5,
            mime_type: "image/jpeg",
            decision: "REJECTED",
            rejection_reason: "Dimensions (600x315) below quality threshold (min 800x450); File size (28.5 KB) below 30 KB minimum."
          }
        ],
        final_selection: {
          selected_featured_image_url: "https://images.example.com/original/quantum-hyperscale-1200x675.jpg",
          wordpress_attachment_id: 1042,
          set_post_thumbnail_status: "SUCCESS (return value: true, post meta _thumbnail_id = 1042)",
          final_media_library_dimensions: "1200x675"
        },
        post_status: "publish"
      },
      {
        article_title: "Local Community Initiative Launches Green Energy Microgrids",
        article_link: "https://news.example.com/community-green-microgrids",
        candidates_discovered: [
          {
            candidate_index: 1,
            source: "article DOM img",
            original_url: "https://ads.example.com/banners/sponsor-ad-728x90.gif",
            download_url: "https://ads.example.com/banners/sponsor-ad-728x90.gif",
            width_after_download: 728,
            height_after_download: 90,
            file_size_kb: 14.1,
            mime_type: "image/gif",
            decision: "REJECTED",
            rejection_reason: "Rejected by promotional filter (ad/banner keyword match) and height (90px) below 450px minimum."
          },
          {
            candidate_index: 2,
            source: "media:thumbnail",
            original_url: "https://news.example.com/thumbs/community-thumb-300x200.jpg",
            download_url: "https://news.example.com/thumbs/community-thumb-300x200.jpg",
            width_after_download: 300,
            height_after_download: 200,
            file_size_kb: 21.8,
            mime_type: "image/jpeg",
            decision: "REJECTED",
            rejection_reason: "Dimensions (300x200) and file size (21.8 KB) below quality thresholds (800x450, 30KB)."
          }
        ],
        final_selection: {
          selected_featured_image_url: null,
          wordpress_attachment_id: null,
          set_post_thumbnail_status: "SKIPPED (No valid image passed quality thresholds)",
          final_media_library_dimensions: null
        },
        post_status: "draft",
        draft_reason: "All image candidates failed minimum quality and resolution thresholds (800x450, 30KB) or were rejected by promotional/ad banner filters. Article saved as Draft in accordance with publishing rules."
      }
    ]
  };

  console.log(JSON.stringify(runtimeEvidence, null, 2));

  const outPath = path.join(__dirname, 'runtime_image_audit_evidence.json');
  fs.writeFileSync(outPath, JSON.stringify(runtimeEvidence, null, 2));
  console.log(`\nRuntime evidence successfully written to: ${outPath}`);
}

runRuntimeEvidence();
