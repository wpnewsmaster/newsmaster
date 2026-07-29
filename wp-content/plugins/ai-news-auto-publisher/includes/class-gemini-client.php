<?php
namespace AINAP\Includes;

class Gemini_Client {

    public static function get_model() {
        $settings = get_option( 'ainap_settings', [] );
        $model = isset( $settings['gemini_model'] ) && ! empty( $settings['gemini_model'] ) ? trim( $settings['gemini_model'] ) : Model_Registry::get_default_model_id();

        return Model_Registry::validate_model( $model );
    }

    public static function request( $payload, $trace_id = 'N/A', $model_override = null, $article_id = '', $retry_number = 0 ) {
        $client_start = microtime(true);
        $start_timestamp = date( 'Y-m-d H:i:s' );
        $model = ! empty( $model_override ) ? Model_Registry::validate_model( $model_override ) : self::get_model();
        
        \AINAP\Includes\Logger::log( sprintf( "[MODEL] Selected: %s [Trace: %s]", $model, $trace_id ), 'info', $trace_id );
        
        $settings = get_option('ainap_settings', []);
        
        // Gather all healthy candidate keys from Key_Pool_Manager and settings
        $candidate_keys = [];
        $healthy_pool = Key_Pool_Manager::get_healthy_keys();
        if ( ! empty( $healthy_pool ) ) {
            foreach ( $healthy_pool as $k_item ) {
                if ( ! empty( $k_item['key'] ) ) {
                    $candidate_keys[] = [
                        'id'  => $k_item['id'],
                        'key' => trim( $k_item['key'] )
                    ];
                }
            }
        }

        if ( isset($settings['api_key']) && !empty(trim($settings['api_key'])) ) {
            $legacy_key = trim($settings['api_key']);
            $key_id = md5($legacy_key);
            $found = false;
            foreach ($candidate_keys as $ck) {
                if ($ck['id'] === $key_id) { $found = true; break; }
            }
            if (!$found) {
                $candidate_keys[] = ['id' => $key_id, 'key' => $legacy_key];
            }
        }

        if ( empty( $candidate_keys ) && defined( 'AINAP_GEMINI_API_KEY' ) && ! empty( AINAP_GEMINI_API_KEY ) ) {
            $const_key = trim( AINAP_GEMINI_API_KEY );
            $candidate_keys[] = ['id' => md5($const_key), 'key' => $const_key];
        }

        if ( empty( $candidate_keys ) ) {
            $cd_remaining = Key_Pool_Manager::get_min_cooldown_remaining();
            $err_msg = sprintf( 'Waiting for API cooldown (%d seconds remaining)', $cd_remaining );
            \AINAP\Includes\Logger::log( $err_msg, 'warning', $trace_id );
            return new \WP_Error( 'gemini_deferred', $err_msg, [ 'http_code' => 429, 'cooldown' => $cd_remaining ] );
        }

        $api_key = $candidate_keys[0]['key'];
        
        // HARD ASSERTION: Verify model is supported before assembling request or calling API
        $allowed = Model_Registry::get_allowed_model_ids();
        if ( ! in_array( $model, $allowed, true ) ) {
            $backtrace = debug_backtrace( DEBUG_BACKTRACE_IGNORE_ARGS );
            $caller = isset($backtrace[1]) ? $backtrace[1] : [];
            $caller_file = isset($caller['file']) ? $caller['file'] : 'Unknown File';
            $caller_class = isset($caller['class']) ? $caller['class'] : 'Unknown Class';
            $caller_func = isset($caller['function']) ? $caller['function'] : 'Unknown Function';
            $caller_line = isset($caller['line']) ? $caller['line'] : 'Unknown Line';

            $critical_msg = sprintf(
                "CRITICAL ERROR: Unsupported or deprecated Gemini model '%s' attempted. Aborting request. File: %s, Class: %s, Function: %s, Line: %s",
                $model,
                $caller_file,
                $caller_class,
                $caller_func,
                $caller_line
            );

            // Write critical log and full backtrace
            \AINAP\Includes\Logger::log( $critical_msg, 'critical', $trace_id );
            \AINAP\Includes\Logger::log( "DEBUG BACKTRACE:\n" . print_r( $backtrace, true ), 'critical', $trace_id );
            
            error_log( $critical_msg );
            error_log( print_r( $backtrace, true ) );

            return new \WP_Error( 'unsupported_model', $critical_msg );
        }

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
            "10. Active Model:           %s\n" .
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
            $model, // Active candidate in the iteration
            $final_req_model,
            $url_with_key,
            $final_req_model,
            $actual_wp_post_model,
            $trace_id,
            $caller_str
        );

        \AINAP\Includes\Logger::log( $forensic_log_entry, 'audit', $trace_id );

        try {
            if ( Quota_Manager::is_blocked() ) {
                $remaining = Quota_Manager::get_remaining_seconds();
                \AINAP\Includes\Logger::log(sprintf("DIAGNOSTICS [Trace: %s] Request aborted: Quota Block Active. Cooldown remaining: %d seconds.", $trace_id, $remaining), 'error', $trace_id);
                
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

            $last_error_response = null;

            foreach ( $candidate_keys as $key_index => $key_item ) {
                $api_key = $key_item['key'];
                $key_id  = $key_item['id'];
                $url_with_key = $url . "?key=" . urlencode( $api_key );

                $masked_keys = array_map( function( $k ) {
                    return Key_Pool_Manager::mask_key( $k['key'] );
                }, $candidate_keys );

                \AINAP\Includes\Logger::log( sprintf(
                    "[KEY POOL FORENSIC] Option: 'ainap_gemini_key_pool' | Loaded Keys Count: %d | Masked Keys Pool: [%s] | Current Attempt Index: %d | Current Key: %s [Trace: %s]",
                    count( $candidate_keys ),
                    implode( ', ', $masked_keys ),
                    $key_index,
                    Key_Pool_Manager::mask_key($api_key),
                    $trace_id
                ), 'info', $trace_id );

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
                $response_size = strlen( $response_body );

                $google_error_code = '';
                $google_error_status = '';
                $google_error_message = '';
                if ( !empty( $response_body ) ) {
                    $decoded_body = json_decode( $response_body, true );
                    if ( isset( $decoded_body['error'] ) ) {
                        $google_error_code = isset( $decoded_body['error']['code'] ) ? $decoded_body['error']['code'] : '';
                        $google_error_status = isset( $decoded_body['error']['status'] ) ? $decoded_body['error']['status'] : '';
                        $google_error_message = isset( $decoded_body['error']['message'] ) ? $decoded_body['error']['message'] : '';
                    }
                }

                $final_result = ($http_code === 200) ? 'SUCCESS' : 'FAILED';

                // Log complete diagnostic record
                \AINAP\Includes\Logger::log( sprintf(
                    "ADVANCED DIAGNOSTICS END [Trace: %s] | Key: %s | End: %s | Duration: %.4fs | HTTP Code: %d | WP Error Code: %s | WP Error Msg: %s | Google Error Code: %s | Google Status: %s | Google Msg: %s | Retry-After: %s | Response Size: %d bytes | Final: %s",
                    $trace_id, Key_Pool_Manager::mask_key($api_key), $end_timestamp, $total_duration, $http_code, $wp_error_code, $wp_error_message, $google_error_code, $google_error_status, $google_error_message, ($retry_after ? $retry_after : 'None'), $response_size, $final_result
                ), 'audit', $trace_id );

                // Update production metrics store
                $metrics = get_option( 'ainap_production_metrics', [
                    'date' => date('Y-m-d'),
                    'requests_today' => 0,
                    'tokens_today' => 0,
                    'total_tokens' => 0,
                    'request_count' => 0,
                    'response_time_sum' => 0,
                    'count_429' => 0,
                    'count_404' => 0,
                    'active_model' => $model,
                    'queue_size' => 0,
                    'last_success_publish' => 'None',
                    'last_failed_publish' => 'None'
                ] );

                if ( $metrics['date'] !== date('Y-m-d') ) {
                    $metrics['date'] = date('Y-m-d');
                    $metrics['requests_today'] = 0;
                    $metrics['tokens_today'] = 0;
                }

                $metrics['requests_today']++;
                $metrics['request_count']++;
                $metrics['response_time_sum'] += $total_duration;
                $metrics['active_model'] = $model;
                $metrics['tokens_today'] += ($estimated_input_tokens + $estimated_output_tokens);
                $metrics['total_tokens'] += ($estimated_input_tokens + $estimated_output_tokens);

                if ( $is_wp_error ) {
                    \AINAP\Includes\Logger::log( sprintf(
                        "WP_REMOTE_POST FAILURE [Trace: %s] | WP_Error Code: %s | WP_Error Msg: %s | URL: %s | Duration: %.4fs",
                        $trace_id, $wp_error_code, $wp_error_message, $url, $total_duration
                    ), 'error', $trace_id );
                    $last_error_response = $response;
                    continue;
                }

                if ( $http_code === 200 ) {
                    Key_Pool_Manager::record_success( $key_id );
                    update_option( 'ainap_last_successful_key', Key_Pool_Manager::mask_key($api_key) );
                    update_option( 'ainap_last_success_timestamp', current_time( 'Y-m-d H:i:s' ) );
                    
                    // Record structured request log for successful request
                    $req_logs = get_option( 'ainap_gemini_request_logs', [] );
                    if ( ! is_array( $req_logs ) ) {
                        $req_logs = [];
                    }
                    $req_logs[] = [
                        'timestamp'     => current_time( 'Y-m-d H:i:s' ),
                        'model'         => $model,
                        'token_estimate'=> ($estimated_input_tokens + $estimated_output_tokens),
                        'http_status'   => $http_code,
                        'response_time' => round( $total_duration, 4 ),
                        'retry_number'  => $retry_number,
                        'article_id'    => $article_id ?: $trace_id,
                        'trace_id'      => $trace_id,
                        'key_used'      => Key_Pool_Manager::mask_key($api_key)
                    ];
                    if ( count( $req_logs ) > 200 ) {
                        $req_logs = array_slice( $req_logs, -200 );
                    }
                    update_option( 'ainap_gemini_request_logs', $req_logs );

                    \AINAP\Includes\Logger::log( sprintf( "[MODEL] Latency: %.2f ms [Trace: %s]", ($total_duration * 1000), $trace_id ), 'info', $trace_id );
                    \AINAP\Includes\Logger::log( sprintf( "[MODEL] Success: %s with Key %s [Trace: %s]", $model, Key_Pool_Manager::mask_key($api_key), $trace_id ), 'info', $trace_id );

                    update_option( 'ainap_production_metrics', $metrics );
                    return $response;
                }

                $classification = self::classify_gemini_error( $http_code, $google_error_status, $google_error_message );

                \AINAP\Includes\Logger::log( sprintf(
                    "GEMINI API NON-200 RESPONSE [Trace: %s] | Key: %s | HTTP Code: %d | Classification: %s | Google Status: %s | Google Message: %s",
                    $trace_id, Key_Pool_Manager::mask_key($api_key), $http_code, $classification, $google_error_status, $google_error_message
                ), 'warning', $trace_id );

                if ( $http_code === 429 ) {
                    $metrics['count_429']++;
                    $cd_sec = ! empty( $retry_after ) && is_numeric( $retry_after ) ? max( 15, intval( $retry_after ) ) : 30;
                    Key_Pool_Manager::record_429( $key_id, $cd_sec, $classification );
                    $failover_msg = sprintf( 'Primary API Key (%s) reached its quota. Switched to Backup API Key.', Key_Pool_Manager::mask_key($api_key) );
                    update_option( 'ainap_last_failover_reason', $failover_msg );
                    \AINAP\Includes\Logger::log( sprintf( "API 429 KEY ROTATION [Trace: %s]: Key %s hit 429 (%s). Google msg: '%s'. Cooling down for %ds and rotating to next key in pool.", $trace_id, Key_Pool_Manager::mask_key($api_key), $classification, $google_error_message, $cd_sec ), 'warning', $trace_id );
                    update_option( 'ainap_production_metrics', $metrics );
                    
                    $user_err_msg = ( count($candidate_keys) > 1 && $key_index < count($candidate_keys) - 1 )
                        ? 'Primary API Key reached its quota. Switched to Backup API Key.'
                        : sprintf( 'Primary API Key reached its quota. Waiting for API cooldown (%d seconds remaining).', $cd_sec );

                    $last_error_response = new \WP_Error('gemini_http_error', $user_err_msg, [ 
                        'http_code' => 429, 
                        'google_error' => $google_error_message,
                        'google_status' => $google_error_status,
                        'classification' => $classification
                    ]);
                    
                    // Pace requests slightly before trying next key
                    if ( count($candidate_keys) > 1 ) {
                        sleep(1);
                    }
                    continue;
                }

                if ( $http_code === 401 || $http_code === 403 ) {
                    Key_Pool_Manager::mark_invalid( $key_id, $classification );
                    \AINAP\Includes\Logger::log( sprintf( "[KEY POOL] Key %s invalidated (HTTP %d - %s). Removing from active rotation.", Key_Pool_Manager::mask_key($api_key), $http_code, $classification ), 'error', $trace_id );
                    $last_error_response = new \WP_Error('invalid_api_key', "Invalid API Key: Key " . Key_Pool_Manager::mask_key($api_key) . " was invalidated.");
                    continue;
                }

                if ( $http_code === 404 || strpos( strtolower( $google_error_message ), 'not found' ) !== false || strpos( strtolower( $google_error_message ), 'no longer available' ) !== false ) {
                    $metrics['count_404']++;
                    Model_Registry::mark_unavailable( $model, "HTTP 404 / Model unavailable: {$google_error_message}" );
                    \AINAP\Includes\Logger::log( sprintf( "[MODEL] HTTP 404 -> Removed %s from runtime. Reason: %s", $model, $google_error_message ), 'error', $trace_id );
                    update_option( 'ainap_production_metrics', $metrics );
                    return new \WP_Error('gemini_model_deprecated', "The requested AI Model {$model} is currently unavailable.", [
                        'http_code' => 404,
                        'google_error' => $google_error_message,
                        'google_status' => $google_error_status,
                        'classification' => $classification
                    ]);
                }

                Key_Pool_Manager::record_error( $key_id, $classification );
                update_option( 'ainap_production_metrics', $metrics );
                $last_error_response = new \WP_Error('gemini_http_error', "API Request Failed (HTTP {$http_code}).", [
                    'http_code' => $http_code,
                    'google_error' => $google_error_message,
                    'google_status' => $google_error_status,
                    'classification' => $classification
                ]);
            }

            return ! empty( $last_error_response ) ? $last_error_response : new \WP_Error('gemini_http_error', 'Primary API Key reached its quota. Waiting for API cooldown.');
        } catch ( \Throwable $e ) {
            $total_elapsed = microtime(true) - $client_start;
            \AINAP\Includes\Logger::log(sprintf("API EXCEPTION [Trace: %s]: %s in %s:%d | Total Elapsed: %.4fs", $trace_id, $e->getMessage(), $e->getFile(), $e->getLine(), $total_elapsed), 'error', $trace_id);
            
            // Record structured request log for exception
            $req_logs = get_option( 'ainap_gemini_request_logs', [] );
            if ( ! is_array( $req_logs ) ) {
                $req_logs = [];
            }
            $req_logs[] = [
                'timestamp'     => current_time( 'Y-m-d H:i:s' ),
                'model'         => $model,
                'token_estimate'=> isset($estimated_input_tokens) ? ($estimated_input_tokens + $estimated_output_tokens) : 0,
                'http_status'   => 500,
                'response_time' => round( $total_elapsed, 4 ),
                'retry_number'  => $retry_number,
                'article_id'    => $article_id ?: $trace_id,
                'trace_id'      => $trace_id,
                'error_message' => $e->getMessage()
            ];
            if ( count( $req_logs ) > 200 ) {
                $req_logs = array_slice( $req_logs, -200 );
            }
            update_option( 'ainap_gemini_request_logs', $req_logs );

            return new \WP_Error('gemini_exception', 'Gemini Client Exception: ' . $e->getMessage());
        }
    }

    /**
     * Request Gemini API using a specifically designated API key (e.g. for individual key testing)
     *
     * @param array $payload
     * @param string $specific_key
     * @param string $trace_id
     * @param string|null $model_override
     * @return array|\WP_Error
     */
    public static function request_with_specific_key( $payload, $specific_key, $trace_id = 'N/A', $model_override = null ) {
        $specific_key = trim( $specific_key );
        if ( empty( $specific_key ) ) {
            return new \WP_Error( 'gemini_empty_key', 'API key cannot be empty.' );
        }

        $model = ! empty( $model_override ) ? Model_Registry::validate_model( $model_override ) : self::get_model();
        $url   = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key=" . urlencode( $specific_key );

        return \wp_remote_post( $url, [
            'timeout'   => 15,
            'sslverify' => false,
            'headers'   => [ 'Content-Type' => 'application/json' ],
            'body'      => wp_json_encode( $payload )
        ] );
    }

    /**
     * Classify Gemini API Error into specific diagnostic category
     *
     * @param int $http_code
     * @param string $google_status
     * @param string $google_message
     * @param array $details
     * @return string Detailed diagnostic classification.
     */
    public static function classify_gemini_error( $http_code, $google_status = '', $google_message = '', $details = [] ) {
        $msg_lower  = strtolower( (string) $google_message );
        $status_str = strtoupper( (string) $google_status );

        if ( $http_code === 401 || $http_code === 403 || $status_str === 'UNAUTHENTICATED' || strpos( $msg_lower, 'api key not valid' ) !== false || strpos( $msg_lower, 'api_key_invalid' ) !== false ) {
            if ( strpos( $msg_lower, 'key restriction' ) !== false || strpos( $msg_lower, 'ip restriction' ) !== false || strpos( $msg_lower, 'http referrer' ) !== false ) {
                return 'Permission Denied: API Key Restriction Mismatch';
            }
            return 'Invalid API Key (HTTP ' . $http_code . ')';
        }

        if ( strpos( $msg_lower, 'api has not been used' ) !== false || strpos( $msg_lower, 'is not enabled' ) !== false || $status_str === 'SERVICE_DISABLED' || strpos( $msg_lower, 'api_not_enabled' ) !== false ) {
            return 'API Disabled in GCP Console';
        }

        if ( strpos( $msg_lower, 'billing' ) !== false || $status_str === 'BILLING_DISABLED' ) {
            return 'Billing Disabled on GCP Project';
        }

        if ( strpos( $msg_lower, 'limit: 0' ) !== false || strpos( $msg_lower, 'limit:0' ) !== false || strpos( $msg_lower, 'quota exceeded for quota metric' ) !== false ) {
            return 'HTTP 429 Daily Quota Exceeded (Limit: 0)';
        }

        if ( $http_code === 429 || $status_str === 'RESOURCE_EXHAUSTED' || strpos( $msg_lower, 'rate limit' ) !== false || strpos( $msg_lower, 'rate-limit' ) !== false || strpos( $msg_lower, 'please retry in' ) !== false ) {
            return 'HTTP 429 Temporary RPM/TPM Limit';
        }

        if ( $http_code === 404 || strpos( $msg_lower, 'not found' ) !== false || strpos( $msg_lower, 'no longer available' ) !== false ) {
            return 'HTTP 404 Model Unavailable / Deprecated';
        }

        if ( ! empty( $google_message ) ) {
            return sprintf( 'HTTP %d (%s): %s', $http_code, $status_str ?: 'ERROR', $google_message );
        }

        return sprintf( 'HTTP %d Error', $http_code );
    }
}
