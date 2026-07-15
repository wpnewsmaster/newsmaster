<?php
$file = __DIR__ . '/extracted_plugin_local/wp-newsmaster/includes/class-gemini-translator.php';
$content = file_get_contents($file);

$search = "                if ( \\is_wp_error( \$response ) ) {
                    \$last_error_message = \$response->get_error_message();
                    continue;
                }

                \$code = wp_remote_retrieve_response_code( \$response );
                \$body = wp_remote_retrieve_body( \$response );

                if ( \$code === 200 ) {
                    \$success = true;
                    break 2; // Found working model and version combination!
                }";

$replace = "                if ( \\is_wp_error( \$response ) ) {
                    \$last_error_message = \$response->get_error_message();
                    continue;
                }

                \$code = wp_remote_retrieve_response_code( \$response );
                \$body = wp_remote_retrieve_body( \$response );

                if ( \$code === 429 ) {
                    // FIX: Quota Exceeded. Wait and retry once.
                    sleep(3);
                    \$response = \\wp_remote_post( \$url, [
                        'timeout'   => 45,
                        'sslverify' => false,
                        'headers'   => [ 'Content-Type' => 'application/json' ],
                        'body'      => wp_json_encode( \$payload )
                    ] );
                    if ( !\\is_wp_error( \$response ) ) {
                        \$code = wp_remote_retrieve_response_code( \$response );
                        \$body = wp_remote_retrieve_body( \$response );
                    }
                }

                if ( \$code === 200 ) {
                    \$success = true;
                    break 2; // Found working model and version combination!
                }
                
                // FIX: Add small delay to prevent rapid quota depletion across loops
                usleep(500000);";

$content = str_replace($search, $replace, $content);
file_put_contents($file, $content);
echo "Patched Gemini Translator with retry logic and delays.\n";
