<?php
namespace AINAP\Includes;

class Gemini_Client {
    public static function get_model() {
         = get_option( 'ainap_settings', [] );
         = isset( ['gemini_model'] ) && ! empty( ['gemini_model'] ) ? trim( ['gemini_model'] ) : 'auto';
         = ['gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-2.0-flash', 'gemini-3.5-flash', 'gemini-3.1-flash-lite'];
        if (  === 'auto' || !in_array(, ) ) {
            return 'gemini-1.5-flash';
        }
        return ;
    }

    public static function request( $payload, $trace_id = 'N/A' ) {
        if ( Quota_Manager::is_blocked() ) {
            return new \WP_Error('quota_blocked', 'Gemini Quota Block Active.');
        }
        
        $model = self::get_model();
        \AINAP\Includes\Logger::log("ACTIVE MODEL = " . $model);
        
        $api_key = get_option('ainap_settings', [])['api_key'] ?? '';
        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key=" . urlencode( $api_key );
        
        $max_attempts = 3;
        for ( $attempt = 1; $attempt <= $max_attempts; $attempt++ ) {
            $response = \wp_remote_post( $url, [
                'timeout'   => 15,
                'sslverify' => false,
                'headers'   => ['Content-Type' => 'application/json'],
                'body'      => wp_json_encode( $payload )
            ] );
            
            $code = \wp_remote_retrieve_response_code( $response );
            if ( $code === 429 ) {
                \AINAP\Includes\Quota_Manager::block_until(60);
                \AINAP\Includes\Logger::log("API 429: Quota Exceeded. Attempt {$attempt}", 'error', $trace_id);
                return new \WP_Error('quota_blocked', 'Gemini Quota Block Active (429).');
            }
            
            if ( ! \is_wp_error( $response ) && $code === 200 ) {
                return $response;
            }
        }
        
        return $response;
    }
}
