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
     * Get current normalized license status: UNACTIVATED, PENDING_APPROVAL, ACTIVE, REJECTED, SUSPENDED, REVOKED, EXPIRED
     */
    public static function get_license_status() {
        $status = strtoupper( trim( (string) get_option( self::$status_option, 'UNACTIVATED' ) ) );
        if ( empty( $status ) || $status === 'INACTIVE' || $status === 'PENDING_APPROVAL' ) {
            return 'UNACTIVATED';
        }
        return $status;
    }

    /**
     * Check if the premium license is active
     */
    public static function is_activated() {
        return self::get_license_status() === 'ACTIVE';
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
            'domain'          => '',
            'error'           => '',
            'status'          => 'UNACTIVATED',
            'message'         => '',
            'rejection_reason'=> '',
            'published_count' => 0,
            'publish_limit'   => 0,
            'history'         => []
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
     * Increment the published count for trial licenses
     */
    public static function increment_published_count() {
        if ( ! self::is_activated() ) {
            // Quota MUST NEVER decrement unless status == ACTIVE
            return;
        }
        $data = self::get_license_data();
        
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
     * Activate a license key by sending activation request to website server
     */
    public static function activate( $key, $email = '' ) {
        $key = strtoupper( trim( $key ) );
        
        if ( ! self::validate_key_format( $key ) ) {
            return [
                'success' => false,
                'status'  => 'REJECTED',
                'message' => __( 'Invalid or inactive license key.', 'ai-news-auto-publisher' )
            ];
        }

        // Determine License Type based on key components
        $type = __( 'Premium Membership (1 Month Plan)', 'ai-news-auto-publisher' );
        $expiry = date( 'Y-m-d H:i:s', strtotime( '+1 month' ) );
        $publish_limit = 500;

        if ( strpos( $key, 'LIFE' ) !== false || strpos( $key, '9999' ) !== false ) {
            $type = __( 'Premium Membership (Lifetime Plan)', 'ai-news-auto-publisher' );
            $expiry = __( 'Lifetime License (Never Expires)', 'ai-news-auto-publisher' );
            $publish_limit = 999999;
        } elseif ( strpos( $key, '3DAY' ) !== false || strpos( $key, '3D' ) !== false ) {
            $type = __( 'Premium Membership (3 Days Free Trial)', 'ai-news-auto-publisher' );
            $expiry = date( 'Y-m-d H:i:s', strtotime( '+3 days' ) );
            $publish_limit = 30;
        } elseif ( strpos( $key, '1MON' ) !== false || strpos( $key, '1M' ) !== false ) {
            $type = __( 'Premium Membership (1 Month Plan)', 'ai-news-auto-publisher' );
            $expiry = date( 'Y-m-d H:i:s', strtotime( '+1 month' ) );
            $publish_limit = 500;
        } elseif ( strpos( $key, '3MON' ) !== false || strpos( $key, '3M' ) !== false ) {
            $type = __( 'Premium Membership (3 Months Plan)', 'ai-news-auto-publisher' );
            $expiry = date( 'Y-m-d H:i:s', strtotime( '+3 months' ) );
            $publish_limit = 2000;
        } elseif ( strpos( $key, '6MON' ) !== false || strpos( $key, '6M' ) !== false ) {
            $type = __( 'Premium Membership (6 Months Plan)', 'ai-news-auto-publisher' );
            $expiry = date( 'Y-m-d H:i:s', strtotime( '+6 months' ) );
            $publish_limit = 5000;
        } elseif ( strpos( $key, '1YER' ) !== false || strpos( $key, '1Y' ) !== false || strpos( $key, '12M' ) !== false || strpos( $key, 'YEAR' ) !== false ) {
            $type = __( 'Premium Membership (Yearly Plan)', 'ai-news-auto-publisher' );
            $expiry = date( 'Y-m-d H:i:s', strtotime( '+1 year' ) );
            $publish_limit = 12000;
        } elseif ( strpos( $key, '3YER' ) !== false || strpos( $key, '3Y' ) !== false ) {
            $type = __( 'Premium Membership (3 Years Plan)', 'ai-news-auto-publisher' );
            $expiry = date( 'Y-m-d H:i:s', strtotime( '+3 years' ) );
            $publish_limit = 36000;
        }

        $domain = parse_url( site_url(), PHP_URL_HOST );
        if ( empty( $domain ) ) {
            $domain = 'localhost';
        }

        $server_url = untrailingslashit( get_option( 'ainap_update_server', AINAP_UPDATE_SERVER_URL ) );
        $activate_url = $server_url . '/api/v1/license/activate';

        $payload = [
            'license_key'    => $key,
            'domain'         => $domain,
            'site_url'       => site_url(),
            'email'          => sanitize_email( $email ? $email : get_option( 'admin_email' ) ),
            'wp_version'     => get_bloginfo( 'version' ),
            'plugin_version' => AINAP_VERSION
        ];

        $response = wp_remote_post( $activate_url, [
            'timeout'   => 15,
            'sslverify' => false,
            'headers'   => [ 'Content-Type' => 'application/json' ],
            'body'      => wp_json_encode( $payload )
        ] );

        // Fallback to legacy activation endpoint if v1 route not found
        if ( ! is_wp_error( $response ) && wp_remote_retrieve_response_code( $response ) === 404 ) {
            $activate_url = $server_url . '/api/license/activate';
            $response = wp_remote_post( $activate_url, [
                'timeout'   => 15,
                'sslverify' => false,
                'headers'   => [ 'Content-Type' => 'application/json' ],
                'body'      => wp_json_encode( $payload )
            ] );
        }

        $status = 'UNACTIVATED';
        $message = __( 'Activation failed or could not connect to server.', 'ai-news-auto-publisher' );
        $rejection_reason = '';

        if ( ! is_wp_error( $response ) ) {
            $body = wp_remote_retrieve_body( $response );
            $result = json_decode( $body, true );
            if ( is_array( $result ) ) {
                if ( ! empty( $result['status'] ) ) {
                    $status = strtoupper( $result['status'] );
                } elseif ( isset( $result['valid'] ) && $result['valid'] ) {
                    $status = 'ACTIVE';
                }

                if ( ! empty( $result['message'] ) ) {
                    $message = $result['message'];
                }
                if ( ! empty( $result['rejection_reason'] ) ) {
                    $rejection_reason = $result['rejection_reason'];
                } elseif ( ! empty( $result['error'] ) ) {
                    $rejection_reason = $result['error'];
                }
                if ( isset( $result['effective_quota'] ) ) {
                    $publish_limit = intval( $result['effective_quota'] );
                }
            } else {
                $rejection_reason = __( 'Invalid response format from licensing server.', 'ai-news-auto-publisher' );
                $message = $rejection_reason;
            }
        } else {
            $rejection_reason = $response->get_error_message();
            $message = sprintf( __( 'Unable to connect to license validation server: %s', 'ai-news-auto-publisher' ), $rejection_reason );
        }

        update_option( self::$key_option, $key );
        update_option( self::$status_option, $status );

        $license_data = [
            'type'            => $type,
            'email'           => sanitize_email( $email ? $email : get_option( 'admin_email' ) ),
            'active_date'     => current_time( 'Y-m-d H:i:s' ),
            'expiry'          => $expiry,
            'domain'          => $domain,
            'status'          => $status,
            'message'         => $message,
            'rejection_reason'=> $rejection_reason,
            'published_count' => 0,
            'publish_limit'   => $publish_limit,
            'history'         => [
                [
                    'timestamp' => current_time( 'Y-m-d H:i:s' ),
                    'action'    => 'activation_requested',
                    'status'    => $status,
                    'message'   => $message
                ]
            ]
        ];

        update_option( self::$data_option, $license_data );

        Logger::log( sprintf( __( 'License key "%s" activation request submitted. Server status: %s.', 'ai-news-auto-publisher' ), $key, $status ), 'info' );

        return [
            'success' => ($status === 'ACTIVE'),
            'status'  => $status,
            'message' => $message
        ];
    }

    /**
     * Remote validation check via POST /license/validate
     */
    public static function validate_remote() {
        $key = self::get_license_key();
        if ( empty( $key ) ) {
            return [ 'valid' => false, 'status' => 'UNACTIVATED', 'message' => __( 'License key is ready but activation has not been requested.', 'ai-news-auto-publisher' ) ];
        }

        $domain = parse_url( site_url(), PHP_URL_HOST );
        if ( empty( $domain ) ) {
            $domain = 'localhost';
        }

        $server_url = untrailingslashit( get_option( 'ainap_update_server', AINAP_UPDATE_SERVER_URL ) );
        $validate_url = $server_url . '/api/v1/license/validate';

        $payload = [
            'license_key' => $key,
            'domain'      => $domain
        ];

        $response = wp_remote_post( $validate_url, [
            'timeout'   => 15,
            'sslverify' => false,
            'headers'   => [ 'Content-Type' => 'application/json' ],
            'body'      => wp_json_encode( $payload )
        ] );

        if ( ! is_wp_error( $response ) && wp_remote_retrieve_response_code( $response ) === 404 ) {
            $validate_url = $server_url . '/api/license/validate';
            $response = wp_remote_post( $validate_url, [
                'timeout'   => 15,
                'sslverify' => false,
                'headers'   => [ 'Content-Type' => 'application/json' ],
                'body'      => wp_json_encode( $payload )
            ] );
        }

        if ( is_wp_error( $response ) ) {
            return [
                'valid'   => false,
                'status'  => self::get_license_status(),
                'message' => __( 'Unable to connect to license validation server.', 'ai-news-auto-publisher' )
            ];
        }

        $body = wp_remote_retrieve_body( $response );
        $result = json_decode( $body, true );

        if ( ! is_array( $result ) ) {
            return [
                'valid'   => false,
                'status'  => self::get_license_status(),
                'message' => __( 'Invalid validation response from server.', 'ai-news-auto-publisher' )
            ];
        }

        $status = isset( $result['status'] ) ? strtoupper( $result['status'] ) : ( ( isset( $result['valid'] ) && $result['valid'] ) ? 'ACTIVE' : 'REJECTED' );
        if ( $status === 'PENDING_APPROVAL' ) {
            $status = 'UNACTIVATED';
        }
        update_option( self::$status_option, $status );

        $data = self::get_license_data();
        $data['status'] = $status;
        if ( isset( $result['message'] ) ) {
            $data['message'] = $result['message'];
        }
        if ( isset( $result['rejection_reason'] ) ) {
            $data['rejection_reason'] = $result['rejection_reason'];
        }
        if ( isset( $result['effective_quota'] ) && intval( $result['effective_quota'] ) > 0 ) {
            $data['publish_limit'] = intval( $result['effective_quota'] );
        } elseif ( isset( $result['plan_quota'] ) && intval( $result['plan_quota'] ) > 0 ) {
            $data['publish_limit'] = intval( $result['plan_quota'] );
        }
        if ( isset( $result['used_quota'] ) ) {
            $data['published_count'] = intval( $result['used_quota'] );
        }
        if ( isset( $result['expires_at'] ) ) {
            $data['expiry'] = $result['expires_at'];
        }

        update_option( self::$data_option, $data );

        return [
            'valid'   => ($status === 'ACTIVE'),
            'status'  => $status,
            'message' => isset( $data['message'] ) ? $data['message'] : ''
        ];
    }

    /**
     * Send heartbeat to licensing server. MUST NEVER run unless status==ACTIVE.
     */
    public static function send_heartbeat() {
        $status = self::get_license_status();
        if ( $status !== 'ACTIVE' ) {
            // Heartbeat MUST NEVER run unless status == ACTIVE
            return false;
        }

        $key = self::get_license_key();
        if ( empty( $key ) ) {
            return false;
        }

        $domain = parse_url( site_url(), PHP_URL_HOST );
        if ( empty( $domain ) ) {
            $domain = 'localhost';
        }

        $server_url = untrailingslashit( get_option( 'ainap_update_server', AINAP_UPDATE_SERVER_URL ) );
        $heartbeat_url = $server_url . '/api/v1/license/heartbeat';

        $response = wp_remote_post( $heartbeat_url, [
            'timeout'   => 10,
            'sslverify' => false,
            'headers'   => [ 'Content-Type' => 'application/json' ],
            'body'      => wp_json_encode( [
                'license_key'    => $key,
                'domain'         => $domain,
                'site_url'       => site_url(),
                'plugin_version' => AINAP_VERSION,
                'wp_version'     => get_bloginfo( 'version' )
            ] )
        ] );

        if ( ! is_wp_error( $response ) ) {
            $body = wp_remote_retrieve_body( $response );
            $result = json_decode( $body, true );
            if ( is_array( $result ) && isset( $result['status'] ) ) {
                $new_status = strtoupper( $result['status'] );
                if ( $new_status !== 'ACTIVE' ) {
                    update_option( self::$status_option, $new_status );
                }
            }
            return true;
        }
        return false;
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
