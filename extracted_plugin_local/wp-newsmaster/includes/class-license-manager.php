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
        if ( strpos( $data['type'], 'Trial' ) === false ) {
            return 999999; // Unlimited for paid
        }
        $count = isset( $data['published_count'] ) ? intval( $data['published_count'] ) : 0;
        $limit = isset( $data['publish_limit'] ) ? intval( $data['publish_limit'] ) : 30;
        return max( 0, $limit - $count );
    }

    /**
     * Check if the current license is allowed to publish another article
     */
    public static function can_publish() {
        $data = self::get_license_data();
        
        // Paid licenses are always allowed (unless explicitly blocked by admin)
        if ( strpos( $data['type'], 'Trial' ) === false ) {
            return true;
        }

        // Check expiry for Trial licenses
        if ( ! empty( $data['expiry'] ) ) {
            $expiry_time = strtotime( $data['expiry'] );
            if ( $expiry_time && time() > $expiry_time ) {
                return false; // Trial Expired
            }
        }

        $count = isset( $data['published_count'] ) ? intval( $data['published_count'] ) : 0;
        $limit = isset( $data['publish_limit'] ) ? intval( $data['publish_limit'] ) : 30;

        return $count < $limit; // Trial Limit Reached if count >= limit
    }

    /**
     * Increment the published count for trial licenses
     */
    public static function increment_published_count() {
        $data = self::get_license_data();
        if ( strpos( $data['type'], 'Trial' ) !== false ) {
            // Atomic logic: Send increment command to central server
            // The server is responsible for ensuring the count doesn't exceed the limit
            $current_count = isset( $data['published_count'] ) ? intval( $data['published_count'] ) : 0;
            $new_count = $current_count + 1;
            
            $server_url = untrailingslashit( get_option( 'ainap_update_server', AINAP_UPDATE_SERVER_URL ) );
            $sync_url = $server_url . '/api/license/increment-quota';
            
            $response = wp_remote_post( $sync_url, [
                'timeout'   => 15,
                'sslverify' => false,
                'headers'   => [ 'Content-Type' => 'application/json' ],
                'body'      => wp_json_encode( [
                    'license_key'     => self::get_license_key(),
                    'domain'          => home_url(),
                    'current_count'   => $current_count,
                    'action'          => 'increment_and_verify'
                ] )
            ] );

            if ( ! is_wp_error( $response ) ) {
                $body = wp_remote_retrieve_body( $response );
                $result = json_decode( $body, true );
                if ( isset( $result['new_count'] ) ) {
                    $new_count = intval( $result['new_count'] );
                }
            }
            
            $data['published_count'] = $new_count;
            
            // Log Audit History
            if ( ! isset( $data['history'] ) || ! is_array( $data['history'] ) ) {
                $data['history'] = [];
            }
            $data['history'][] = [
                'timestamp' => current_time( 'Y-m-d H:i:s' ),
                'action'    => 'published_article',
                'status'    => 'success',
                'new_total' => $new_count
            ];
            
            update_option( self::$data_option, $data );
        }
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
     * Periodically validate license state against the server
     */
    public static function validate_license_with_server() {
        if ( ! self::is_activated() ) {
            return;
        }

        $key = self::get_license_key();
        $domain = parse_url( site_url(), PHP_URL_HOST );
        if ( empty( $domain ) ) {
            $domain = 'localhost';
        }

        $server_url = untrailingslashit( get_option( 'ainap_update_server', AINAP_UPDATE_SERVER_URL ) );
        $validate_url = $server_url . '/api/license/validate';

        $payload = [
            'license_key'    => $key,
            'plugin_version' => AINAP_VERSION,
            'domain'         => $domain
        ];

        $response = wp_remote_post( $validate_url, [
            'timeout'   => 15,
            'sslverify' => false,
            'headers'   => [ 'Content-Type' => 'application/json' ],
            'body'      => wp_json_encode( $payload )
        ] );

        if ( is_wp_error( $response ) ) {
            return; // Silently fail on network issues to avoid accidental lockouts
        }

        $body = wp_remote_retrieve_body( $response );
        $data = json_decode( $body, true );

        if ( empty( $data ) ) {
            return;
        }

        if ( ! isset( $data['success'] ) || ! $data['success'] ) {
            $error_msg = isset($data['error']) ? $data['error'] : 'Unknown';
            if ( strpos( $error_msg, 'UPDATE_REQUIRED' ) !== false ) {
                update_option( 'ainap_update_required_msg', $error_msg );
            }
            // License was revoked, expired, or domain un-bound by admin
            update_option( self::$status_option, 'inactive' );
            Logger::log( 'Periodic license validation failed. License deactivated. Reason: ' . $error_msg, 'warning' );
            return;
        }

        // Clear update required message if successful
        delete_option( 'ainap_update_required_msg' );

        // Handle grace period warning
        if ( isset( $data['warning'] ) && !empty( $data['warning'] ) ) {
            update_option( 'ainap_update_warning_msg', $data['warning'] );
        } else {
            delete_option( 'ainap_update_warning_msg' );
        }

        // Update local cache of expiry
        if ( isset( $data['data'] ) && is_array( $data['data'] ) ) {
            $server_data = $data['data'];
            $local_data = self::get_license_data();
            
            if ( isset( $server_data['expiresAt'] ) ) {
                $local_data['expiry'] = $server_data['expiresAt'];
            }
            if ( isset( $server_data['activatedAt'] ) ) {
                $local_data['active_date'] = $server_data['activatedAt'];
            }
            if ( isset( $server_data['planName'] ) ) {
                $local_data['type'] = $server_data['planName'];
            }
            
            update_option( self::$data_option, $local_data );
            update_option( self::$status_option, 'active' );
        }
    }

    /**
     * Activate a license key
     */
    public static function activate( $key, $email = '' ) {
        $key = strtoupper( trim( $key ) );
        
        if ( ! self::validate_key_format( $key ) ) {
            return [
                'success' => false,
                'message' => __( 'Invalid License Key format. Correct format is: WPMS-XXXX-XXXX-XXXX-XXXX (e.g., WPMS-LIFE-PRO1-9999).', 'ai-news-auto-publisher' )
            ];
        }

        $domain = parse_url( site_url(), PHP_URL_HOST );
        if ( empty( $domain ) ) {
            $domain = 'localhost';
        }

        // Register site with central cron manager on the live server
        $server_url = untrailingslashit( get_option( 'ainap_update_server', AINAP_UPDATE_SERVER_URL ) );
        $register_url = $server_url . '/api/license/activate';
        $registration_payload = [
            'license_key'    => $key,
            'plugin_version' => AINAP_VERSION,
            'domain'         => $domain
        ];
        
        $response = wp_remote_post( $register_url, [
            'timeout'   => 15,
            'sslverify' => false,
            'headers'   => [ 'Content-Type' => 'application/json' ],
            'body'      => wp_json_encode( $registration_payload )
        ] );

        if ( is_wp_error( $response ) ) {
            return [
                'success' => false,
                'message' => __( 'Could not connect to the license server. Please check your internet connection or try again later.', 'ai-news-auto-publisher' )
            ];
        }

        $body = wp_remote_retrieve_body( $response );
        $data = json_decode( $body, true );

        if ( empty( $data ) || ! isset( $data['success'] ) ) {
            $error_hint = !empty($body) ? substr(strip_tags($body), 0, 100) : 'Empty response';
            return [
                'success' => false,
                'message' => __( 'লাইসেন্স সার্ভার থেকে ভুল রেসপন্স আসছে। (Invalid response from the license server). Hint: ' . $error_hint, 'ai-news-auto-publisher' )
            ];
        }

        if ( ! $data['success'] ) {
            $error_msg = isset( $data['error'] ) ? $data['error'] : __( 'সার্ভারে অ্যাক্টিভেশন ব্যর্থ হয়েছে। (Activation failed on the server).', 'ai-news-auto-publisher' );
            if ( strpos( $error_msg, 'UPDATE_REQUIRED' ) !== false ) {
                update_option( 'ainap_update_required_msg', $error_msg );
            }
            return [
                'success' => false,
                'message' => $error_msg
            ];
        }

        delete_option( 'ainap_update_required_msg' );
        if ( isset( $data['warning'] ) && !empty( $data['warning'] ) ) {
            update_option( 'ainap_update_warning_msg', $data['warning'] );
        } else {
            delete_option( 'ainap_update_warning_msg' );
        }

        $server_data = isset( $data['data'] ) ? $data['data'] : [];

        $license_data = [
            'type'            => isset($server_data['planName']) ? $server_data['planName'] : __( 'Premium Membership', 'ai-news-auto-publisher' ),
            'email'           => sanitize_email( $email ? $email : get_option( 'admin_email' ) ),
            'active_date'     => isset($server_data['activatedAt']) ? $server_data['activatedAt'] : current_time( 'Y-m-d H:i:s' ),
            'expiry'          => isset($server_data['expiresAt']) ? $server_data['expiresAt'] : '',
            'domain'          => $domain,
            'error'           => '',
            'published_count' => 0,
            'publish_limit'   => 999999, // We can let server consume handle limits, or track local cache
            'history'         => [
                [
                    'timestamp' => current_time( 'Y-m-d H:i:s' ),
                    'action'    => 'activated',
                    'message'   => sprintf( 'License activated successfully.' )
                ]
            ]
        ];

        update_option( self::$key_option, $key );
        update_option( self::$status_option, 'active' );
        update_option( self::$data_option, $license_data );

        Logger::log( sprintf( __( 'License key "%s" activated successfully for %s.', 'ai-news-auto-publisher' ), $key, $license_data['email'] ), 'success' );

        return [
            'success' => true,
            'message' => __( 'License activated successfully! Premium features are now unlocked.', 'ai-news-auto-publisher' )
        ];
    }

    /**
     * Deactivate the active license key
     */
    public static function deactivate() {
        $key = self::get_license_key();
        
        $domain = parse_url( site_url(), PHP_URL_HOST );
        if ( empty( $domain ) ) {
            $domain = 'localhost';
        }

        $server_url = untrailingslashit( get_option( 'ainap_update_server', AINAP_UPDATE_SERVER_URL ) );
        $unregister_url = $server_url . '/api/license/unregister-cron';
        
        wp_remote_post( $unregister_url, [
            'timeout'   => 15,
            'sslverify' => false,
            'headers'   => [ 'Content-Type' => 'application/json' ],
            'body'      => wp_json_encode( [
                'license_key' => $key,
                'domain'      => $domain
            ] )
        ] );

        $data = self::get_license_data();
        if ( ! isset( $data['history'] ) || ! is_array( $data['history'] ) ) {
            $data['history'] = [];
        }
        $data['history'][] = [
            'timestamp' => current_time( 'Y-m-d H:i:s' ),
            'action'    => 'deactivated',
            'message'   => sprintf( 'License manually deactivated. Key was: %s', $key )
        ];
        update_option( self::$data_option, $data ); // Save history metadata before total wipe if needed, 
        // though usually deactivate might want to KEEP history if we don't delete_option.
        // For this audit, we will delete the options but log to the system Logger too.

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
