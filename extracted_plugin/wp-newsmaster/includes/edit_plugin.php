<?php
$file = '/var/www/html/wp-content/plugins/wp-newsmaster/includes/class-plugin.php';
$content = file_get_contents($file);

$start = '// 3. Dynamic API Translation';
$end = 'return $translated_text;';

$start_pos = strpos($content, $start);
$end_pos = strpos($content, $end, $start_pos) + strlen($end);

$new_code = '// 3. Dynamic API Translation using centralized Gemini_Client
        $prompt = "You are a professional translator. Translate the following short text or phrase from the source website language into the target language. Do not add any explanation, extra text, or formatting. Keep the translation natural and contextually appropriate for a news website UI. Do not translate HTML tags or URLs.\nTarget Language: " . $target_lang . "\nText to translate: " . $text;
        $payload = [
            \'contents\' => [
                [
                    \'parts\' => [
                        [ \'text\' => $prompt ]
                    ]
                ]
            ],
            \'generationConfig\' => [
                \'temperature\'      => 0.1,
                \'maxOutputTokens\'  => 100,
            ]
        ];
        $response = \AINAP\Includes\Gemini_Client::request($payload);
        if ( ! \is_wp_error( $response ) && wp_remote_retrieve_response_code( $response ) === 200 ) {
            $body = wp_remote_retrieve_body( $response );
            $data = json_decode( $body, true );
            if ( isset( $data[\'candidates\'][0][\'content\'][\'parts\'][0][\'text\'] ) ) {
                $translated_text = trim( $data[\'candidates\'][0][\'content\'][\'parts\'][0][\'text\'] );
                $translated_text = preg_replace( \'/^["\']|["\']$/\', \'\', $translated_text );
                set_transient( $cache_key, $translated_text, 30 * DAY_IN_SECONDS );
                return $translated_text;
            }
        }';

$new_content = substr($content, 0, $start_pos) . $new_code . substr($content, $end_pos);

file_put_contents($file, $new_content);
