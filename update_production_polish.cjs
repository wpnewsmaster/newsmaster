const fs = require('fs');

console.log('Starting production polish patch...');

// 1. class-post-publisher.php
let pubPath = 'extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php';
if (fs.existsSync(pubPath)) {
    let content = fs.readFileSync(pubPath, 'utf8');
    if (!content.includes("'deferred' => 0")) {
        content = content.replace(
            "$results = [\n            'published' => 0,",
            "$results = [\n            'published' => 0,\n            'deferred'  => 0,"
        );
        fs.writeFileSync(pubPath, content, 'utf8');
        console.log('Updated class-post-publisher.php with deferred counter.');
    }
}

// 2. class-plugin.php
let pluginPath = 'extracted_plugin_local/wp-newsmaster/includes/class-plugin.php';
if (fs.existsSync(pluginPath)) {
    let content = fs.readFileSync(pluginPath, 'utf8');
    
    // Add Quota_Manager::is_blocked check at start of item loop if not present
    if (!content.includes('Quota_Manager::is_blocked()')) {
        content = content.replace(
            "if ( ! License_Manager::can_publish() ) {",
            "if ( Quota_Manager::is_blocked() ) {\n                    Logger::log( __( 'Gemini Quota Block Active. Terminating batch loop immediately and deferring remaining articles.', 'ai-news-auto-publisher' ), 'warning', $trace_id );\n                    break 2;\n                }\n                if ( ! License_Manager::can_publish() ) {"
        );
    }

    // Accumulate total_deferred and break on deferred
    if (!content.includes('$total_deferred')) {
        content = content.replace(
            "$total_published  += $article_results['published'];\n                $total_duplicates += $article_results['duplicates'];\n                $total_failed     += $article_results['failed'];",
            "$total_published  += $article_results['published'];\n                $total_duplicates += $article_results['duplicates'];\n                $total_failed     += $article_results['failed'];\n                $total_deferred   = isset($article_results['deferred']) ? (isset($total_deferred) ? $total_deferred + $article_results['deferred'] : $article_results['deferred']) : (isset($total_deferred) ? $total_deferred : 0);\n\n                if ( isset($article_results['deferred']) && $article_results['deferred'] > 0 ) {\n                    Logger::log( sprintf( '[Trace ID: %s] Gemini quota exceeded / deferred. Terminating batch loop immediately.', $item_trace_id ), 'warning', $trace_id );\n                    break 2;\n                }"
        );
    }

    // Update pipeline summary in class-plugin.php
    if (!content.includes('Deferred:')) {
        content = content.replace(
            "$pipeline_summary = \"Pipeline Summary\\n\\n\";\n        $pipeline_summary .= \"Processed:\\n\" . $total_fetched . \"\\n\\n\";\n        $pipeline_summary .= \"Published:\\n\" . $total_published . \"\\n\\n\";",
            "$failed_count = $errors_count['gemini'] + $errors_count['image'] + $errors_count['database'] + (isset($errors_count['google_index']) ? $errors_count['google_index'] : 0);\n        $skipped_count = $errors_count['duplicate'] + $errors_count['freshness'];\n        $deferred_count = isset($total_deferred) ? $total_deferred : 0;\n\n        $pipeline_summary = \"Pipeline Summary\\n\\n\";\n        $pipeline_summary .= \"Processed:\\n\" . $total_fetched . \"\\n\\n\";\n        $pipeline_summary .= \"Published:\\n\" . $total_published . \"\\n\\n\";\n        $pipeline_summary .= \"Failed:\\n\" . $failed_count . \"\\n\\n\";\n        $pipeline_summary .= \"Skipped:\\n\" . $skipped_count . \"\\n\\n\";\n        $pipeline_summary .= \"Deferred:\\n\" . $deferred_count . \"\\n\\n\";"
        );
    }

    fs.writeFileSync(pluginPath, content, 'utf8');
    console.log('Updated class-plugin.php.');
}

// 3. class-admin-settings.php
let adminPath = 'extracted_plugin_local/wp-newsmaster/includes/class-admin-settings.php';
if (fs.existsSync(adminPath)) {
    let content = fs.readFileSync(adminPath, 'utf8');

    // Add deferred to stats object in JS if not present
    if (!content.includes('deferred: 0')) {
        content = content.replace(
            "var stats = {\n                                            processed: total,\n                                            published: 0,\n                                            duplicate: 0,\n                                            freshness: 0,\n                                            gemini: 0,\n                                            image: 0,\n                                            database: 0,\n                                            google_index: 0\n                                        };",
            "var stats = {\n                                            processed: total,\n                                            published: 0,\n                                            duplicate: 0,\n                                            freshness: 0,\n                                            gemini: 0,\n                                            image: 0,\n                                            database: 0,\n                                            google_index: 0,\n                                            deferred: 0\n                                        };"
        );
    }

    // Check deferred in ajax response handling and terminate loop immediately
    if (!content.includes('data.deferred')) {
        content = content.replace(
            "if (data.published > 0) {",
            "if (data.deferred && data.deferred > 0) {\n                                                            stats.deferred += data.deferred;\n                                                            var remaining = total - processed;\n                                                            if (remaining > 0) {\n                                                                stats.deferred += remaining;\n                                                            }\n                                                            $log.append('<div style=\"color: #fbbf24; padding-left: 15px; font-weight: bold;\">[Quota Block] Gemini quota exhausted (HTTP 429). Deferring remaining ' + remaining + ' articles and terminating batch loop immediately.</div>');\n                                                            $status.text('Batch paused due to quota limit. Remaining articles deferred.');\n                                                            $bar.css('width', '100%');\n                                                            $.ajax({\n                                                                url: ajaxurl,\n                                                                method: 'POST',\n                                                                data: {\n                                                                    action: 'ainap_log_batch_summary',\n                                                                    nonce: $('#ainap_sync_nonce').val(),\n                                                                    trace_id: trace_id,\n                                                                    stats: stats\n                                                                },\n                                                                success: function() {\n                                                                    var failedCount = stats.gemini + stats.image + stats.database + stats.google_index;\n                                                                    var skippedCount = stats.duplicate + stats.freshness;\n                                                                    var deferredCount = stats.deferred;\n                                                                    var completeMsg = '[Batch Complete] Processed ' + processed + '/' + total + ' articles. Published: ' + stats.published + ', Failed: ' + failedCount + ', Skipped: ' + skippedCount + ', Deferred: ' + deferredCount;\n                                                                    $log.append('<div style=\"color: #fbbf24; font-weight: bold; margin-top: 10px;\">' + completeMsg + '</div>');\n                                                                    $btn.prop('disabled', false).html('<span class=\"dashicons dashicons-update\" style=\"font-size: 16px; width: 16px; height: 16px; margin-top: 1px;\"></span> ' + <?php echo json_encode(esc_html__( 'Fetch & Publish Now', 'ai-news-auto-publisher' )); ?>);\n                                                                }\n                                                            });\n                                                            return;\n                                                        }\n                                                        if (data.published > 0) {"
        );
    }

    // Update completion summary message in JS
    if (!content.includes('Deferred: \' + deferredCount')) {
        content = content.replace(
            "if (failedCount === 0 && stats.published > 0) {\n                                                            completeMsg = '[Batch Complete] Successfully processed ' + stats.processed + ' articles. Published: ' + stats.published + ', Skipped: ' + skippedCount;\n                                                        } else if (failedCount > 0) {\n                                                            completeMsg = '[Batch Complete] Process completed with ' + failedCount + ' failures. Published: ' + stats.published + ', Failed: ' + failedCount + ', Skipped: ' + skippedCount;\n                                                            msgColor = '#f87171';\n                                                        } else {\n                                                            completeMsg = '[Batch Complete] Process finished. Published: ' + stats.published + ', Failed: ' + failedCount + ', Skipped: ' + skippedCount;\n                                                        }",
            "var deferredCount = stats.deferred || 0;\n                                                        if (failedCount === 0 && stats.published > 0) {\n                                                            completeMsg = '[Batch Complete] Successfully processed ' + stats.processed + ' articles. Published: ' + stats.published + ', Failed: ' + failedCount + ', Skipped: ' + skippedCount + ', Deferred: ' + deferredCount;\n                                                        } else if (failedCount > 0 || deferredCount > 0) {\n                                                            completeMsg = '[Batch Complete] Process completed. Published: ' + stats.published + ', Failed: ' + failedCount + ', Skipped: ' + skippedCount + ', Deferred: ' + deferredCount;\n                                                            if (failedCount > 0) msgColor = '#f87171';\n                                                        } else {\n                                                            completeMsg = '[Batch Complete] Process finished. Published: ' + stats.published + ', Failed: ' + failedCount + ', Skipped: ' + skippedCount + ', Deferred: ' + deferredCount;\n                                                        }"
        );
    }

    // Update ajax_log_batch_summary PHP method
    if (!content.includes('$deferred = isset($stats[\'deferred\'])')) {
        content = content.replace(
            "$published = isset($stats['published']) ? intval($stats['published']) : 0;\n        $duplicate = isset($stats['duplicate']) ? intval($stats['duplicate']) : 0;",
            "$published = isset($stats['published']) ? intval($stats['published']) : 0;\n        $duplicate = isset($stats['duplicate']) ? intval($stats['duplicate']) : 0;\n        $deferred = isset($stats['deferred']) ? intval($stats['deferred']) : 0;\n        $failed = $gemini + $image + $database + $google;\n        $skipped = $duplicate + $freshness;"
        );
        content = content.replace(
            "$pipeline_summary = \"Pipeline Summary\\n\\n\";\n        $pipeline_summary .= \"Processed:\\n\" . $processed . \"\\n\\n\";\n        $pipeline_summary .= \"Published:\\n\" . $published . \"\\n\\n\";",
            "$pipeline_summary = \"Pipeline Summary\\n\\n\";\n        $pipeline_summary .= \"Processed:\\n\" . $processed . \"\\n\\n\";\n        $pipeline_summary .= \"Published:\\n\" . $published . \"\\n\\n\";\n        $pipeline_summary .= \"Failed:\\n\" . $failed . \"\\n\\n\";\n        $pipeline_summary .= \"Skipped:\\n\" . $skipped . \"\\n\\n\";\n        $pipeline_summary .= \"Deferred:\\n\" . $deferred . \"\\n\\n\";"
        );
    }

    fs.writeFileSync(adminPath, content, 'utf8');
    console.log('Updated class-admin-settings.php.');
}

console.log('Production polish patch completed successfully.');
