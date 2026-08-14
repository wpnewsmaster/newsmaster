<?php
$content = file_get_contents('old_gemini_client.php');

$start_str = '$candidate_keys = [];';
$end_str = 'return new \WP_Error(\'missing_api_key\', \'No active API keys found.\');
        }';

$pos_start = strpos($content, $start_str);
$pos_end = strpos($content, $end_str);

if ($pos_start !== false && $pos_end !== false) {
    $pos_end += strlen($end_str);
    $replacement = '
        $settings = get_option(\'ainap_settings\', []);
        $api_key = isset( $settings[\'api_key\'] ) ? trim( $settings[\'api_key\'] ) : \'\';
        if ( empty( $api_key ) && defined( \'AINAP_GEMINI_API_KEY\' ) && ! empty( AINAP_GEMINI_API_KEY ) ) {
            $api_key = trim( AINAP_GEMINI_API_KEY );
        }
        if ( empty( $api_key ) ) {
            return new \WP_Error(\'missing_api_key\', \'No active API keys found.\');
        }
        $key_id = md5($api_key);
        $candidate_keys = [ [\'id\' => $key_id, \'key\' => $api_key] ];
';
    $content = substr_replace($content, $replacement, $pos_start, $pos_end - $pos_start);
    file_put_contents('stable-plugin/includes/class-gemini-client.php', $content);
    echo "Replaced successfully\n";
} else {
    echo "Strings not found\n";
}
