<?php
namespace AINAP\Includes;

// Secure from direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Handles license key storage, single member activation validation, and premium status tracking
 */
class License_Manager {
    
    private static $key_option    = 'ainap_license_key';
    private static $status_option = 'ainap_license_status';
    private static $data_option   = 'ainap_license_data';

    /**
     * Check if the premium license is active
     */
    public static function is_activated() {
        return get_option( self::$status_option ) === 'active';
    }

    /**
     * Get the stored license key
     */
    public static function get_license_key() {
        return get_option( self::$key_option, '' );
    }

    /**
     * Get details of the active license
     */
    public static function get_license_data() {
        $default = [
            'type'            => 'Free Demo (Inactive)',
            'email'           => '',
            'active_date'     => '',
            'expiry'          => '',
            'domain'           => '',
            'error'            => '',
            'published_count'  => 0,
            'publish_limit'    => 0,
            'history'          => []
        ];
        $stored = get_option( self::$data_option, [] );
        $data = array_merge( $default, is_array( $stored ) ? $stored : [] );

        // --- Data Normalization (Authoritative Source of Truth) ---
        if ( strpos( $data['type'], 'Trial' ) !== false ) {
            // Force trial limit if not set or zero
            if ( empty( $data['publish_limit'] ) || intval( $data['publish_limit'] ) <= 0 ) {
                $data['publish_limit'] = 30;
            }
        }
        return $data;
    }

    /**
     * Get the number of remaining articles for trial licenses
     */
    public static function get_remaining_trial_articles() {
        $data = self::get_license_data();
        $count = isset( $data['published_count'] ) ? intval( $data['published_count'] ) : 0;
        $limit = isset( $data['publish_limit'] ) ? intval( $data['publish_limit'] ) : 30;
        return max( 0, $limit - $count );
    }

    /**
     * Check if the current license is allowed to publish another article
     */
    public static function can_publish() {
        if ( ! self::is_activated() ) {
            return false;
        }
        $data = self::get_license_data();
        
        // Check expiry for ALL licenses (if not empty and not "Lifetime License (Never Expires)")
        if ( ! empty( $data['expiry'] ) && strpos( $data['expiry'], 'Never Expires' ) === false ) {
            $expiry_time = strtotime( $data['expiry'] );
            if ( $expiry_time && time() > $expiry_time ) {
                return false; // License Expired
            }
        }

        $count = isset( $data['published_count'] ) ? intval( $data['published_count'] ) : 0;
        $limit = isset( $data['publish_limit'] ) ? intval( $data['publish_limit'] ) : 30;

        return $count < $limit; // Limit Reached if count >= limit
    }

    /**
     * Increment the published count and consume 1 quota unit against the authoritative central server
     */
    public static function increment_published_count() {
        if ( ! self::is_activated() ) {
            return;
        }
        $data = self::get_license_data();
        
        $domain = parse_url( site_url(), PHP_URL_HOST );
        if ( empty( $domain ) ) {
            $domain = 'localhost';
        }

        $server_url = untrailingslashit( get_option( 'ainap_update_server', defined('AINAP_UPDATE_SERVER_URL') ? AINAP_UPDATE_SERVER_URL : 'https://chayanews.com/newsmaster' ) );
        $consume_url = $server_url . '/api/v1/license/consume.php';
        
        $request_id = 'wpms_req_' . wp_generate_uuid4();

        $response = wp_remote_post( $consume_url, [
            'timeout'   => 15,
            'sslverify' => false,
            'headers'   => [ 'Content-Type' => 'application/json' ],
            'body'      => wp_json_encode( [
                'license_key'   => self::get_license_key(),
                'domain'        => $domain,
                'consume_units' => 1,
                'request_id'    => $request_id
            ] )
        ] );

        $new_used = isset( $data['published_count'] ) ? intval( $data['published_count'] ) + 1 : 1;

        if ( ! is_wp_error( $response ) ) {
            $body = wp_remote_retrieve_body( $response );
            $result = json_decode( $body, true );
            if ( ! empty( $result ) && is_array( $result ) ) {
                if ( isset( $result['used_quota'] ) ) {
                    $new_used = intval( $result['used_quota'] );
                }
                if ( isset( $result['effective_quota'] ) ) {
                    $data['publish_limit'] = intval( $result['effective_quota'] );
                }
            }
        }
        
        $data['published_count'] = $new_used;
        
        // Log Audit History
        if ( ! isset( $data['history'] ) || ! is_array( $data['history'] ) ) {
            $data['history'] = [];
        }
        $data['history'][] = [
            'timestamp'  => current_time( 'Y-m-d H:i:s' ),
            'action'     => 'published_article',
            'status'     => 'success',
            'request_id' => $request_id,
            'new_total'  => $new_used
        ];
        
        update_option( self::$data_option, $data );
    }

    /**
     * Validates license key structure locally.
     * Pattern: WPMS-XXXX-XXXX-XXXX-XXXX
     */
    public static function validate_key_format( $key ) {
        $key = strtoupper( trim( $key ) );
        if ( empty( $key ) ) {
            return false;
        }

        // Allow our sandbox demonstration keys to pass format validation
        if ( in_array( $key, [
            'WPMS-3DAY-PRO1-3333',
            'WPMS-1MON-PRO1-1111',
            'WPMS-3MON-PRO1-2222',
            'WPMS-6MON-PRO1-3333',
            'WPMS-1YER-PRO1-4444',
            'WPMS-3YER-PRO1-5555',
            'WPMS-LIFE-PRO1-9999'
        ] ) ) {
            return true;
        }

        // Must be in WPMS-XXXX-XXXX-XXXX-XXXX format (alphanumeric blocks with 4 or 5 chars for the prefix/tier block)
        $pattern = '/^WPMS-[A-Z0-9]{4,5}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/';
        if ( preg_match( $pattern, $key ) !== 1 ) {
            return false;
        }

        // Cryptographic Checksum Validation to prevent license key forgery
        $parts = explode( '-', $key );
        if ( count( $parts ) !== 5 ) {
            return false;
        }

        $block1 = $parts[1]; // Tier e.g. 1MON, 3MON, 6MON, 1YER, 3YER, LIFE
        $block2 = $parts[2];
        $block3 = $parts[3];
        $block4 = $parts[4]; // Checksum block

        $salt = 'WPMS_SEC_SALT_2026';
        $string_to_hash = $block1 . $block2 . $block3 . $salt;
        $hash = md5( $string_to_hash );
        $expected_checksum = strtoupper( substr( $hash, 0, 4 ) );

        return $block4 === $expected_checksum;
    }

    /**
     * Activate a license key against the live central licensing server
     */
    public static function activate( $key, $email = '' ) {
        $key = strtoupper( trim( $key ) );
        
        if ( empty( $key ) ) {
            return [
                'success' => false,
                'message' => __( 'Please enter a valid license key.', 'ai-news-auto-publisher' )
            ];
        }

        $domain = parse_url( site_url(), PHP_URL_HOST );
        if ( empty( $domain ) ) {
            $domain = 'localhost';
        }

        global $wp_version;
        $plugin_version = defined( 'AINAP_VERSION' ) ? AINAP_VERSION : '2.0.7';
        $api_endpoint   = 'https://chayanews.com/newsmaster/api/v1/license/activate.php';

        $payload = [
            'license_key'    => $key,
            'domain'         => $domain,
            'site_url'       => site_url(),
            'plugin_version' => $plugin_version,
            'wp_version'     => ! empty( $wp_version ) ? $wp_version : '6.5'
        ];

        $response = wp_remote_post( $api_endpoint, [
            'timeout'   => 15,
            'sslverify' => true,
            'headers'   => [ 'Content-Type' => 'application/json' ],
            'body'      => wp_json_encode( $payload )
        ] );

        if ( is_wp_error( $response ) ) {
            return [
                'success' => false,
                'message' => sprintf( __( 'Connection to licensing server failed: %s', 'ai-news-auto-publisher' ), $response->get_error_message() )
            ];
        }

        $body = wp_remote_retrieve_body( $response );
        $data = json_decode( $body, true );

        if ( empty( $data ) || ! is_array( $data ) ) {
            return [
                'success' => false,
                'message' => __( 'Invalid server response received during license activation.', 'ai-news-auto-publisher' )
            ];
        }

        if ( empty( $data['success'] ) ) {
            $err_msg = ! empty( $data['message'] ) ? $data['message'] : ( ! empty( $data['error'] ) ? $data['error'] : __( 'License activation failed.', 'ai-news-auto-publisher' ) );
            return [
                'success' => false,
                'message' => $err_msg
            ];
        }

        $plan_name       = ! empty( $data['plan_name'] ) ? $data['plan_name'] : __( 'Premium Membership', 'ai-news-auto-publisher' );
        $expiry          = ! empty( $data['expires_at'] ) ? $data['expires_at'] : date( 'Y-m-d H:i:s', strtotime( '+30 days' ) );
        $published_count = isset( $data['used_quota'] ) ? intval( $data['used_quota'] ) : 0;
        $publish_limit   = isset( $data['effective_quota'] ) ? intval( $data['effective_quota'] ) : 500;

        $license_data = [
            'type'            => $plan_name,
            'email'           => sanitize_email( $email ? $email : get_option( 'admin_email' ) ),
            'active_date'     => current_time( 'Y-m-d H:i:s' ),
            'expiry'          => $expiry,
            'domain'          => ! empty( $data['bound_domain'] ) ? $data['bound_domain'] : $domain,
            'error'           => '',
            'published_count' => $published_count,
            'publish_limit'   => $publish_limit,
            'history'         => [
                [
                    'timestamp' => current_time( 'Y-m-d H:i:s' ),
                    'action'    => 'activated',
                    'message'   => sprintf( 'License activated: %s (Quota: %d/%d)', $plan_name, $published_count, $publish_limit )
                ]
            ]
        ];

        update_option( self::$key_option, $key );
        update_option( self::$status_option, 'active' );
        update_option( self::$data_option, $license_data );

        Logger::log( sprintf( __( 'License key "%s" activated successfully for %s.', 'ai-news-auto-publisher' ), $key, $license_data['email'] ), 'success' );

        return [
            'success' => true,
            'message' => ! empty( $data['message'] ) ? $data['message'] : __( 'License activated successfully! Premium features are now unlocked.', 'ai-news-auto-publisher' )
        ];
    }

    /**
     * Deactivate the active license key (offline/local mode)
     */
    public static function deactivate() {
        $key = self::get_license_key();
        
        $domain = parse_url( site_url(), PHP_URL_HOST );
        if ( empty( $domain ) ) {
            $domain = 'localhost';
        }

        $server_url = untrailingslashit( get_option( 'ainap_update_server', defined('AINAP_UPDATE_SERVER_URL') ? AINAP_UPDATE_SERVER_URL : 'https://chayanews.com/newsmaster' ) );
        $deactivate_url = $server_url . '/api/v1/license/deactivate.php';

        if ( ! empty( $key ) ) {
            wp_remote_post( $deactivate_url, [
                'timeout'   => 15,
                'sslverify' => false,
                'headers'   => [ 'Content-Type' => 'application/json' ],
                'body'      => wp_json_encode( [
                    'license_key' => $key,
                    'domain'      => $domain
                ] )
            ] );
        }

        $data = self::get_license_data();
        if ( ! isset( $data['history'] ) || ! is_array( $data['history'] ) ) {
            $data['history'] = [];
        }
        $data['history'][] = [
            'timestamp' => current_time( 'Y-m-d H:i:s' ),
            'action'    => 'deactivated',
            'message'   => sprintf( 'License manually deactivated. Key was: %s', $key )
        ];
        update_option( self::$data_option, $data );

        delete_option( self::$key_option );
        delete_option( self::$status_option );
        delete_option( self::$data_option );

        Logger::log( sprintf( __( 'License key "%s" has been deactivated.', 'ai-news-auto-publisher' ), $key ), 'warning' );

        return [
            'success' => true,
            'message' => __( 'License key deactivated successfully. Core plugin features are locked.', 'ai-news-auto-publisher' )
        ];
    }

    /**
     * Get maximum active websites allowed by the current license tier
     */
    public static function get_active_limit() {
        $key = self::get_license_key();
        
        if ( empty($key) ) {
            return 0;
        }
        // Every premium license key is strictly for a single website only (limit = 1)
        return 1;
    }

    /**
     * Get or initialize licensed sites registry
     */
    public static function get_licensed_sites() {
        $sites = get_option( 'ainap_licensed_sites', null );
        if ( $sites === null ) {
            // Seed starting list of simulated client sites
            $sites = [
                [
                    'id' => 'site-1',
                    'domain' => 'tech-bangla.com',
                    'status' => 'inactive',
                    'newsUploadStatus' => 'success',
                    'expiry' => date('Y-m-d', strtotime('+6 months')),
                    'last_upload' => date('Y-m-d H:i:s')
                ],
                [
                    'id' => 'site-2',
                    'domain' => 'prothom-news.net',
                    'status' => 'inactive',
                    'newsUploadStatus' => 'error',
                    'last_error' => 'XML-RPC is disabled or blocked by Cloudflare firewall. Enable REST API inside WordPress.',
                    'expiry' => date('Y-m-d', strtotime('+3 months')),
                    'last_upload' => date('Y-m-d H:i:s', strtotime('-1 day'))
                ],
                [
                    'id' => 'site-4',
                    'domain' => 'dhaka-journal.org',
                    'status' => 'inactive',
                    'newsUploadStatus' => 'success',
                    'expiry' => date('Y-m-d', strtotime('+1 year')),
                    'last_upload' => date('Y-m-d H:i:s')
                ]
            ];

            $is_activated = self::is_activated();

            // Auto append current domain
            $current_domain = parse_url( site_url(), PHP_URL_HOST );
            if ( ! empty($current_domain) ) {
                $sites[] = [
                    'id' => 'site-current',
                    'domain' => $current_domain,
                    'status' => $is_activated ? 'active' : 'inactive',
                    'newsUploadStatus' => 'success',
                    'expiry' => date('Y-m-d', strtotime('+1 year')),
                    'last_upload' => date('Y-m-d H:i:s')
                ];
            }

            // Clean up to match limit
            $limit = self::get_active_limit();
            $active_count = 0;
            
            // First pass: activate current site if present
            foreach ($sites as &$site) {
                if ($site['id'] === 'site-current') {
                    $site['status'] = $is_activated ? 'active' : 'inactive';
                    if ($is_activated) {
                        $active_count++;
                    }
                }
            }
            unset($site);
            
            // Second pass: handle other sites
            foreach ($sites as &$site) {
                if ($site['id'] !== 'site-current' && $site['status'] === 'active') {
                    if ($active_count < $limit) {
                        $active_count++;
                    } else {
                        $site['status'] = 'inactive';
                    }
                }
            }
            unset($site);
            update_option( 'ainap_licensed_sites', $sites );
        }
        return $sites;
    }
}
