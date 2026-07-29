<?php
namespace AINAP\Includes;

// Secure from direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Handles communication with Google Gemini API securely
 */
class Gemini_Translator {
    
    /**
     * Calls Gemini API to rewrite news contents into original language or target translation
     */
    public static function rewrite_article( $original_title, $original_description, $original_content, $api_key, $tone = 'standard', $existing_categories = [], $target_lang = 'same', $trace_id = '', $candidate_posts = [], $article_id = '' ) {
        if ( empty( $trace_id ) ) {
            $trace_id = 'TRANS-' . uniqid();
        }
        try {

        if ( Quota_Manager::is_blocked() ) {
            return new \WP_Error( 'gemini_deferred', __( 'Gemini API quota exhausted. Article deferred.', 'ai-news-auto-publisher' ) );
        }
        $__start_time = microtime(true);
        
        // Candidate Context Audit (Task 4)
        $candidate_titles = [];
        $candidate_payload_size = 0;
        if ( ! empty( $candidate_posts ) && is_array( $candidate_posts ) ) {
            foreach ( $candidate_posts as $cp ) {
                $c_entry = sprintf( "ID: %d | Title: %s", isset($cp['id']) ? $cp['id'] : 0, isset($cp['title']) ? $cp['title'] : '' );
                $candidate_titles[] = $c_entry;
                $candidate_payload_size += strlen($c_entry);
            }
        }
        \AINAP\Includes\Logger::log( sprintf(
            "CANDIDATE CONTEXT AUDIT [Trace: %s] | Count: %d | Total Context Size: %d bytes | Titles: %s",
            $trace_id, count($candidate_posts), $candidate_payload_size, implode('; ', $candidate_titles)
        ), 'audit', $trace_id );

        \AINAP\Includes\Logger::log(sprintf("CHECKPOINT [class-gemini-translator.php] Enter rewrite_article() [Trace: %s] | Start Time: %.4f", $trace_id, $__start_time), 'audit', $trace_id);
        \AINAP\Includes\Logger::log("ENTER:\nFile: class-gemini-translator.php\nClass: Gemini_Translator\nMethod: rewrite_article\nTimestamp: " . date('Y-m-d H:i:s'), 'audit', $trace_id);
    
        // Mock for local testing
        if ( $api_key === 'TEST_KEY' ) {
            \AINAP\Includes\Logger::log("EXIT:\nMethod: rewrite_article\nDuration: " . (microtime(true) - $__start_time) . "s", 'audit', $trace_id);
        return [
                'title'            => ($target_lang === 'en' ? '[EN] ' : '[BN] ') . $original_title,
                'summary'          => 'Rewritten summary in ' . $target_lang,
                'categories'       => [ 'News' ],
                'tags'             => [ 'Test' ],
                'is_historical'    => false
            ];
        }
        // Retrieve selected Gemini model and formatting options from settings
        $settings = get_option( 'ainap_settings', [] );
        $format = isset( $settings['rewrite_format'] ) ? $settings['rewrite_format'] : 'standard';

        // Expanded language map for international news processing
        $lang_map = [
            'bn' => 'Bengali (বাংলা)',
            'en' => 'English',
            'hi' => 'Hindi (हिन्दी)',
            'ur' => 'Urdu (اردو)',
            'ar' => 'Arabic (العربية)',
            'es' => 'Spanish (Español)',
            'fr' => 'French (Français)',
            'de' => 'German (Deutsch)',
            'it' => 'Italian (Italiano)',
            'pt' => 'Portuguese (Português)',
            'nl' => 'Dutch (Nederlands)',
            'ru' => 'Russian (Русский)',
            'tr' => 'Turkish (Türkçe)',
            'ja' => 'Japanese (日本語)',
            'ko' => 'Korean (한국어)',
            'zh-cn' => 'Chinese Simplified (简体中文)',
            'zh-tw' => 'Chinese Traditional (繁體中文)',
            'vi' => 'Vietnamese (Tiếng Việt)',
            'th' => 'Thai (ไทย)',
            'id' => 'Indonesian (Bahasa Indonesia)',
            'ms' => 'Malay (Bahasa Melayu)',
            'pl' => 'Polish (Polski)',
            'ro' => 'Romanian (Română)',
            'el' => 'Greek (Ελληνικά)',
            'he' => 'Hebrew (עברית)',
            'fa' => 'Persian (فارসি)',
            'sv' => 'Swedish (Svenska)',
            'no' => 'Norwegian (Norsk)',
            'da' => 'Danish (Dansk)',
            'fi' => 'Finnish (Suomi)',
            'cs' => 'Czech (Čeština)',
            'hu' => 'Hungarian (Magyar)',
            'sk' => 'Slovak (Slovenčina)',
            'sl' => 'Slovenian (Slovenščina)',
            'hr' => 'Croatian (Hrvatski)',
            'sr' => 'Serbian (Српски)',
            'bg' => 'Bulgarian (Български)',
            'uk' => 'Ukrainian (Українська)',
            'lt' => 'Lithuanian (Lietuvių)',
            'lv' => 'Latvian (Latviešu)',
            'et' => 'Estonian (Eesti)',
        ];

        $target_lang_name = isset($lang_map[$target_lang]) ? $lang_map[$target_lang] : 'Source Language';
        $translation_instruction = "";
        
        if ($target_lang === 'same') {
            $translation_instruction = "Task: Automatically detect the language of the source text and rewrite/paraphrase it in that SAME language.";
        } else {
            $translation_instruction = "Task: Automatically detect the language of the source text and translate/rewrite it into {$target_lang_name}.";
        }

        // Determine the text body to send to AI
        $body_text = ! empty( $original_content ) ? $original_content : $original_description;
        $orig_article_chars = mb_strlen( $body_text );
        $orig_article_words_count = count( preg_split( '/\s+/u', trim( $body_text ), -1, PREG_SPLIT_NO_EMPTY ) );
        
        $body_text = wp_strip_all_tags( $body_text );
        $post_strip_chars = mb_strlen( $body_text );
        
        // Truncate to save token costs and prevent header errors (max 3000 words)
        $body_text = wp_trim_words( $body_text, 1500 );
        $final_article_chars = mb_strlen( $body_text );
        $final_article_words = count( preg_split( '/\s+/u', trim( $body_text ), -1, PREG_SPLIT_NO_EMPTY ) );

        $chars_removed = $orig_article_chars - $final_article_chars;
        $words_removed = $orig_article_words_count - $final_article_words;
        $reduction_pct = $orig_article_chars > 0 ? round( ($chars_removed / $orig_article_chars) * 100, 2 ) : 0;

        \AINAP\Includes\Logger::log( sprintf(
            "SOURCE ARTICLE AUDIT [Trace: %s] | Original: %d chars (%d words) | Final: %d chars (%d words) | Removed: %d chars (%d words) | Reduction: %.2f%% | Reason: Tag stripping and 1500 word limit truncation.",
            $trace_id, $orig_article_chars, $orig_article_words_count, $final_article_chars, $final_article_words, $chars_removed, $words_removed, $reduction_pct
        ), 'audit', $trace_id );
        
        // Calculate exact original word count to enforce strict 80%-110% ratio requirement
        $orig_words = $final_article_words;
        if ( $orig_words < 50 ) {
            $orig_words = 300;
        }
        $target_min_words = intval( round( $orig_words * 0.80 ) );
        $target_max_words = intval( round( $orig_words * 1.10 ) );

        $current_date = date('Y-m-d');

        $categories_prompt = '';
        if ( ! empty( $existing_categories ) ) {
            $categories_list = implode( ', ', $existing_categories );
            $categories_prompt = "Choose 1-2 applicable category names STRICTLY from this comma-separated list of existing website categories: [{$categories_list}]. Do NOT invent or return categories that are not on this list.";
        } else {
            $categories_prompt = "List 1-2 applicable category names in English matching news topics, e.g. National, International, Technology, Sports, Business, Entertainment";
        }

        // Diagnostic Payload Analysis
        $component_sizes = [
            'System Prompt' => strlen("You are a professional journalist and expert translator."),
            'Translation Instruction' => strlen($translation_instruction),
            'Critical Rewriting Rules' => 600,
            'Source Title' => strlen($original_title),
            'Source Article' => strlen($body_text),
            'Categories Prompt' => strlen($categories_prompt),
            'JSON Schema & SEO Rules' => 600
        ];
        $total_diagnosed_chars = array_sum($component_sizes);
        \AINAP\Includes\Logger::log( sprintf(
            "PAYLOAD ANALYZER [Trace: %s] | Total Chars: %d | System: %d | Translation: %d | Article: %d | JSON/SEO/Rules: %d",
            $trace_id, $total_diagnosed_chars, $component_sizes['System Prompt'], $component_sizes['Translation Instruction'], $component_sizes['Source Article'], $component_sizes['JSON Schema & SEO Rules'] + $component_sizes['Critical Rewriting Rules']
        ), 'audit', $trace_id );

        // Simplified v2.6 stable prompt preserving core SEO fields without conflicting instructions
        $prompt = <<<EOT
You are a professional journalist and expert translator. {$translation_instruction}

CRITICAL REWRITING RULES:
1. FULL LENGTH REWRITE (NEVER SUMMARIZE): The original article contains approximately {$orig_words} words. This is a commercial NEWS plugin. You MUST NEVER summarize, condense, or shorten the article. Your rewritten article in {$target_lang_name} MUST contain between {$target_min_words} and {$target_max_words} words (80% to 110% of original word count). Preserve ALL paragraphs, details, facts, quotes, numbers, and context.
2. NO PLAGIARISM: Fully rephrase every single sentence. Do not copy sentence structures or word orders. Write in a natural, native, and engaging {$target_lang_name} journalistic style.
3. FACTUAL ACCURACY: You must adhere strictly to factual accuracy. Never output hallucinated or outdated facts. Always write objective, verified, and strictly factual news.

Source Title: {$original_title}
Source Text: {$body_text}

Provide the final output EXACTLY in the following structured JSON format:
{
  "title": "Write a unique, clickworthy, and SEO-friendly title here in {$target_lang_name}",
  "summary": "Write the complete, full-length, detailed news article in {$target_lang_name} (with multiple rich paragraphs, facts, and explanations). Ensure it is a complete, satisfying news story.",
  "focus_keyword": "Primary focus keyword or key phrase in {$target_lang_name}",
  "meta_description": "SEO meta description under 155 characters in {$target_lang_name}",
  "categories": ["{$categories_prompt}"],
  "tags": ["Provide 3-4 comma-separated relevant keywords in {$target_lang_name}"]
}

Do not add any markup, formatting, or comments outside of this JSON block. Return valid and parsable JSON.
EOT;

        // Retrieve selected Gemini model from settings
        $settings = get_option( 'ainap_settings', [] );
        $model = isset( $settings['gemini_model'] ) && ! empty( $settings['gemini_model'] ) ? trim( $settings['gemini_model'] ) : 'auto';

        // Construct standard Gemini API contents payload
        $payload = [
            'contents' => [
                [
                    'parts' => [
                        [
                            'text' => $prompt
                        ]
                    ]
                ]
            ]
        ];

        // Model Rotation List dynamically fetched from Model_Registry
        $allowed = Model_Registry::get_allowed_model_ids();
        $models_to_try = $allowed;

        // If a specific model is set in settings and is not 'auto', try it first
        if ( ! empty( $model ) && $model !== 'auto' ) {
            $validated_user_model = Model_Registry::validate_model( $model );
            if ( $validated_user_model !== 'auto' ) {
                array_unshift( $models_to_try, $validated_user_model );
            }
        }

        // Sanitize and deduplicate candidates
        $models_to_try = array_values( array_unique( array_filter( $models_to_try, function( $m ) use ( $allowed ) {
            return in_array( $m, $allowed, true );
        } ) ) );

        if ( empty( $models_to_try ) ) {
            $models_to_try = [ Model_Registry::get_default_model_id() ];
        }

        $response = null;
        $success = false;
        $working_model = '';
        $latency_start = microtime( true );

        foreach ( $models_to_try as $candidate_model ) {
            \AINAP\Includes\Logger::log( "Attempting article rewrite with model: {$candidate_model} [Trace: {$trace_id}]", 'info', $trace_id );
            
            // Temporary model swap for the request
            add_filter( 'option_ainap_settings', function( $val ) use ( $candidate_model ) {
                if ( is_array( $val ) ) {
                    $val['gemini_model'] = $candidate_model;
                }
                return $val;
            } );

            // Retry Loop for temporary failures
            $max_retries = 2;
            for ( $attempt = 0; $attempt <= $max_retries; $attempt++ ) {
                if ( $attempt > 0 ) {
                    \AINAP\Includes\Logger::log( "Retry attempt {$attempt} for model {$candidate_model} [Trace: {$trace_id}]", 'info', $trace_id );
                    sleep( 2 * $attempt ); // Exponential-ish backoff
                }

                $response = Gemini_Client::request( $payload, $trace_id, $candidate_model, $article_id, $attempt );

                if ( ! is_wp_error( $response ) ) {
                    $success = true;
                    $working_model = $candidate_model;
                    break 2; // Success! Exit both loops.
                }

                $code = intval( $response->get_error_data()['http_code'] ?? 0 );
                
                // If 404 / NOT_FOUND (Model deprecated/discontinued), mark unavailable and switch immediately
                if ( $code === 404 || $response->get_error_code() === 'gemini_model_deprecated' ) {
                    Model_Registry::mark_unavailable( $candidate_model, 'HTTP 404 / Model unavailable' );
                    $fallback_model = Model_Registry::get_fallback_model( $candidate_model );
                    \AINAP\Includes\Logger::log( "[MODEL] Switching to {$fallback_model} [Trace: {$trace_id}]", 'info', $trace_id );
                    break; // Break retry loop, continue to next model
                }

                // If it's a 429, we don't retry the SAME model, we switch to the NEXT model immediately
                if ( $code === 429 ) {
                    \AINAP\Includes\Logger::log( "Model {$candidate_model} returned 429. Rotating to next model. [Trace: {$trace_id}]", 'warning', $trace_id );
                    break; // Break retry loop, continue to next candidate_model
                }

                // If it's not a retryable error (like 400 Bad Request), don't retry
                if ( $code > 0 && $code < 500 && $code !== 429 ) {
                    break;
                }
            }
        }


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

        $body = wp_remote_retrieve_body( $response );
        $code = wp_remote_retrieve_response_code( $response );

        \AINAP\Includes\Logger::log(sprintf("CHECKPOINT [class-gemini-translator.php] Before response parsing [Trace: %s] | Elapsed: %.4fs", $trace_id, microtime(true) - $__start_time), 'audit', $trace_id);
        $data = json_decode( $body, true );
        
        // Extract content from response
        if ( ! isset( $data['candidates'][0]['content']['parts'][0]['text'] ) ) {
            \AINAP\Includes\Logger::log("EXIT:\nMethod: rewrite_article\nDuration: " . (microtime(true) - $__start_time) . "s", 'audit', $trace_id);
        return new \WP_Error( 'gemini_empty_response', __( 'Invalid or empty content structure returned from Gemini API.', 'ai-news-auto-publisher' ) );
        }

        $text_output = trim( $data['candidates'][0]['content']['parts'][0]['text'] );
        $parsed_json = self::robust_json_decode( $text_output );
        \AINAP\Includes\Logger::log(sprintf("CHECKPOINT [class-gemini-translator.php] After response parsing [Trace: %s] | Elapsed: %.4fs", $trace_id, microtime(true) - $__start_time), 'audit', $trace_id);

        if ( ! $parsed_json || ! isset( $parsed_json['title'] ) || ! isset( $parsed_json['summary'] ) ) {
            // Fallback: If JSON parsing failed, try to construct a simple payload or return error
            \AINAP\Includes\Logger::log("EXIT:\nMethod: rewrite_article\nDuration: " . (microtime(true) - $__start_time) . "s", 'audit', $trace_id);
        return new \WP_Error( 'gemini_json_corrupted', __( 'The Gemini API did not return standard structured JSON format.', 'ai-news-auto-publisher' ) );
        }

        $latency = microtime( true ) - $latency_start;
        Logger::log( sprintf( 'Gemini Rewrite Success [Trace: %s] | HTTP: 200 | Model: %s | Latency: %.4fs | Validation: PASSED (Valid Title & Summary JSON structure)', $trace_id, $working_model, $latency ), 'success', $trace_id );

        $event_status = isset( $parsed_json['event_status'] ) ? strtoupper( sanitize_text_field( $parsed_json['event_status'] ) ) : 'CURRENT_EVENT';
        $allowed_statuses = [ 'CURRENT_EVENT', 'ONGOING_EVENT', 'HISTORICAL_REFERENCE_ONLY', 'ARCHIVAL_NEWS', 'UNKNOWN' ];
        if ( ! in_array( $event_status, $allowed_statuses, true ) ) {
            $event_status = 'CURRENT_EVENT';
        }

        $is_historical = isset( $parsed_json['is_historical'] ) ? (bool) $parsed_json['is_historical'] : false;
        if ( $event_status !== 'ARCHIVAL_NEWS' ) {
            $is_historical = false; // Only ARCHIVAL_NEWS can be marked as historical
        }

        // Return processed parameters
        \AINAP\Includes\Logger::log("EXIT:\nMethod: rewrite_article\nDuration: " . (microtime(true) - $__start_time) . "s", 'audit', $trace_id);
        return [
            'title'               => sanitize_text_field( $parsed_json['title'] ),
            'summary'             => wp_kses_post( $parsed_json['summary'] ),
            'focus_keyword'       => isset( $parsed_json['focus_keyword'] ) ? sanitize_text_field( $parsed_json['focus_keyword'] ) : '',
            'meta_description'    => isset( $parsed_json['meta_description'] ) ? sanitize_text_field( $parsed_json['meta_description'] ) : '',
            'categories'          => isset( $parsed_json['categories'] ) && is_array( $parsed_json['categories'] ) ? array_map( 'sanitize_text_field', $parsed_json['categories'] ) : [ 'General' ],
            'tags'                => isset( $parsed_json['tags'] ) && is_array( $parsed_json['tags'] ) ? array_map( 'sanitize_text_field', $parsed_json['tags'] ) : [],
            'event_status'        => $event_status,
            'event_status_reason' => isset( $parsed_json['event_status_reason'] ) ? sanitize_text_field( $parsed_json['event_status_reason'] ) : '',
            'is_historical'       => $is_historical,
            'gemini_model'        => $working_model,
        ];
    
        } catch ( \Throwable $e ) {
            $msg = sprintf(
                "FATAL CATCH IN rewrite_article [Trace: %s]: %s in %s:%d",
                $trace_id,
                $e->getMessage(),
                $e->getFile(),
                $e->getLine()
            );
            \AINAP\Includes\Logger::log( $msg, 'error', $trace_id );
            return new \WP_Error(
                'translator_fatal_error',
                sprintf( 'Fatal Exception in rewrite_article: %s in %s:%d', $e->getMessage(), basename( $e->getFile() ), $e->getLine() )
            );
        }
    }

    /**
     * Determines if a response or WP_Error is a retryable temporary network/server failure.
     */
    private static function is_retryable_error( $response ) {
        if ( \is_wp_error( $response ) ) {
            $error_message = strtolower( $response->get_error_message() );
            // Retry only on: cURL error 28, connection timeout, DNS/network temporary failure
            if ( strpos( $error_message, 'curl error 28' ) !== false ||
                 strpos( $error_message, 'timeout' ) !== false ||
                 strpos( $error_message, 'timed out' ) !== false ||
                 strpos( $error_message, 'resolve' ) !== false ||
                 strpos( $error_message, 'dns' ) !== false ||
                 strpos( $error_message, 'connect' ) !== false ) {
                return true;
            }
            return false;
        }

        $code = wp_remote_retrieve_response_code( $response );
        // Retry only on: HTTP 502, 503, 504
        if ( $code === 502 || $code === 503 || $code === 504 ) {
            return true;
        }

        return false;
    }

    /**
     * Robustly decode JSON output from Gemini, stripping markdown blocks if present
     */
    private static function robust_json_decode( $text ) {
        $text = trim( $text );
        
        // Strip Markdown code block wrappers
        if ( strpos( $text, '```' ) === 0 ) {
            $text = preg_replace( '/^```(?:json)?/i', '', $text );
            $text = preg_replace( '/```$/', '', $text );
            $text = trim( $text );
        }
        
        $decoded = json_decode( $text, true );
        if ( is_array( $decoded ) && isset( $decoded['title'] ) && isset( $decoded['summary'] ) ) {
            return $decoded;
        }
        
        // Regex fallback
        $result = [];
        if ( preg_match( '/"title"\s*:\s*"([\s\S]*?)"(?=\s*(?:,|\n|\r|\}))/i', $text, $matches ) ) {
            $result['title'] = str_replace( [ '\\"', '\\n' ], [ '"', "\n" ], $matches[1] );
        }
        if ( preg_match( '/"summary"\s*:\s*"([\s\S]*?)"(?=\s*(?:,|\n|\r|\}))/i', $text, $matches ) ) {
            $result['summary'] = str_replace( [ '\\"', '\\n' ], [ '"', "\n" ], $matches[1] );
        }
        if ( preg_match( '/"focus_keyword"\s*:\s*"([\s\S]*?)"(?=\s*(?:,|\n|\r|\}))/i', $text, $matches ) ) {
            $result['focus_keyword'] = str_replace( [ '\\"', '\\n' ], [ '"', "\n" ], $matches[1] );
        }
        if ( preg_match( '/"meta_description"\s*:\s*"([\s\S]*?)"(?=\s*(?:,|\n|\r|\}))/i', $text, $matches ) ) {
            $result['meta_description'] = str_replace( [ '\\"', '\\n' ], [ '"', "\n" ], $matches[1] );
        }
        
        if ( preg_match( '/"categories"\s*:\s*\[([\s\S]*?)\]/i', $text, $matches ) ) {
            $items_str = $matches[1];
            preg_match_all( '/["\']([^"\']+)/', $items_str, $item_matches );
            $result['categories'] = ! empty( $item_matches[1] ) ? $item_matches[1] : [];
        }
        
        if ( preg_match( '/"tags"\s*:\s*\[([\s\S]*?)\]/i', $text, $matches ) ) {
            $items_str = $matches[1];
            preg_match_all( '/["\']([^"\']+)/', $items_str, $item_matches );
            $result['tags'] = ! empty( $item_matches[1] ) ? $item_matches[1] : [];
        }
        
        if ( preg_match( '/"event_status"\s*:\s*"([A-Z_]+)"/i', $text, $matches ) ) {
            $result['event_status'] = strtoupper( trim( $matches[1] ) );
        }
        if ( preg_match( '/"event_status_reason"\s*:\s*"([\s\S]*?)"(?=\s*(?:,|\n|\r|\}))/i', $text, $matches ) ) {
            $result['event_status_reason'] = str_replace( [ '\\"', '\\n' ], [ '"', "\n" ], $matches[1] );
        }
        if ( preg_match( '/"is_historical"\s*:\s*(true|false)/i', $text, $matches ) ) {
            $result['is_historical'] = ( strtolower( $matches[1] ) === 'true' );
        }
        
        if ( ! empty( $result['title'] ) && ! empty( $result['summary'] ) ) {
            return $result;
        }
        
        \AINAP\Includes\Logger::log("EXIT:\nMethod: rewrite_article\nDuration: " . (microtime(true) - $__start_time) . "s", 'audit', $trace_id);
        return null;
    }
}
