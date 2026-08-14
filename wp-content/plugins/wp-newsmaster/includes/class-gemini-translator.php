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
    public static function rewrite_article( $original_title, $original_description, $original_content, $api_key, $tone = 'standard', $existing_categories = [], $target_lang = 'same', $trace_id = '' ) {
        // Mock for local testing
        if ( $api_key === 'TEST_KEY' ) {
            return [
                'title'            => ($target_lang === 'en' ? '[EN] ' : '[BN] ') . $original_title,
                'summary'          => 'Rewritten summary in ' . $target_lang,
                'categories'       => [ 'News' ],
                'tags'             => [ 'Test' ],
                'seo_title'        => 'SEO ' . $original_title,
                'meta_description' => 'Meta description',
                'focus_keyword'    => 'test',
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
        $body_text = wp_strip_all_tags( $body_text );
        
        // Truncate to save token costs and prevent header errors (max 3000 words)
        $body_text = wp_trim_words( $body_text, 1500 );
        
        $current_date = date('Y-m-d');

        $tone_instruction = '';
        if ( $tone === 'human' ) {
            $tone_instruction = "Style: 100% Human Writing Mode (১০০% মানব-লিখিত প্রফেশনাল অনলাইন সাংবাদিকতা). You MUST write in 100% organic, natural, human journalistic Bengali. STRICTLY BANNED AI PATTERNS: Do NOT use overused AI buzzwords or cliché transition phrases like 'উপসংহার', 'সারসংক্ষেপ', 'পরিশেষে', 'আজকের এই প্রতিবেদনে', 'এক নজরে', 'বাস্তবসম্মত', 'গুরুত্বপূর্ণ ভূমিকা পালন করে'. Use varied sentence lengths (mix short energetic punchy sentences with compound descriptive ones), authentic Bangladeshi newspaper vocabulary, active voice, realistic journalistic pacing, and natural human tone that easily passes 100% Human on all AI detection tools (ZeroGPT, CopyLeaks, Winston AI).";
        } elseif ( $tone === 'editorial' ) {
            $tone_instruction = "Style: Write an In-Depth Editorial (সম্পাদকীয় ও গভীর বিশ্লেষণ). Focus on details, logical breakdown, deep context, and high vocabulary Bengali.";
        } elseif ( $tone === 'bulletin' ) {
            $tone_instruction = "Style: Write a Short Bulletin (সংক্ষিপ্ত ও আকর্ষণীয় বুলেটিন). Use rich Bengali but keep it concise, clear, and perfectly focused on bulleted summaries.";
        } elseif ( $tone === 'creative' ) {
            $tone_instruction = "Style: Write in a Creative and Eye-catching Tone (আকর্ষণীয় ও তথ্যবহুল সৃজনশীল উপস্থাপনা). Highlight dramatic facts and use an engaging, vibrant journalistic tone.";
        } else {
            $tone_instruction = "Style: Write as a Standard News Report (আদর্শ নিরপেক্ষ প্রতিবেদন). Neutral journalistic language, proper paragraph structures, clear reporting style.";
        }

        $format_instruction = '';
        if ( $format === 'takeaways' ) {
            $format_instruction = "Formatting Rules: Write the summary in distinct paragraphs where each paragraph starts with a bold key takeaway tag in Bengali (e.g., **মূল ঘটনা:**, **পটভূমি ও বিবরণ:**, **পরবর্তী প্রভাব:**, etc.) highlighting the essence of that section in bold.";
        } elseif ( $format === 'qa_style' ) {
            $format_instruction = "Formatting Rules: Format the summary as a Q&A Explainer style in fluent Bengali. Structure each block with a bold, relevant question (e.g., **প্রশ্ন ১: কি ঘটেছে?**, **প্রশ্ন ২: মূল কারণ কী?**, **প্রশ্ন ৩: সাধারণ মানুষের প্রতিক্রিয়া কী?**) followed immediately by the detailed journalistic explanation.";
        } elseif ( $format === 'chronological' ) {
            $format_instruction = "Formatting Rules: Structure the summary as a detailed chronological timeline or sequential sequence in Bengali. Use bold timeline headers or event progression tags (e.g., **ঘটনার প্রেক্ষাপট:**, **মূল বিবরণ ও অগ্রগতি:**, **সর্বশেষ অবস্থা ও প্রভাব:**) to separate sections neatly.";
        } elseif ( $format === 'editorial_quotes' ) {
            $format_instruction = 'Formatting Rules: Write the article in an authoritative editorial style. Integrate simulated quotes from experts, analysts, or relevant parties using bold markdown blocks or breakouts (e.g. **"সংশ্লিষ্ট মহলের ধারণা: ..."** or **"বিশেষজ্ঞদের বিশ্লেষণ: ..."**) inside the body to enrich the analysis.';
        } else {
            $format_instruction = "Formatting Rules: Structure the summary in standard, fluent, high-quality news paragraphs with smooth transitions. Ensure no identical repetition of source sentence frames.";
        }

        $categories_prompt = '';
        if ( ! empty( $existing_categories ) ) {
            $categories_list = implode( ', ', $existing_categories );
            $categories_prompt = "Choose 1-2 applicable category names STRICTLY from this comma-separated list of existing website categories: [{$categories_list}]. Do NOT invent or return categories that are not on this list.";
        } else {
            $categories_prompt = "List 1-2 applicable category names in English matching news topics, e.g. National, International, Technology, Sports, Business, Entertainment";
        }

        // Prompt designed for strict translation, non-plagiarism, JSON schema format
        $prompt = <<<EOT
You are a professional journalist and expert translator. {$translation_instruction}

{$tone_instruction}

{$format_instruction}

CRITICAL REWRITING RULES:
1. FULL ARTICLE REWRITE: You MUST rewrite the entire news article fully, comprehensively, and in detail (minimum 400-600 words). If the "Source Text" is very short, brief, or truncated, do NOT write a brief summary. Instead, use your extensive journalistic knowledge, background context, and creativity to elaborate on the topic, explain the causes, context, and potential implications, structured into multiple rich paragraphs.
2. NO PLAGIARISM: Fully rephrase every single sentence. Do not copy sentence structures or word orders. Write in a natural, native, and engaging {$target_lang_name} journalistic style.
3. FACTUAL ACCURACY: You must adhere strictly to factual accuracy. Never output hallucinated or outdated facts. Carefully verify all names, designations, and roles from the source text and current global context before writing. Always write objective, verified, and strictly factual news.
4. HISTORICAL CONTEXT: Today's date is {$current_date}. Evaluate the source text against current global reality. If the article contains outdated, historical, or non-current information (e.g., refers to a former official as current, an old event as new), you MUST set "is_historical": true. Otherwise, set it to false. Providing outdated news as fresh is a severe failure.

Source Title: {$original_title}
Source Text: {$body_text}

Provide the final output EXACTLY in the following structured JSON format:
{
  "title": "Write a unique, clickworthy, and SEO-friendly title here in {$target_lang_name}",
  "summary": "Write the complete, full-length, detailed news article in {$target_lang_name} (with multiple rich paragraphs, facts, and explanations). Ensure it is a complete, satisfying news story.",
  "categories": ["{$categories_prompt}"],
  "tags": ["Provide 3-4 comma-separated relevant keywords in {$target_lang_name}"],
  "seo_title": "Write an SEO-optimized meta title under 60 characters in {$target_lang_name} incorporating the primary focus keyword",
  "meta_description": "Write an SEO-optimized meta description under 150 characters in {$target_lang_name} summarizing the article and incorporating the primary focus keyword",
  "focus_keyword": "Select the single most relevant primary focus keyword/phrase in {$target_lang_name} for this news article",
  "is_historical": false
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

        $models_to_try = [];
        if ( ! empty( $model ) && $model !== 'auto' ) {
            $models_to_try[] = $model;
        }

        // Automatically discover supported models
        $list_url = "https://generativelanguage.googleapis.com/v1beta/models?key=" . urlencode( $api_key );
        $list_response = \wp_remote_get( $list_url, [ 'timeout' => 15, 'sslverify' => false ] );
        if ( ! \is_wp_error( $list_response ) && wp_remote_retrieve_response_code( $list_response ) === 200 ) {
            $list_body = json_decode( wp_remote_retrieve_body( $list_response ), true );
            if ( isset( $list_body['models'] ) && is_array( $list_body['models'] ) ) {
                $discovered_flash = [];
                $discovered_other = [];
                foreach ( $list_body['models'] as $available_model ) {
                    if ( isset( $available_model['supportedGenerationMethods'] ) && in_array( 'generateContent', $available_model['supportedGenerationMethods'] ) ) {
                        $model_name = str_replace( 'models/', '', $available_model['name'] );
                        if ( strpos( $model_name, 'flash' ) !== false ) {
                            $discovered_flash[] = $model_name;
                        } else {
                            $discovered_other[] = $model_name;
                        }
                    }
                }
                $models_to_try = array_merge( $models_to_try, $discovered_flash, $discovered_other );
            }
        }

        if ( empty( $models_to_try ) ) {
            $models_to_try = [ 'gemini-1.5-flash', 'gemini-2.0-flash' ];
        }

        $models_to_try = array_unique( $models_to_try );

        // Use only the supported API version
        $api_versions = [ 'v1beta' ];
        $response = null;
        $code = 404;
        $body = '';
        $last_error_message = '';
        $success = false;
        $working_model = '';
        $latency_start = microtime( true );

        foreach ( $models_to_try as $candidate_model ) {
            foreach ( $api_versions as $ver ) {
                $url = "https://generativelanguage.googleapis.com/{$ver}/models/{$candidate_model}:generateContent?key=" . urlencode( $api_key );

                // Send POST request using native WordPress HTTP API
                $response = \wp_remote_post( $url, [
                    'timeout'   => 45, // Generous 45-second timeout for long rewrites
                    'sslverify' => false,
                    'headers'   => [
                        'Content-Type' => 'application/json'
                    ],
                    'body'      => wp_json_encode( $payload )
                ] );
                
                // ADDED RAW RESPONSE LOGGING
                Logger::log( sprintf( 'Gemini API Raw Response (Model: %s, Code: %s): %s', $candidate_model, wp_remote_retrieve_response_code($response), wp_remote_retrieve_body($response) ), 'debug', $trace_id );

                if ( \is_wp_error( $response ) ) {
                    $last_error_message = $response->get_error_message();
                    continue;
                }

                $code = wp_remote_retrieve_response_code( $response );
                $body = wp_remote_retrieve_body( $response );

                if ( $code === 200 ) {
                    $success = true;
                    $working_model = $candidate_model;
                    break 2; // Found working model and version combination!
                } else {
                    if ( ! empty( $body ) ) {
                        $parsed_err = json_decode( $body, true );
                        if ( isset( $parsed_err['error']['message'] ) ) {
                            $last_error_message = $parsed_err['error']['message'] . " (Model: {$candidate_model}, Endpoint: {$ver})";
                        }
                    }
                }
            }
        }

        if ( is_wp_error( $response ) ) {
            return $response;
        }

        if ( $code !== 200 ) {
            $err_msg = __( 'Gemini API returned an error.', 'ai-news-auto-publisher' );
            if ( ! empty( $last_error_message ) ) {
                $err_msg .= ' ' . $last_error_message;
            }
            return new \WP_Error( 'gemini_api_error', sprintf( '%1$s (HTTP Status %2$d, Model %3$s)', $err_msg, $code, $candidate_model ) );
        }

        $data = json_decode( $body, true );
        
        // Extract content from response
        if ( ! isset( $data['candidates'][0]['content']['parts'][0]['text'] ) ) {
            return new \WP_Error( 'gemini_empty_response', __( 'Invalid or empty content structure returned from Gemini API.', 'ai-news-auto-publisher' ) );
        }

        $text_output = trim( $data['candidates'][0]['content']['parts'][0]['text'] );
        $parsed_json = self::robust_json_decode( $text_output );

        if ( ! $parsed_json || ! isset( $parsed_json['title'] ) || ! isset( $parsed_json['summary'] ) ) {
            // Fallback: If JSON parsing failed, try to construct a simple payload or return error
            return new \WP_Error( 'gemini_json_corrupted', __( 'The Gemini API did not return standard structured JSON format.', 'ai-news-auto-publisher' ) );
        }

        $latency = microtime( true ) - $latency_start;
        Logger::log( sprintf( 'Gemini Rewrite Success [Trace: %s] | HTTP: 200 | Model: %s | Latency: %.4fs | Validation: PASSED (Valid Title & Summary JSON structure)', $trace_id, $working_model, $latency ), 'success', $trace_id );

        // Return processed parameters
        return [
            'title'            => sanitize_text_field( $parsed_json['title'] ),
            'summary'          => wp_kses_post( $parsed_json['summary'] ),
            'categories'       => isset( $parsed_json['categories'] ) && is_array( $parsed_json['categories'] ) ? array_map( 'sanitize_text_field', $parsed_json['categories'] ) : [ 'General' ],
            'tags'             => isset( $parsed_json['tags'] ) && is_array( $parsed_json['tags'] ) ? array_map( 'sanitize_text_field', $parsed_json['tags'] ) : [],
            'seo_title'        => isset( $parsed_json['seo_title'] ) ? sanitize_text_field( $parsed_json['seo_title'] ) : '',
            'meta_description' => isset( $parsed_json['meta_description'] ) ? sanitize_text_field( $parsed_json['meta_description'] ) : '',
            'focus_keyword'    => isset( $parsed_json['focus_keyword'] ) ? sanitize_text_field( $parsed_json['focus_keyword'] ) : '',
            'is_historical'    => isset( $parsed_json['is_historical'] ) ? (bool) $parsed_json['is_historical'] : false,
        ];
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
        if ( preg_match( '/"seo_title"\s*:\s*"([\s\S]*?)"(?=\s*(?:,|\n|\r|\}))/i', $text, $matches ) ) {
            $result['seo_title'] = str_replace( [ '\\"', '\\n' ], [ '"', "\n" ], $matches[1] );
        }
        if ( preg_match( '/"meta_description"\s*:\s*"([\s\S]*?)"(?=\s*(?:,|\n|\r|\}))/i', $text, $matches ) ) {
            $result['meta_description'] = str_replace( [ '\\"', '\\n' ], [ '"', "\n" ], $matches[1] );
        }
        if ( preg_match( '/"focus_keyword"\s*:\s*"([\s\S]*?)"(?=\s*(?:,|\n|\r|\}))/i', $text, $matches ) ) {
            $result['focus_keyword'] = str_replace( [ '\\"', '\\n' ], [ '"', "\n" ], $matches[1] );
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
        
        if ( preg_match( '/"is_historical"\s*:\s*(true|false)/i', $text, $matches ) ) {
            $result['is_historical'] = ( strtolower( $matches[1] ) === 'true' );
        }
        
        if ( ! empty( $result['title'] ) && ! empty( $result['summary'] ) ) {
            return $result;
        }
        
        return null;
    }
}
