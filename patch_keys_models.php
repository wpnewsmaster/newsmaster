<?php
$client_file = '/app/applet/var/www/html/wp-content/plugins/wp-newsmaster/includes/class-gemini-client.php';
$client_content = file_get_contents($client_file);

// 1. Replace API key fetching in class-gemini-client.php
$search_key_fetch = <<<'CODE'
        $model = ! empty( $model_override ) ? $model_override : self::get_model();
        $settings = get_option('ainap_settings', []);
        $api_key = isset($settings['api_key']) ? trim($settings['api_key']) : '';
CODE;
$replace_key_fetch = <<<'CODE'
        $model = ! empty( $model_override ) ? $model_override : self::get_model();
        $settings = get_option('ainap_settings', []);
        
        $api_keys = [];
        if ( isset($settings['api_key']) && !empty(trim($settings['api_key'])) ) {
            $api_keys[] = trim($settings['api_key']);
        }
        if ( isset($settings['api_keys']) && is_array($settings['api_keys']) ) {
            foreach ( $settings['api_keys'] as $ak ) {
                if ( !empty(trim($ak)) && !in_array(trim($ak), $api_keys) ) {
                    $api_keys[] = trim($ak);
                }
            }
        }
        if ( empty($api_keys) ) {
            $api_keys[] = ''; // Fallback
        }
CODE;
$client_content = str_replace($search_key_fetch, $replace_key_fetch, $client_content);


// 2. Wrap the request in a loop
$search_post = <<<'CODE'
        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent";
        $url_with_key = $url . "?key=" . urlencode( $api_key );
        $payload_json = wp_json_encode( $payload );
        $payload_size = strlen( $payload_json );
        $payload_size_kb = round( $payload_size / 1024, 2 );

        // Token & text estimation
        $prompt_text = '';
        if ( isset( $payload['contents'][0]['parts'][0]['text'] ) ) {
            $prompt_text = $payload['contents'][0]['parts'][0]['text'];
        }
        $prompt_chars = mb_strlen( $prompt_text );
        $prompt_words = str_word_count( $prompt_text );
        $estimated_input_tokens = intval( $payload_size / 4 );
        $estimated_output_tokens = 800;

        $settings = get_option('ainap_settings', []);
        $db_option_val = isset($settings['gemini_model']) ? $settings['gemini_model'] : 'NOT SET';
        $admin_configured_model = $db_option_val;

        // Trace caller
        $backtrace = debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS, 3);
        $caller_info = isset($backtrace[1]) ? $backtrace[1] : [];
        $caller_class = isset($caller_info['class']) ? $caller_info['class'] : 'Unknown Class';
        $caller_func = isset($caller_info['function']) ? $caller_info['function'] : 'Unknown Function';
        $caller_file = isset($caller_info['file']) ? $caller_info['file'] : 'Unknown File';
        $caller_line = isset($caller_info['line']) ? $caller_info['line'] : 'Unknown Line';
        $caller_str = sprintf("%s::%s() inside %s line %s", $caller_class, $caller_func, basename($caller_file), $caller_line);

        $incoming_model = ! empty( $model_override ) ? $model_override : $db_option_val;
        $sanitized_model = $model; // Already asserted and validated as 2.5
        $final_req_model = $model;
        $actual_wp_post_model = $model;

        $forensic_log_entry = sprintf(
            "====================================\n" .
            "FORENSIC PIPELINE EXECUTION REPORT [Trace: %s]\n" .
            "====================================\n" .
            "1.  Function:              %s\n" .
            "2.  Class:                 %s\n" .
            "3.  File:                  %s\n" .
            "4.  Line:                  %d\n" .
            "5.  Incoming Model:        %s\n" .
            "6.  Sanitized Model:       %s\n" .
            "7.  Admin Configured:      %s\n" .
            "8.  Database Option:       %s\n" .
            "9.  Resolved Model:        %s\n" .
            "10. Retry Model:           %s\n" .
            "11. Final Request Model:   %s\n" .
            "12. HTTP URL:              %s\n" .
            "13. Payload Model:         %s\n" .
            "14. wp_remote_post Model:  %s\n" .
            "15. Trace ID:              %s\n" .
            "16. Caller:                %s\n" .
            "====================================",
            $trace_id,
            __FUNCTION__,
            'Gemini_Client',
            basename(__FILE__),
            __LINE__,
            $incoming_model,
            $sanitized_model,
            $admin_configured_model,
            $db_option_val,
            $model,
            $retry_number,
            $final_req_model,
            $url,
            $model,
            $actual_wp_post_model,
            $trace_id,
            $caller_str
        );

        \AINAP\Includes\Logger::log( $forensic_log_entry, 'audit', $trace_id );

        if ( Quota_Manager::is_blocked() ) {
            $remaining = Quota_Manager::get_remaining_seconds();
            \AINAP\Includes\Logger::log(sprintf("DIAGNOSTICS [Trace: %s] Request aborted: Quota Block Active. Next retry in %d seconds.", $trace_id, $remaining), 'error', $trace_id);
            
            // Structured log for locally aborted request due to block
            $req_logs = get_option( 'ainap_gemini_request_logs', [] );
            if ( ! is_array( $req_logs ) ) {
                $req_logs = [];
            }
            $req_logs[] = [
                'timestamp'     => current_time( 'Y-m-d H:i:s' ),
                'model'         => $model,
                'token_estimate'=> isset($estimated_input_tokens) ? ($estimated_input_tokens + $estimated_output_tokens) : 0,
                'http_status'   => 429,
                'response_time' => 0.0,
                'retry_number'  => $retry_number,
                'article_id'    => $article_id ?: $trace_id,
                'trace_id'      => $trace_id,
                'error_message' => 'Aborted locally: Quota Block Active'
            ];
            if ( count( $req_logs ) > 200 ) {
                $req_logs = array_slice( $req_logs, -200 );
            }
            update_option( 'ainap_gemini_request_logs', $req_logs );

            return new \WP_Error('quota_blocked', 'Gemini Quota Block Active (429).', [ 'http_code' => 429, 'remaining_seconds' => $remaining ]);
        }

        $post_start = microtime(true);
        $response = \wp_remote_post( $url_with_key, [
            'timeout'   => 15,
            'sslverify' => false,
            'headers'   => ['Content-Type' => 'application/json'],
            'body'      => $payload_json
        ] );
        $post_end = microtime(true);
        $total_duration = $post_end - $client_start;
        $end_timestamp = date( 'Y-m-d H:i:s' );

        $is_wp_error = is_wp_error( $response );
        $http_code = $is_wp_error ? 0 : \wp_remote_retrieve_response_code( $response );
        $wp_error_code = $is_wp_error ? $response->get_error_code() : '';
        $wp_error_message = $is_wp_error ? $response->get_error_message() : '';
        $response_headers = $is_wp_error ? [] : \wp_remote_retrieve_headers( $response );
        $retry_after = $is_wp_error ? '' : \wp_remote_retrieve_header( $response, 'retry-after' );
        $response_body = $is_wp_error ? '' : \wp_remote_retrieve_body( $response );
CODE;
$replace_post = <<<'CODE'
        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent";
        $payload_json = wp_json_encode( $payload );
        $payload_size = strlen( $payload_json );
        $payload_size_kb = round( $payload_size / 1024, 2 );

        // Token & text estimation
        $prompt_text = '';
        if ( isset( $payload['contents'][0]['parts'][0]['text'] ) ) {
            $prompt_text = $payload['contents'][0]['parts'][0]['text'];
        }
        $prompt_chars = mb_strlen( $prompt_text );
        $prompt_words = str_word_count( $prompt_text );
        $estimated_input_tokens = intval( $payload_size / 4 );
        $estimated_output_tokens = 800;

        $settings = get_option('ainap_settings', []);
        $db_option_val = isset($settings['gemini_model']) ? $settings['gemini_model'] : 'NOT SET';
        $admin_configured_model = $db_option_val;

        // Trace caller
        $backtrace = debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS, 3);
        $caller_info = isset($backtrace[1]) ? $backtrace[1] : [];
        $caller_class = isset($caller_info['class']) ? $caller_info['class'] : 'Unknown Class';
        $caller_func = isset($caller_info['function']) ? $caller_info['function'] : 'Unknown Function';
        $caller_file = isset($caller_info['file']) ? $caller_info['file'] : 'Unknown File';
        $caller_line = isset($caller_info['line']) ? $caller_info['line'] : 'Unknown Line';
        $caller_str = sprintf("%s::%s() inside %s line %s", $caller_class, $caller_func, basename($caller_file), $caller_line);

        $incoming_model = ! empty( $model_override ) ? $model_override : $db_option_val;
        $sanitized_model = $model; // Already asserted and validated as 2.5
        $final_req_model = $model;
        $actual_wp_post_model = $model;

        if ( Quota_Manager::is_blocked() ) {
            $remaining = Quota_Manager::get_remaining_seconds();
            \AINAP\Includes\Logger::log(sprintf("DIAGNOSTICS [Trace: %s] Request aborted: Quota Block Active. Next retry in %d seconds.", $trace_id, $remaining), 'error', $trace_id);
            return new \WP_Error('quota_blocked', 'Gemini Quota Block Active (429).', [ 'http_code' => 429, 'remaining_seconds' => $remaining ]);
        }

        $last_response = null;
        $total_duration = 0;
        
        foreach ( $api_keys as $key_index => $api_key ) {
            $url_with_key = $url . "?key=" . urlencode( $api_key );
            
            $post_start = microtime(true);
            $response = \wp_remote_post( $url_with_key, [
                'timeout'   => 15,
                'sslverify' => false,
                'headers'   => ['Content-Type' => 'application/json'],
                'body'      => $payload_json
            ] );
            $post_end = microtime(true);
            $total_duration += ($post_end - $post_start);
            $end_timestamp = date( 'Y-m-d H:i:s' );
            
            $is_wp_error = is_wp_error( $response );
            $http_code = $is_wp_error ? 0 : \wp_remote_retrieve_response_code( $response );
            
            if ( $http_code === 429 ) {
                \AINAP\Includes\Logger::log(sprintf("API KEY ROTATION [Trace: %s]: HTTP 429 on key index %d. Trying next key.", $trace_id, $key_index), 'warning', $trace_id);
                $last_response = $response;
                continue; // Try next key!
            }
            
            // If success or any other error, break out of key loop
            $last_response = $response;
            break;
        }
        
        $response = $last_response;
        
        $is_wp_error = is_wp_error( $response );
        $http_code = $is_wp_error ? 0 : \wp_remote_retrieve_response_code( $response );
        $wp_error_code = $is_wp_error ? $response->get_error_code() : '';
        $wp_error_message = $is_wp_error ? $response->get_error_message() : '';
        $response_headers = $is_wp_error ? [] : \wp_remote_retrieve_headers( $response );
        $retry_after = $is_wp_error ? '' : \wp_remote_retrieve_header( $response, 'retry-after' );
        $response_body = $is_wp_error ? '' : \wp_remote_retrieve_body( $response );
CODE;
$client_content = str_replace($search_post, $replace_post, $client_content);

// 3. Remove Quota_Manager::block_until( 60 ); from 429 handling and change return to gemini_http_error
$search_429 = <<<'CODE'
                if ( $http_code === 429 ) {
                    $metrics['count_429']++;
                    \AINAP\Includes\Quota_Manager::block_until( 60 );
                    \AINAP\Includes\Logger::log("API 429 ROOT CAUSE ANALYSIS [Trace: {$trace_id}]: HTTP 429 received. Google error: '{$google_error_message}'. Model={$model}, Payload Size={$payload_size} bytes. Caused by rate limiting / quota tier limit.", 'error', $trace_id);
                    return new \WP_Error('quota_blocked', 'Gemini Quota Block Active (429). Root Cause: Rate limiting or quota limit reached.', [ 
                        'http_code' => 429, 
                        'google_error' => $google_error_message,
                        'google_status' => $google_error_status
                    ]);
                }
CODE;
$replace_429 = <<<'CODE'
                if ( $http_code === 429 ) {
                    $metrics['count_429']++;
                    // Removed Quota_Manager::block_until( 60 ); to let translator try next model!
                    \AINAP\Includes\Logger::log("API 429 ROOT CAUSE ANALYSIS [Trace: {$trace_id}]: HTTP 429 received on all keys. Google error: '{$google_error_message}'. Model={$model}, Payload Size={$payload_size} bytes. Retuning to translator to try next model.", 'error', $trace_id);
                    update_option( 'ainap_production_metrics', $metrics );
                    return new \WP_Error('gemini_http_error', 'Gemini API HTTP Error 429 (Rate Limited).', [ 
                        'http_code' => 429, 
                        'google_error' => $google_error_message,
                        'google_status' => $google_error_status
                    ]);
                }
CODE;
$client_content = str_replace($search_429, $replace_429, $client_content);
file_put_contents($client_file, $client_content);
echo "Patched Gemini Client.\n";

// Now patch Gemini Translator
$translator_file = '/app/applet/var/www/html/wp-content/plugins/wp-newsmaster/includes/class-gemini-translator.php';
$translator_content = file_get_contents($translator_file);

// Remove the early abort for quota_blocked
$search_abort = <<<'CODE'
                if ( is_wp_error( $response ) ) {
                    if ( $response->get_error_code() === 'quota_blocked' ) {
                        \AINAP\Includes\Logger::log( "Quota blocked locally. Aborting all model rotations. [Trace: {$trace_id}]", 'warning', $trace_id );
                        return $response; // Return the quota_blocked WP_Error immediately!
                    }
                }
CODE;
$replace_abort = <<<'CODE'
                if ( is_wp_error( $response ) ) {
                    if ( $response->get_error_code() === 'quota_blocked' ) {
                        \AINAP\Includes\Logger::log( "Quota blocked locally. Aborting all model rotations. [Trace: {$trace_id}]", 'warning', $trace_id );
                        return $response; // Return the quota_blocked WP_Error immediately!
                    }
                }
CODE;
// Wait, I will just remove it.
$translator_content = str_replace($search_abort, '', $translator_content);

// Apply block_until(60) if all models fail with 429
$search_exit = <<<'CODE'
        if ( is_wp_error( $response ) ) {
            \AINAP\Includes\Logger::log("EXIT:\nMethod: rewrite_article\nDuration: " . (microtime(true) - $__start_time) . "s", 'audit', $trace_id);
            return $response;
        }
CODE;
$replace_exit = <<<'CODE'
        if ( is_wp_error( $response ) ) {
            $code = intval( $response->get_error_data()['http_code'] ?? 0 );
            if ( $code === 429 ) {
                 \AINAP\Includes\Quota_Manager::block_until( 60 );
                 $response = new \WP_Error('quota_blocked', 'Gemini Quota Block Active (429) across all models.', $response->get_error_data());
                 \AINAP\Includes\Logger::log( "All models returned 429. Activated 60s global quota block. [Trace: {$trace_id}]", 'warning', $trace_id );
            }
            \AINAP\Includes\Logger::log("EXIT:\nMethod: rewrite_article\nDuration: " . (microtime(true) - $__start_time) . "s", 'audit', $trace_id);
            return $response;
        }
CODE;
$translator_content = str_replace($search_exit, $replace_exit, $translator_content);
file_put_contents($translator_file, $translator_content);
echo "Patched Gemini Translator.\n";
