<?php
namespace AINAP\Includes;
if ( ! defined( 'ABSPATH' ) ) exit;

class License_Manager {
    private static $key_option    = 'ainap_license_key';
    private static $status_option = 'ainap_license_status';
    private static $data_option   = 'ainap_license_data';

    public static function is_activated() {
        $key = self::get_license_key();
        if ( empty( $key ) ) {
            return false;
        }
        $status = get_option( self::$status_option );
        if ( $status === 'active' ) {
            if ( class_exists( 'AINAP\Includes\Logger' ) ) {
                \AINAP\Includes\Logger::log( 'is_activated: status is active', 'debug' );
            }
        }
        return $status === 'active';
    }

    public static function get_license_key() {
        return get_option( self::$key_option, '' );
    }

    public static function get_license_data() {
        $default = [
            'type'            => 'Free Demo (Inactive)',
            'email'           => '',
            'active_date'     => '',
            'expiry'          => '',
            'domain'          => '',
            'published_count' => 0,
            'publish_limit'   => 0,
            'history'         => []
        ];
        $stored = get_option( self::$data_option, [] );
        return array_merge( $default, is_array( $stored ) ? $stored : [] );
    }

    public static function can_publish() {
        if ( ! self::is_activated() ) return false;
        $data = self::get_license_data();
        if ( strpos( $data['type'], 'Trial' ) === false ) return true;
        return $data['published_count'] < $data['publish_limit'];
    }

    public static function get_remaining_trial_articles() {
        $data = self::get_license_data();
        if ( strpos( $data['type'], 'Trial' ) === false ) return 999999;
        return max( 0, $data['publish_limit'] - $data['published_count'] );
    }

    public static function increment_published_count() {
        $data = self::get_license_data();
        if ( strpos( $data['type'], 'Trial' ) !== false ) {
            $key = self::get_license_key();
            $server_url = untrailingslashit( get_option( 'ainap_update_server', AINAP_UPDATE_SERVER_URL ) );
            $response = wp_remote_post( $server_url . '/api/simulator/increment-quota', [
                'sslverify' => false,
                'headers' => [ 'Content-Type' => 'application/json' ],
                'body'    => wp_json_encode( [ 'license_key' => $key, 'domain' => parse_url( site_url(), PHP_URL_HOST ) ] )
            ] );
            if ( ! is_wp_error( $response ) ) {
                $result = json_decode( wp_remote_retrieve_body( $response ), true );
                if ( isset( $result['published_count'] ) ) {
                    $data['published_count'] = $result['published_count'];
                    update_option( self::$data_option, $data );
                }
            }
        }
    }

    public static function activate( $key, $email = '' ) {
        $key = strtoupper( trim( $key ) );
        $server_url = untrailingslashit( get_option( 'ainap_update_server', AINAP_UPDATE_SERVER_URL ) );
        
        $response = wp_remote_post( $server_url . '/api/simulator/activate-license', [
            'timeout' => 20,
            'sslverify' => false,
            'headers' => [ 'Content-Type' => 'application/json' ],
            'body'    => wp_json_encode( [
                'license_key' => $key,
                'license_email' => $email,
                'domain' => parse_url( site_url(), PHP_URL_HOST ),
                'site_url' => site_url()
            ] )
        ] );

        if ( is_wp_error( $response ) ) {
            return [ 
                'success' => false, 
                'message' => $response->get_error_message()
            ];
        }

        $body = wp_remote_retrieve_body( $response );
        $code = wp_remote_retrieve_response_code( $response );
        $result = json_decode( $body, true );
        
        if ( ! isset( $result['success'] ) || ! $result['success'] ) {
            $error = isset($result['error']) ? $result['error'] : '';
            if ( empty( $error ) ) {
                if ( $code !== 200 ) {
                    $error = 'Activation failed. Server returned HTTP status ' . $code . '. Response body: ' . substr( strip_tags( $body ), 0, 300 );
                } else {
                    $error = 'Activation failed. Invalid response format. Response body: ' . substr( strip_tags( $body ), 0, 300 );
                }
            }
            return [ 
                'success' => false, 
                'message' => $error
            ];
        }

        $settings = $result['settings'];
        $license_data = [
            'type' => $settings['license_type'],
            'email' => $settings['license_email'],
            'active_date' => current_time( 'Y-m-d H:i:s' ),
            'expiry' => $settings['license_expiry'],
            'domain' => parse_url( site_url(), PHP_URL_HOST ),
            'published_count' => $settings['published_count'],
            'publish_limit' => $settings['publish_limit'],
            'history' => [ [ 'timestamp' => current_time( 'Y-m-d H:i:s' ), 'action' => 'activated' ] ]
        ];

        update_option( self::$key_option, $key );
        update_option( self::$status_option, 'active' );
        update_option( self::$data_option, $license_data );
        return [ 'success' => true, 'message' => esc_html__( 'License activated successfully! You now have full access to all premium features.', 'ai-news-auto-publisher' ) ];
    }

    public static function deactivate() {
        $key = self::get_license_key();
        $server_url = untrailingslashit( get_option( 'ainap_update_server', AINAP_UPDATE_SERVER_URL ) );
        
        // Always attempt API deactivation as best effort
        $response = wp_remote_post( $server_url . '/api/simulator/deactivate-license', [
            'timeout'   => 20,
            'sslverify' => false,
            'headers'   => [ 'Content-Type' => 'application/json' ],
            'body'      => wp_json_encode( [ 
                'license_key' => $key, 
                'domain' => parse_url( site_url(), PHP_URL_HOST ) 
            ] )
        ] );

        // Debug log
        if ( class_exists( 'AINAP\Includes\Logger' ) ) {
            \AINAP\Includes\Logger::log( 'Deactivate Request to: ' . $server_url . ' | Body: ' . wp_json_encode( [ 'license_key' => $key, 'domain' => parse_url( site_url(), PHP_URL_HOST ) ] ), 'debug' );
            \AINAP\Includes\Logger::log( 'Deactivate Response: ' . print_r( $response, true ), 'debug' );
        }

        if ( is_wp_error( $response ) ) {
            $error_message = $response->get_error_message();
            if ( class_exists( 'AINAP\Includes\Logger' ) ) {
                \AINAP\Includes\Logger::log( 'Deactivate Error (WP Error): ' . $error_message, 'error' );
            }
            return [ 
                'success' => false, 
                'message' => sprintf( esc_html__( 'Deactivation failed: %s', 'ai-news-auto-publisher' ), $error_message )
            ];
        }

        $body = wp_remote_retrieve_body( $response );
        $result = json_decode( $body, true );
        
        if ( class_exists( 'AINAP\Includes\Logger' ) ) {
            \AINAP\Includes\Logger::log( 'Deactivate Response: ' . $body, 'debug' );
        }
        
        if ( null === $result ) {
            $error = 'Failed to decode API response. Raw response: ' . $body;
            if ( class_exists( 'AINAP\Includes\Logger' ) ) {
                \AINAP\Includes\Logger::log( 'Deactivate JSON Error: ' . $error, 'error' );
            }
            return [ 
                'success' => false, 
                'message' => esc_html__( 'Deactivation failed: Server responded with unparsable data.', 'ai-news-auto-publisher' )
            ];
        }
        
        if ( ! isset( $result['success'] ) || ! $result['success'] ) {
            $error = isset($result['error']) ? $result['error'] : 'Deactivation failed.';
            if ( class_exists( 'AINAP\Includes\Logger' ) ) {
                \AINAP\Includes\Logger::log( 'Deactivate Server Error: ' . $error, 'error' );
            }
            return [ 
                'success' => false, 
                'message' => sprintf( esc_html__( 'Deactivation failed: %s', 'ai-news-auto-publisher' ), $error )
            ];
        }

        // ONLY delete the local license options after server confirms success
        delete_option( self::$key_option );
        delete_option( self::$status_option );
        delete_option( self::$data_option );

        return [ 'success' => true, 'message' => esc_html__( 'License deactivated successfully. You can now use this key on another domain.', 'ai-news-auto-publisher' ) ];
    }

    /**
     * Map technical errors to user-friendly messages
     */
    private static function get_friendly_error( $error ) {
        // Log technical error for admin audit
        if ( class_exists( 'AINAP\Includes\Logger' ) ) {
            \AINAP\Includes\Logger::log( 'Licensing Error: ' . $error, 'error' );
        }

        if ( stripos( $error, 'connect' ) !== false || stripos( $error, 'cURL error 7' ) !== false || stripos( $error, 'localhost' ) !== false ) {
            return esc_html__( 'Unable to connect to the WP NewsMaster licensing server. Please check your internet connection or try again later. If the problem persists, contact support.', 'ai-news-auto-publisher' );
        }

        if ( stripos( $error, 'Domain mismatch' ) !== false ) {
            return esc_html__( 'This license is registered to another website and cannot be deactivated from this domain. Please deactivate it from the original website first.', 'ai-news-auto-publisher' );
        }

        if ( stripos( $error, 'already activated' ) !== false ) {
            return esc_html__( 'This license is already activated on another website. Please deactivate it from the previous website before using it on a new domain.', 'ai-news-auto-publisher' );
        }

        if ( stripos( $error, 'not found' ) !== false ) {
            return esc_html__( 'The license key provided was not found in our records. Please verify your key and try again.', 'ai-news-auto-publisher' );
        }

        if ( stripos( $error, 'expired' ) !== false ) {
            return esc_html__( 'Your license has expired. Please renew your subscription to continue using premium features.', 'ai-news-auto-publisher' );
        }

        return esc_html__( 'License operation failed. Please try again in a few moments or contact support if the issue persists.', 'ai-news-auto-publisher' );
    }

    public static function get_active_limit() { return 1; }
    public static function get_licensed_sites() { 
        $domain = parse_url( site_url(), PHP_URL_HOST );
        return [ [ 'id' => 'current', 'domain' => $domain, 'status' => self::is_activated() ? 'active' : 'inactive' ] ];
    }
}
