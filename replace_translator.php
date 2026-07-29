<?php
$file = '/app/applet/wp-content/plugins/ai-news-auto-publisher/includes/class-gemini-translator.php';
$content = file_get_contents($file);

$start_pattern = '// Retrieve selected Gemini model from settings';
$end_pattern = 'if ( is_wp_error( $response ) ) {';

$start_pos = strpos($content, $start_pattern);
$end_pos = strpos($content, $end_pattern, $start_pos);

if ($start_pos !== false && $end_pos !== false) {
    $new_content = substr($content, 0, $start_pos);
    $new_content .= '// Gemini API call through Client' . "\n";
    $new_content .= '         = [' . "\n";
    $new_content .= '            "contents" => [' . "\n";
    $new_content .= '                [' . "\n";
    $new_content .= '                    "parts" => [' . "\n";
    $new_content .= '                        [' . "\n";
    $new_content .= '                            "text" => ' . "\n";
    $new_content .= '                        ]' . "\n";
    $new_content .= '                    ]' . "\n";
    $new_content .= '                ]' . "\n";
    $new_content .= '            ]' . "\n";
    $new_content .= '        ];' . "\n";
    $new_content .= '         = \AINAP\Includes\Gemini_Client::request(, );' . "\n";
    $new_content .= '         = \is_wp_error() ? 0 : \wp_remote_retrieve_response_code();' . "\n";
    $new_content .= '         = \is_wp_error() ? "" : \wp_remote_retrieve_body();' . "\n";
    $new_content .= '         = (!\is_wp_error() &&  === 200);' . "\n";
    $new_content .= '         = \AINAP\Includes\Gemini_Client::get_model();' . "\n";
    $new_content .= "\n" . '        if ( \is_wp_error(  ) ) {';
    $new_content .= substr($content, $end_pos + strlen($end_pattern));
    
    file_put_contents($file, $new_content);
    echo "File updated successfully.";
} else {
    echo "Patterns not found.";
}
