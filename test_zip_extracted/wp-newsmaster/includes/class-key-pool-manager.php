<?php
namespace AINAP\Includes;

// Secure from direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Key_Pool_Manager
 * Manages multiple Gemini API keys, their operational status, cooldowns, and metrics.
 */
class Key_Pool_Manager {

    /**
     * Get all keys configured in the pool
     *
     * @return array Array of key configuration arrays.
     */
    public static function get_keys() {
        $pool = get_option( 'ainap_gemini_key_pool', [] );
        if ( ! is_array( $pool ) ) {
            $pool = [];
        }

        // Auto-migrate single API key if key pool is empty
        if ( empty( $pool ) ) {
            $settings = get_option( 'ainap_settings', [] );
            $single_key = isset( $settings['api_key'] ) ? trim( $settings['api_key'] ) : '';
            if ( empty( $single_key ) && defined( 'AINAP_GEMINI_API_KEY' ) && ! empty( AINAP_GEMINI_API_KEY ) ) {
                $single_key = AINAP_GEMINI_API_KEY;
            }
            if ( ! empty( $single_key ) ) {
                $key_id = md5( $single_key );
                $pool = [
                    0 => [
                        'id'             => $key_id,
                        'key'            => $single_key,
                        'enabled'        => true,
                        'status'         => 'healthy',
                        'cooldown_until' => 0,
                        'last_used'      => '-',
                        'success_count'  => 0,
                        'count_429'      => 0,
                        'count_error'    => 0,
                        'last_error'     => '',
                        'added_at'       => time(),
                    ]
                ];
                update_option( 'ainap_gemini_key_pool', $pool );
            }
        }

        // Standardize keys array and structure
        $clean_pool = [];
        foreach ( $pool as $k => $item ) {
            if ( ! is_array( $item ) ) {
                continue;
            }
            $raw_key = isset( $item['key'] ) ? trim( $item['key'] ) : '';
            if ( empty( $raw_key ) ) {
                continue;
            }
            $key_id = isset( $item['id'] ) && ! empty( $item['id'] ) ? $item['id'] : md5( $raw_key );

            // Check dynamic cooldown status
            $cooldown_until = isset( $item['cooldown_until'] ) ? intval( $item['cooldown_until'] ) : 0;
            $status          = isset( $item['status'] ) ? $item['status'] : 'healthy';
            if ( $cooldown_until > time() ) {
                $status = 'cooling_down';
            } elseif ( $status === 'cooling_down' && $cooldown_until <= time() ) {
                $status = 'healthy';
            }

            $clean_pool[] = [
                'id'             => $key_id,
                'key'            => $raw_key,
                'enabled'        => ! empty( $item['enabled'] ),
                'status'         => $status,
                'cooldown_until' => $cooldown_until,
                'last_used'      => isset( $item['last_used'] ) ? $item['last_used'] : '-',
                'success_count'  => isset( $item['success_count'] ) ? intval( $item['success_count'] ) : 0,
                'count_429'      => isset( $item['count_429'] ) ? intval( $item['count_429'] ) : 0,
                'count_error'    => isset( $item['count_error'] ) ? intval( $item['count_error'] ) : 0,
                'last_error'     => isset( $item['last_error'] ) ? $item['last_error'] : '',
                'added_at'       => isset( $item['added_at'] ) ? intval( $item['added_at'] ) : time(),
            ];
        }

        return $clean_pool;
    }

    /**
     * Save/sanitize array of keys submitted from options UI
     *
     * @param array $posted_pool Submitted key pool array from $_POST['ainap_api_key_pool']
     * @param bool $update_settings_option Whether to update ainap_settings option (set false during sanitize_settings_input)
     * @return bool
     */
    public static function save_keys( $posted_pool, $update_settings_option = true ) {
        static $is_saving = false;
        if ( $is_saving ) {
            return true;
        }
        $is_saving = true;

        if ( ! is_array( $posted_pool ) ) {
            $is_saving = false;
            return false;
        }

        $existing_pool = self::get_keys();
        $existing_by_key = [];
        foreach ( $existing_pool as $ex ) {
            if ( isset( $ex['key'] ) ) {
                $existing_by_key[ $ex['key'] ] = $ex;
            }
        }

        $new_pool = [];
        $saved_ids = [];
        foreach ( $posted_pool as $index => $row ) {
            if ( ! is_array( $row ) ) {
                continue;
            }

            $input_key    = isset( $row['key'] ) ? trim( $row['key'] ) : '';
            $original_key = isset( $row['original_key'] ) ? trim( $row['original_key'] ) : '';

            // Resolve raw key (unmask if unchanged)
            $final_key = '';
            if ( ! empty( $input_key ) && strpos( $input_key, '••••' ) === false ) {
                $final_key = $input_key;
            } elseif ( ! empty( $original_key ) ) {
                $final_key = $original_key;
            } elseif ( ! empty( $input_key ) ) {
                $final_key = $input_key;
            }

            if ( empty( $final_key ) ) {
                continue;
            }

            $key_id = md5( $final_key );
            $saved_ids[] = $key_id;
            $prev   = isset( $existing_by_key[ $final_key ] ) ? $existing_by_key[ $final_key ] : [];

            $enabled = isset( $row['enabled'] ) ? ( $row['enabled'] === '1' || $row['enabled'] === 1 || $row['enabled'] === true ) : false;
            $status  = isset( $row['status'] ) ? sanitize_text_field( $row['status'] ) : ( isset( $prev['status'] ) ? $prev['status'] : 'healthy' );

            $cooldown_until = isset( $row['cooldown_until'] ) ? intval( $row['cooldown_until'] ) : ( isset( $prev['cooldown_until'] ) ? intval( $prev['cooldown_until'] ) : 0 );
            $last_used      = isset( $row['last_used'] ) ? sanitize_text_field( $row['last_used'] ) : ( isset( $prev['last_used'] ) ? $prev['last_used'] : '-' );
            $success_count  = isset( $row['success_count'] ) ? intval( $row['success_count'] ) : ( isset( $prev['success_count'] ) ? intval( $prev['success_count'] ) : 0 );
            $count_429      = isset( $row['count_429'] ) ? intval( $row['count_429'] ) : ( isset( $prev['count_429'] ) ? intval( $prev['count_429'] ) : 0 );
            $count_error    = isset( $row['count_error'] ) ? intval( $row['count_error'] ) : ( isset( $prev['count_error'] ) ? intval( $prev['count_error'] ) : 0 );
            $last_error     = isset( $prev['last_error'] ) ? $prev['last_error'] : '';

            $new_pool[] = [
                'id'             => $key_id,
                'key'            => $final_key,
                'enabled'        => $enabled,
                'status'         => $status,
                'cooldown_until' => $cooldown_until,
                'last_used'      => $last_used,
                'success_count'  => $success_count,
                'count_429'      => $count_429,
                'count_error'    => $count_error,
                'last_error'     => $last_error,
                'added_at'       => isset( $prev['added_at'] ) ? $prev['added_at'] : time(),
            ];
        }

        // Clean up orphan cooldown transients for any removed keys
        foreach ( $existing_pool as $ex_item ) {
            $ex_id = isset( $ex_item['id'] ) ? $ex_item['id'] : md5( $ex_item['key'] );
            if ( ! in_array( $ex_id, $saved_ids, true ) ) {
                delete_transient( 'ainap_key_cooldown_' . $ex_id );
            }
        }

        update_option( 'ainap_gemini_key_pool', array_values( $new_pool ) );

        // Sync primary key to ainap_settings for backward compatibility
        if ( $update_settings_option ) {
            $primary_key = '';
            foreach ( $new_pool as $k_item ) {
                if ( $k_item['enabled'] ) {
                    $primary_key = $k_item['key'];
                    break;
                }
            }
            if ( empty( $primary_key ) && ! empty( $new_pool[0]['key'] ) ) {
                $primary_key = $new_pool[0]['key'];
            }

            $settings = get_option( 'ainap_settings', [] );
            if ( ! is_array( $settings ) ) {
                $settings = [];
            }
            $settings['api_key'] = $primary_key;
            update_option( 'ainap_settings', $settings );
        }

        $is_saving = false;
        return true;
    }

    /**
     * Check if the API key pool is active (has at least one key configured)
     *
     * @return bool
     */
    public static function is_pool_active() {
        $keys = self::get_keys();
        return ! empty( $keys );
    }

    /**
     * Add a key to the pool
     *
     * @param string $api_key Raw API key.
     * @return string|true Key ID on success, or true if already exists.
     */
    public static function add_key( $api_key ) {
        $api_key = trim( $api_key );
        if ( empty( $api_key ) ) {
            return false;
        }

        $pool = self::get_keys();
        $key_id = md5( $api_key );

        foreach ( $pool as $item ) {
            if ( isset( $item['id'] ) && $item['id'] === $key_id ) {
                return $key_id;
            }
        }

        $pool[] = [
            'id'             => $key_id,
            'key'            => $api_key,
            'enabled'        => true,
            'status'         => 'healthy',
            'cooldown_until' => 0,
            'last_used'      => '-',
            'success_count'  => 0,
            'count_429'      => 0,
            'count_error'    => 0,
            'last_error'     => '',
            'added_at'       => time(),
        ];

        update_option( 'ainap_gemini_key_pool', $pool );
        return $key_id;
    }

    /**
     * Delete a key from the pool
     *
     * @param string $key_id Key unique identifier.
     * @return bool Success.
     */
    public static function delete_key( $key_id ) {
        $pool = self::get_keys();
        $filtered = [];
        $found = false;

        foreach ( $pool as $item ) {
            $item_id = isset( $item['id'] ) ? $item['id'] : md5( $item['key'] );
            if ( $item_id === $key_id || md5( $item['key'] ) === $key_id ) {
                $found = true;
                delete_transient( 'ainap_key_cooldown_' . $item_id );
                delete_transient( 'ainap_key_cooldown_' . md5( $item['key'] ) );
                continue;
            }
            $filtered[] = $item;
        }

        if ( $found ) {
            $filtered = array_values( $filtered );
            update_option( 'ainap_gemini_key_pool', $filtered );

            // Sync primary key in ainap_settings
            $primary_key = '';
            foreach ( $filtered as $k_item ) {
                if ( ! empty( $k_item['enabled'] ) ) {
                    $primary_key = $k_item['key'];
                    break;
                }
            }
            if ( empty( $primary_key ) && ! empty( $filtered[0]['key'] ) ) {
                $primary_key = $filtered[0]['key'];
            }

            $settings = get_option( 'ainap_settings', [] );
            if ( is_array( $settings ) ) {
                $settings['api_key'] = $primary_key;
                update_option( 'ainap_settings', $settings );
            }

            return true;
        }

        return false;
    }

    /**
     * Temporary block/cooldown a key
     *
     * @param string $key_id Key unique identifier.
     * @param int $seconds Duration in seconds.
     */
    public static function block_key( $key_id, $seconds = 60 ) {
        $seconds = intval( $seconds );
        if ( $seconds <= 0 ) {
            $seconds = 60;
        }

        $until = time() + $seconds;
        set_transient( 'ainap_key_cooldown_' . $key_id, $until, $seconds );

        $pool = self::get_keys();
        foreach ( $pool as &$item ) {
            $item_id = isset( $item['id'] ) ? $item['id'] : md5( $item['key'] );
            if ( $item_id === $key_id ) {
                $item['cooldown_until'] = $until;
                $item['status']         = 'cooling_down';
                break;
            }
        }
        update_option( 'ainap_gemini_key_pool', $pool );
    }

    /**
     * Record 429 rate limit hit for a key
     *
     * @param string $key_id
     * @param int $cooldown_seconds
     * @param string $detailed_classification
     */
    public static function record_429( $key_id, $cooldown_seconds = 30, $detailed_classification = '' ) {
        $cooldown_seconds = intval( $cooldown_seconds );
        if ( $cooldown_seconds <= 0 ) {
            $cooldown_seconds = 30;
        }
        $pool = self::get_keys();
        $until = time() + $cooldown_seconds;

        $last_err_msg = ! empty( $detailed_classification ) 
            ? $detailed_classification 
            : sprintf( 'HTTP 429 Rate Limited. Cooling down for %ds.', $cooldown_seconds );

        foreach ( $pool as &$item ) {
            $item_id = isset( $item['id'] ) ? $item['id'] : md5( $item['key'] );
            if ( $item_id === $key_id ) {
                $item['count_429']      = isset( $item['count_429'] ) ? intval( $item['count_429'] ) + 1 : 1;
                $item['cooldown_until'] = $until;
                $item['status']         = 'cooling_down';
                $item['last_error']     = $last_err_msg;
                break;
            }
        }

        update_option( 'ainap_gemini_key_pool', $pool );
        self::block_key( $key_id, $cooldown_seconds );
    }

    /**
     * Record non-429 error for a key
     *
     * @param string $key_id
     * @param string $detailed_classification
     */
    public static function record_error( $key_id, $detailed_classification = '' ) {
        $pool = self::get_keys();
        foreach ( $pool as &$item ) {
            $item_id = isset( $item['id'] ) ? $item['id'] : md5( $item['key'] );
            if ( $item_id === $key_id ) {
                $item['count_error'] = isset( $item['count_error'] ) ? intval( $item['count_error'] ) + 1 : 1;
                if ( ! empty( $detailed_classification ) ) {
                    $item['last_error'] = $detailed_classification;
                }
                break;
            }
        }
        update_option( 'ainap_gemini_key_pool', $pool );
    }

    /**
     * Mark key invalid (HTTP 401/403)
     *
     * @param string $key_id
     * @param string $detailed_classification
     */
    public static function mark_invalid( $key_id, $detailed_classification = '' ) {
        $pool = self::get_keys();
        $last_err_msg = ! empty( $detailed_classification ) ? $detailed_classification : 'API Key Invalidated (401/403).';
        foreach ( $pool as &$item ) {
            $item_id = isset( $item['id'] ) ? $item['id'] : md5( $item['key'] );
            if ( $item_id === $key_id ) {
                $item['status']     = 'invalid';
                $item['last_error'] = $last_err_msg;
                break;
            }
        }
        update_option( 'ainap_gemini_key_pool', $pool );
    }

    /**
     * Record success usage for a key
     *
     * @param string $key_id
     */
    public static function record_success( $key_id ) {
        $pool = self::get_keys();

        foreach ( $pool as &$item ) {
            if ( isset( $item['id'] ) && $item['id'] === $key_id ) {
                $item['success_count'] = isset( $item['success_count'] ) ? intval( $item['success_count'] ) + 1 : 1;
                $item['last_used']     = date( 'H:i:s Y-m-d' );
                $item['status']        = 'healthy';
                $item['last_error']    = '';
                break;
            }
        }

        update_option( 'ainap_gemini_key_pool', $pool );
    }

    /**
     * Check if a key is currently blocked/cooling down
     *
     * @param string $key_id Key unique identifier.
     * @return bool
     */
    public static function is_key_blocked( $key_id ) {
        $until = get_transient( 'ainap_key_cooldown_' . $key_id );
        if ( ! $until ) {
            return false;
        }

        if ( time() < $until ) {
            return true;
        }

        delete_transient( 'ainap_key_cooldown_' . $key_id );
        return false;
    }

    /**
     * Mask an API key for safe logging and UI display
     *
     * @param string $key Raw API key.
     * @return string Masked key.
     */
    public static function mask_key( $key ) {
        $key = trim( $key );
        if ( empty( $key ) ) {
            return 'None';
        }
        if ( strlen( $key ) <= 10 ) {
            return '••••••••';
        }
        return substr( $key, 0, 6 ) . '••••••••' . substr( $key, -4 );
    }

    /**
     * Get all healthy, enabled keys from the pool
     *
     * @return array Array of healthy key configuration arrays.
     */
    public static function get_healthy_keys() {
        $pool = self::get_keys();
        $healthy = [];

        foreach ( $pool as $item ) {
            $key_id = isset( $item['id'] ) ? $item['id'] : md5( $item['key'] );
            if ( ! empty( $item['enabled'] ) && $item['status'] !== 'invalid' && ! self::is_key_blocked( $key_id ) ) {
                $healthy[ $key_id ] = $item;
            }
        }

        return $healthy;
    }

    /**
     * Select a healthy key from the pool
     *
     * @return array|false Key data array on success, false otherwise.
     */
    public static function select_healthy_key() {
        $healthy = self::get_healthy_keys();
        if ( empty( $healthy ) ) {
            return false;
        }

        $key_ids = array_keys( $healthy );
        $selected_id = $key_ids[ array_rand( $key_ids ) ];
        return $healthy[ $selected_id ];
    }
}
