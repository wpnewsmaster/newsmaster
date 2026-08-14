<?php
define( 'ARRAY_A', 'ARRAY_A' );
define( 'OBJECT', 'OBJECT' );

define( 'MINUTE_IN_SECONDS', 60 );
define( 'HOUR_IN_SECONDS',   60 * MINUTE_IN_SECONDS );
define( 'DAY_IN_SECONDS',    24 * HOUR_IN_SECONDS );
define( 'WEEK_IN_SECONDS',   7 * DAY_IN_SECONDS );
define( 'MONTH_IN_SECONDS',  30 * DAY_IN_SECONDS );
define( 'YEAR_IN_SECONDS',   365 * DAY_IN_SECONDS );

if ( ! defined( 'ABSPATH' ) ) {
    define( 'ABSPATH', dirname(__DIR__) . '/' );
}
if ( ! defined( 'WP_DEBUG' ) ) {
    define( 'WP_DEBUG', true );
}

function load_plugin_textdomain( $domain, $deprecated = false, $plugin_rel_path = false ) {
    return true;
}

function add_shortcode( $tag, $callback ) {
    return true;
}
function current_user_can( $capability, ...$args ) {
    return true;
}
function wp_enqueue_style( $handle, $src = '', $deps = [], $ver = false, $media = 'all' ) {}
function wp_enqueue_script( $handle, $src = '', $deps = [], $ver = false, $in_footer = false ) {}
function wp_register_style( $handle, $src, $deps = [], $ver = false, $media = 'all' ) {}
function wp_register_script( $handle, $src, $deps = [], $ver = false, $in_footer = false ) {}
function wp_localize_script( $handle, $object_name, $l10n ) {}
function add_menu_page( $page_title, $menu_title, $capability, $menu_slug, $callback = '', $icon_url = '', $position = null ) {}
function add_submenu_page( $parent_slug, $page_title, $menu_title, $capability, $menu_slug, $callback = '', $position = null ) {}
function get_stylesheet_directory_uri() {
    return '/wp-content/themes/mock-theme';
}

class WP_Error {
    public $code;
    public $message;
    public $data;
    public function __construct( $code = '', $message = '', $data = '' ) {
        $this->code = $code;
        $this->message = $message;
        $this->data = $data;
    }
    public function get_error_message() {
        return $this->message;
    }
}

if ( ! function_exists( 'is_wp_error' ) ) {
    function is_wp_error( $thing ) {
        return ( $thing instanceof WP_Error );
    }
}

class WP_Query {
    public $posts = [];
    public function __construct( $args = [] ) {
        $meta_key = isset($args['meta_key']) ? $args['meta_key'] : '';
        $meta_value = isset($args['meta_value']) ? $args['meta_value'] : '';
        
        if ( ! empty( $meta_key ) && ! empty( $meta_value ) ) {
            $meta = json_decode( @file_get_contents( ABSPATH . 'mock_post_meta.json' ) ?: '[]', true ) ?: [];
            foreach ( $meta as $m ) {
                if ( isset($m['meta_key']) && $m['meta_key'] === $meta_key && isset($m['meta_value']) && $m['meta_value'] === $meta_value ) {
                    $this->posts[] = (object) [ 'ID' => $m['post_id'] ];
                    break;
                }
            }
        }
    }
    public function have_posts() {
        return ! empty( $this->posts );
    }
}

class Mock_WPDB {
    public $prefix = 'wp_';
    public $posts = 'wp_posts';
    public $postmeta = 'wp_postmeta';
    public $num_queries = 0;

    public function get_charset_collate() {
        return 'utf8mb4_unicode_ci';
    }

    public function prepare( $query, ...$args ) {
        $query = str_replace( "'%s'", "%s", $query );
        $query = str_replace( '"%s"', "%s", $query );
        foreach ( $args as $arg ) {
            $pos = strpos( $query, '%s' );
            if ( $pos !== false ) {
                $query = substr_replace( $query, "'" . addslashes( $arg ) . "'", $pos, 2 );
                continue;
            }
            $pos = strpos( $query, '%d' );
            if ( $pos !== false ) {
                $query = substr_replace( $query, intval( $arg ), $pos, 2 );
            }
        }
        return $query;
    }

    public function get_var( $query ) {
        $this->num_queries++;
        if ( stripos( $query, 'SHOW TABLES LIKE' ) !== false ) {
            return false;
        }
        if ( stripos( $query, 'SELECT ID FROM' ) !== false ) {
            preg_match( "/post_name = '([^']+)'/", $query, $matches );
            if ( isset( $matches[1] ) ) {
                $slug = $matches[1];
                $posts = json_decode( @file_get_contents( ABSPATH . 'mock_posts.json' ) ?: '[]', true );
                foreach ( $posts as $post ) {
                    if ( isset( $post['post_name'] ) && $post['post_name'] === $slug ) {
                        return $post['ID'];
                    }
                }
            }
            return null;
        }
        if ( stripos( $query, "_thumbnail_id" ) !== false ) {
            preg_match( "/post_id = (\d+)/", $query, $matches );
            if ( isset( $matches[1] ) ) {
                $post_id = intval( $matches[1] );
                $meta = json_decode( @file_get_contents( ABSPATH . 'mock_post_meta.json' ) ?: '[]', true );
                foreach ( $meta as $m ) {
                    if ( $m['post_id'] === $post_id && $m['meta_key'] === '_thumbnail_id' ) {
                        return $m['meta_value'];
                    }
                }
            }
            return null;
        }
        return null;
    }

    public function get_results( $query ) {
        $this->num_queries++;
        if ( stripos( $query, "SELECT meta_key, meta_value FROM" ) !== false ) {
            $meta = json_decode( @file_get_contents( ABSPATH . 'mock_post_meta.json' ) ?: '[]', true );
            $results = [];
            foreach ( $meta as $m ) {
                if ( in_array( $m['meta_key'], [ '_ainap_source_link_hash', '_ainap_source_guid' ] ) ) {
                    $results[] = (object) [
                        'meta_key' => $m['meta_key'],
                        'meta_value' => $m['meta_value']
                    ];
                }
            }
            return $results;
        }
        return [];
    }

    public function delete( $table, $where ) {
        return true;
    }
    public function update( $table, $data, $where ) {
        return true;
    }
    public function insert( $table, $data ) {
        return true;
    }
}

$GLOBALS['wpdb'] = new Mock_WPDB();

// Global action/filter lists
$GLOBALS['wp_actions'] = [];
$GLOBALS['wp_filters'] = [];

function add_action( $tag, $callback, $priority = 10, $accepted_args = 1 ) {
    $GLOBALS['wp_actions'][$tag][] = $callback;
}
function add_filter( $tag, $callback, $priority = 10, $accepted_args = 1 ) {
    $GLOBALS['wp_filters'][$tag][] = $callback;
}
function do_action( $tag, ...$args ) {
    if ( isset( $GLOBALS['wp_actions'][$tag] ) ) {
        foreach ( $GLOBALS['wp_actions'][$tag] as $callback ) {
            call_user_func_array( $callback, $args );
        }
    }
}
function apply_filters( $tag, $value, ...$args ) {
    if ( isset( $GLOBALS['wp_filters'][$tag] ) ) {
        foreach ( $GLOBALS['wp_filters'][$tag] as $callback ) {
            $value = call_user_func( $callback, $value, ...$args );
        }
    }
    return $value;
}

function plugin_dir_path( $file ) {
    return ABSPATH . 'wp-content/plugins/ai-news-auto-publisher/';
}
function plugin_dir_url( $file ) {
    return '/wp-content/plugins/ai-news-auto-publisher/';
}
function plugin_basename( $file ) {
    return 'ai-news-auto-publisher/wp-newsmaster.php';
}
function admin_url( $path = '' ) {
    return '/wp-admin/' . $path;
}
function home_url( $path = '' ) {
    return '/' . ltrim( $path, '/' );
}
function site_url( $path = '' ) {
    return '/' . ltrim( $path, '/' );
}
function current_time( $type, $gmt = 0 ) {
    return date('Y-m-d H:i:s');
}
function wp_next_scheduled( $hook, $args = [] ) {
    return false;
}
function wp_schedule_event( $timestamp, $recurrence, $hook, $args = [] ) {
    return true;
}
function wp_clear_scheduled_hook( $hook, $args = [] ) {
    return true;
}
function wp_get_referer() {
    return '/';
}
function wp_verify_nonce( $nonce, $action = -1 ) {
    return true;
}
function wp_create_nonce( $action = -1 ) {
    return 'mock_nonce';
}
function wp_nonce_field( $action = -1, $name = '_wpnonce', $referer = true, $echo = true ) {
    $html = '<input type="hidden" name="' . $name . '" value="mock_nonce">';
    if ( $echo ) echo $html;
    return $html;
}
function settings_fields( $option_group ) {
    echo '<input type="hidden" name="option_page" value="' . esc_attr( $option_group ) . '">';
}
function do_settings_sections( $page ) {}
function check_admin_referer( $action = -1, $query_arg = '_wpnonce' ) {
    return true;
}
function check_ajax_referer( $action = -1, $query_arg = false, $die = true ) {
    return true;
}
function map_deep( $value, $callback ) {
    if ( is_array( $value ) ) {
        foreach ( $value as $key => $item ) {
            $value[ $key ] = map_deep( $item, $callback );
        }
    } elseif ( is_object( $value ) ) {
        foreach ( get_object_vars( $value ) as $key => $item ) {
            $value->$key = map_deep( $item, $callback );
        }
    } else {
        $value = call_user_func( $callback, $value );
    }
    return $value;
}

function __ ( $text, $domain = 'default' ) {
    return $text;
}
function esc_html__ ( $text, $domain = 'default' ) {
    return $text;
}
function _e( $text, $domain = 'default' ) {
    echo $text;
}
function wp_send_json_success( $data = null, $status_code = null ) {
    global $mock_json_response;
    if ( isset($mock_json_response) ) {
        $mock_json_response = [ 'success' => true, 'data' => $data ];
        return;
    }
    header( 'Content-Type: application/json' );
    echo json_encode( [ 'success' => true, 'data' => $data ] );
    exit;
}
function wp_send_json_error( $data = null, $status_code = null ) {
    global $mock_json_response;
    if ( isset($mock_json_response) ) {
        $mock_json_response = [ 'success' => false, 'data' => $data ];
        return;
    }
    header( 'Content-Type: application/json' );
    echo json_encode( [ 'success' => false, 'data' => $data ] );
    exit;
}
function wp_json_encode( $data, $options = 0, $depth = 512 ) {
    return json_encode( $data, $options, $depth );
}
function sanitize_text_field( $val ) {
    return htmlspecialchars( $val );
}
function wp_strip_all_tags( $string, $remove_breaks = false ) {
    $string = preg_replace( '@<(script|style)[^>]*?>.*?</\\1>@si', '', $string );
    $string = strip_tags( $string );
    if ( $remove_breaks ) {
        $string = preg_replace( '/[\r\n\t ]+/', ' ', $string );
    }
    return trim( $string );
}
function wp_kses_post( $string ) {
    return $string;
}
function wp_kses( $string, $allowed_html, $allowed_protocols = [] ) {
    return $string;
}
function esc_html( $val ) { return htmlspecialchars($val); }
function esc_html_e( $text, $domain = 'default' ) { echo esc_html( $text ); }
function esc_attr( $val ) { return htmlspecialchars($val); }
function esc_attr_e( $text, $domain = 'default' ) { echo esc_attr( $text ); }
function esc_attr__( $text, $domain = 'default' ) { return esc_attr( $text ); }
function esc_js( $val ) { return addslashes($val); }
function esc_textarea( $text ) { return htmlspecialchars($text); }
function esc_url( $val ) { return $val; }
function esc_url_raw( $val ) { return $val; }
function absint( $val ) { return abs(intval($val)); }
function size_format( $bytes, $decimals = 2 ) {
    $quant = [
        'TB' => 1099511627776,
        'GB' => 1073741824,
        'MB' => 1048576,
        'KB' => 1024,
        'B'  => 1,
    ];
    foreach ( $quant as $unit => $mag ) {
        if ( doubleval($bytes) >= $mag ) {
            return sprintf( '%1.' . $decimals . 'f %s', $bytes / $mag, $unit );
        }
    }
    return '0 B';
}
function timer_stop( $display = 0, $precision = 3 ) { return '0.045'; }
function selected( $selected, $current = true, $echo = true ) {
    $html = ( (string) $selected === (string) $current ) ? ' selected="selected"' : '';
    if ( $echo ) echo $html;
    return $html;
}
function checked( $checked, $current = true, $echo = true ) {
    $html = ( (string) $checked === (string) $current ) ? ' checked="checked"' : '';
    if ( $echo ) echo $html;
    return $html;
}
function disabled( $disabled, $current = true, $echo = true ) {
    $html = ( (string) $disabled === (string) $current ) ? ' disabled="disabled"' : '';
    if ( $echo ) echo $html;
    return $html;
}
function wp_dropdown_users( $args = [] ) {
    $selected = isset($args['selected']) ? $args['selected'] : '';
    $name = isset($args['name']) ? $args['name'] : 'post_author';
    $id = isset($args['id']) ? $args['id'] : $name;
    echo '<select name="' . esc_attr($name) . '" id="' . esc_attr($id) . '">';
    echo '<option value="1" ' . selected($selected, 1, false) . '>Admin User (ID: 1)</option>';
    echo '</select>';
}
function wp_dropdown_categories( $args = [] ) {
    $selected = isset($args['selected']) ? $args['selected'] : '';
    $name = isset($args['name']) ? $args['name'] : 'cat';
    $id = isset($args['id']) ? $args['id'] : $name;
    echo '<select name="' . esc_attr($name) . '" id="' . esc_attr($id) . '">';
    echo '<option value="1" ' . selected($selected, 1, false) . '>Uncategorized (ID: 1)</option>';
    echo '</select>';
}
function get_categories( $args = [] ) {
    return [
        (object) [ 'term_id' => 1, 'name' => 'Uncategorized', 'slug' => 'uncategorized', 'count' => 0 ]
    ];
}
function submit_button( $text = '', $type = 'primary', $name = 'submit', $wrap = true, $other_attributes = null ) {
    echo '<button type="submit" name="' . $name . '" class="button button-' . $type . '">' . $text . '</button>';
}
function wp_die( $message = '', $title = '', $args = [] ) {
    echo $message;
    exit;
}

function get_option( $option, $default = false ) {
    $file = ABSPATH . 'mock_wp_options.json';
    if ( ! file_exists( $file ) ) {
        return $default;
    }
    $options = json_decode( @file_get_contents( $file ), true ) ?: [];
    return isset( $options[ $option ] ) ? $options[ $option ] : $default;
}
function update_option( $option, $value, $autoload = null ) {
    $file = ABSPATH . 'mock_wp_options.json';
    $options = [];
    if ( file_exists( $file ) ) {
        $options = json_decode( @file_get_contents( $file ), true ) ?: [];
    }
    $options[ $option ] = $value;
    file_put_contents( $file, json_encode( $options, JSON_PRETTY_PRINT ) );
    return true;
}
function delete_option( $option ) {
    $file = ABSPATH . 'mock_wp_options.json';
    if ( ! file_exists( $file ) ) {
        return true;
    }
    $options = json_decode( @file_get_contents( $file ), true ) ?: [];
    if ( isset( $options[ $option ] ) ) {
        unset( $options[ $option ] );
        file_put_contents( $file, json_encode( $options, JSON_PRETTY_PRINT ) );
    }
    return true;
}

if ( ! function_exists( 'get_transient' ) ) {
    function get_transient( $transient ) {
        global $mock_transients;
        if ( ! is_array( $mock_transients ) ) {
            $mock_transients = [];
        }
        return isset( $mock_transients[ $transient ] ) ? $mock_transients[ $transient ] : false;
    }
}
if ( ! function_exists( 'set_transient' ) ) {
    function set_transient( $transient, $value, $expiration = 0 ) {
        global $mock_transients;
        if ( ! is_array( $mock_transients ) ) {
            $mock_transients = [];
        }
        $mock_transients[ $transient ] = $value;
        return true;
    }
}
if ( ! function_exists( 'delete_transient' ) ) {
    function delete_transient( $transient ) {
        global $mock_transients;
        if ( is_array( $mock_transients ) ) {
            unset( $mock_transients[ $transient ] );
        }
        return true;
    }
}

function register_activation_hook( $file, $callback ) {}
function register_deactivation_hook( $file, $callback ) {}

function wp_generate_password( $length = 12, $special_chars = true, $extra_special_chars = false ) {
    return substr( str_shuffle( 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789' ), 0, $length );
}

function wp_insert_post( $postarr, $wp_error = false ) {
    $file = ABSPATH . 'mock_posts.json';
    $posts = [];
    if ( file_exists( $file ) ) {
        $posts = json_decode( @file_get_contents( $file ), true ) ?: [];
    }
    $id = count($posts) + 1000;
    $post = [
        'ID' => $id,
        'post_title' => isset($postarr['post_title']) ? $postarr['post_title'] : '',
        'post_content' => isset($postarr['post_content']) ? $postarr['post_content'] : '',
        'post_status' => isset($postarr['post_status']) ? $postarr['post_status'] : 'publish',
        'post_name' => isset($postarr['post_title']) ? sanitize_title($postarr['post_title']) : '',
        'post_type' => isset($postarr['post_type']) ? $postarr['post_type'] : 'post',
    ];
    $posts[] = $post;
    file_put_contents( $file, json_encode( $posts, JSON_PRETTY_PRINT ) );
    return $id;
}

function wp_update_post( $postarr, $wp_error = false ) {
    return true;
}

function get_post( $post_id ) {
    $file = ABSPATH . 'mock_posts.json';
    if ( ! file_exists( $file ) ) return null;
    $posts = json_decode( @file_get_contents( $file ), true ) ?: [];
    foreach ( $posts as $post ) {
        if ( $post['ID'] === $post_id ) {
            return (object) $post;
        }
    }
    return null;
}

function update_post_meta( $post_id, $meta_key, $meta_value, $prev_value = '' ) {
    $file = ABSPATH . 'mock_post_meta.json';
    $meta = [];
    if ( file_exists( $file ) ) {
        $meta = json_decode( @file_get_contents( $file ), true ) ?: [];
    }
    
    $found = false;
    foreach ( $meta as &$m ) {
        if ( $m['post_id'] === $post_id && $m['meta_key'] === $meta_key ) {
            $m['meta_value'] = $meta_value;
            $found = true;
            break;
        }
    }
    if ( !$found ) {
        $meta[] = [
            'post_id' => $post_id,
            'meta_key' => $meta_key,
            'meta_value' => $meta_value
        ];
    }
    file_put_contents( $file, json_encode( $meta, JSON_PRETTY_PRINT ) );
    return true;
}

function get_post_meta( $post_id, $key = '', $single = false ) {
    $file = ABSPATH . 'mock_post_meta.json';
    if ( ! file_exists( $file ) ) return $single ? '' : [];
    $meta = json_decode( @file_get_contents( $file ), true ) ?: [];
    
    $results = [];
    foreach ( $meta as $m ) {
        if ( $m['post_id'] === $post_id ) {
            if ( $key === '' ) {
                $results[$m['meta_key']][] = $m['meta_value'];
            } elseif ( $m['meta_key'] === $key ) {
                if ( $single ) return $m['meta_value'];
                $results[] = $m['meta_value'];
            }
        }
    }
    if ( $single && $key !== '' ) return '';
    return $results;
}

function delete_post_meta( $post_id, $meta_key, $meta_value = '' ) {
    return true;
}

function sanitize_title( $title ) {
    return strtolower( trim( preg_replace( '/[^a-zA-Z0-9\-]+/', '-', $title ), '-' ) );
}

function untrailingslashit( $string ) {
    return rtrim( $string, '/\\' );
}

function wp_remote_post( $url, $args = [] ) {
    global $mock_wp_remote_post_handler;
    if ( isset($mock_wp_remote_post_handler) && is_callable( $mock_wp_remote_post_handler ) ) {
        return call_user_func( $mock_wp_remote_post_handler, $url, $args );
    }
    if ( ! function_exists( 'curl_init' ) ) {
        $body = isset( $args['body'] ) ? $args['body'] : '';
        if ( is_array( $body ) ) {
            $body = http_build_query( $body );
        }
        $opts = [
            'http' => [
                'method' => 'POST',
                'timeout' => isset( $args['timeout'] ) ? $args['timeout'] : 15,
                'content' => $body,
                'ignore_errors' => true,
            ]
        ];
        $headers = [];
        if ( is_array( $body ) ) {
            $headers[] = "Content-Type: application/x-www-form-urlencoded";
        }
        if ( isset( $args['headers'] ) ) {
            foreach ( $args['headers'] as $k => $v ) {
                $headers[] = "$k: $v";
            }
        }
        if ( ! empty( $headers ) ) {
            $opts['http']['header'] = implode( "\r\n", $headers ) . "\r\n";
        }
        $context = stream_context_create( $opts );
        $res_body = @file_get_contents( $url, false, $context );
        if ( $res_body === false ) {
            return new WP_Error( 'http_error', 'CURL failed' );
        }
        $code = 200;
        if ( isset( $http_response_header ) && isset( $http_response_header[0] ) ) {
            if ( preg_match( '#HTTP/[0-9\.]+\s+([0-9]+)#', $http_response_header[0], $matches ) ) {
                $code = intval( $matches[1] );
            }
        }
        return [
            'response' => [
                'code' => $code
            ],
            'body' => $res_body,
            'headers' => []
        ];
    }
    $ch = curl_init( $url );
    curl_setopt( $ch, CURLOPT_RETURNTRANSFER, true );
    curl_setopt( $ch, CURLOPT_POST, true );
    
    if ( isset( $args['body'] ) ) {
        $body = $args['body'];
        if ( is_array( $body ) ) {
            $body = http_build_query( $body );
        }
        curl_setopt( $ch, CURLOPT_POSTFIELDS, $body );
    }
    
    if ( isset( $args['headers'] ) ) {
        $headers = [];
        foreach ( $args['headers'] as $k => $v ) {
            $headers[] = "$k: $v";
        }
        curl_setopt( $ch, CURLOPT_HTTPHEADER, $headers );
    }
    
    if ( isset( $args['timeout'] ) ) {
        curl_setopt( $ch, CURLOPT_TIMEOUT, $args['timeout'] );
    }
    
    curl_setopt( $ch, CURLOPT_SSL_VERIFYPEER, false );
    curl_setopt( $ch, CURLOPT_HEADER, true );
    
    $response = curl_exec( $ch );
    $code = curl_getinfo( $ch, CURLINFO_HTTP_CODE );
    $header_size = curl_getinfo( $ch, CURLINFO_HEADER_SIZE );
    curl_close( $ch );
    
    if ( $response === false ) {
        return new WP_Error( 'http_error', 'CURL failed' );
    }
    
    $headers_str = substr( $response, 0, $header_size );
    $body = substr( $response, $header_size );
    
    $headers_arr = [];
    foreach ( explode( "\r\n", $headers_str ) as $line ) {
        if ( strpos( $line, ':' ) !== false ) {
            list( $k, $v ) = explode( ':', $line, 2 );
            $headers_arr[ trim( $k ) ] = trim( $v );
        }
    }
    
    return [
        'response' => [
            'code' => $code
        ],
        'body' => $body,
        'headers' => $headers_arr
    ];
}

function wp_remote_get( $url, $args = [] ) {
    global $mock_wp_remote_get_handler;
    if ( isset($mock_wp_remote_get_handler) && is_callable( $mock_wp_remote_get_handler ) ) {
        return call_user_func( $mock_wp_remote_get_handler, $url, $args );
    }
    if ( ! function_exists( 'curl_init' ) ) {
        $opts = [
            'http' => [
                'method' => 'GET',
                'timeout' => isset( $args['timeout'] ) ? $args['timeout'] : 15,
                'ignore_errors' => true,
            ]
        ];
        if ( isset( $args['headers'] ) ) {
            $header_str = '';
            foreach ( $args['headers'] as $k => $v ) {
                $header_str .= "$k: $v\r\n";
            }
            $opts['http']['header'] = $header_str;
        }
        $context = stream_context_create( $opts );
        $body = @file_get_contents( $url, false, $context );
        if ( $body === false ) {
            return new WP_Error( 'http_error', 'CURL failed' );
        }
        $code = 200;
        if ( isset( $http_response_header ) && isset( $http_response_header[0] ) ) {
            if ( preg_match( '#HTTP/[0-9\.]+\s+([0-9]+)#', $http_response_header[0], $matches ) ) {
                $code = intval( $matches[1] );
            }
        }
        return [
            'response' => [
                'code' => $code
            ],
            'body' => $body,
            'headers' => []
        ];
    }
    $ch = curl_init( $url );
    curl_setopt( $ch, CURLOPT_RETURNTRANSFER, true );
    
    if ( isset( $args['headers'] ) ) {
        $headers = [];
        foreach ( $args['headers'] as $k => $v ) {
            $headers[] = "$k: $v";
        }
        curl_setopt( $ch, CURLOPT_HTTPHEADER, $headers );
    }
    
    if ( isset( $args['timeout'] ) ) {
        curl_setopt( $ch, CURLOPT_TIMEOUT, $args['timeout'] );
    }
    
    curl_setopt( $ch, CURLOPT_SSL_VERIFYPEER, false );
    curl_setopt( $ch, CURLOPT_HEADER, true );
    
    $response = curl_exec( $ch );
    $code = curl_getinfo( $ch, CURLINFO_HTTP_CODE );
    $header_size = curl_getinfo( $ch, CURLINFO_HEADER_SIZE );
    curl_close( $ch );
    
    if ( $response === false ) {
        return new WP_Error( 'http_error', 'CURL failed' );
    }
    
    $headers_str = substr( $response, 0, $header_size );
    $body = substr( $response, $header_size );
    
    $headers_arr = [];
    foreach ( explode( "\r\n", $headers_str ) as $line ) {
        if ( strpos( $line, ':' ) !== false ) {
            list( $k, $v ) = explode( ':', $line, 2 );
            $headers_arr[ trim( $k ) ] = trim( $v );
        }
    }
    
    return [
        'response' => [
            'code' => $code
        ],
        'body' => $body,
        'headers' => $headers_arr
    ];
}

function wp_remote_head( $url, $args = [] ) {
    $ch = curl_init( $url );
    curl_setopt( $ch, CURLOPT_RETURNTRANSFER, true );
    curl_setopt( $ch, CURLOPT_NOBODY, true );
    curl_setopt( $ch, CURLOPT_HEADER, true );
    if ( isset( $args['timeout'] ) ) {
        curl_setopt( $ch, CURLOPT_TIMEOUT, $args['timeout'] );
    }
    curl_setopt( $ch, CURLOPT_SSL_VERIFYPEER, false );
    $response = curl_exec( $ch );
    $code = curl_getinfo( $ch, CURLINFO_HTTP_CODE );
    curl_close( $ch );
    
    if ( $response === false ) {
        return new WP_Error( 'http_error', 'CURL failed' );
    }
    
    $headers_arr = [];
    foreach ( explode( "\r\n", $response ) as $line ) {
        if ( strpos( $line, ':' ) !== false ) {
            list( $k, $v ) = explode( ':', $line, 2 );
            $headers_arr[ trim( strtolower($k) ) ] = trim( $v );
        }
    }
    
    return [
        'response' => [
            'code' => $code
        ],
        'headers' => $headers_arr,
        'body' => ''
    ];
}

function wp_remote_retrieve_response_code( $response ) {
    if ( is_wp_error( $response ) ) return 0;
    return isset( $response['response']['code'] ) ? $response['response']['code'] : 0;
}
function wp_remote_retrieve_body( $response ) {
    if ( is_wp_error( $response ) ) return '';
    return isset( $response['body'] ) ? $response['body'] : '';
}
function wp_remote_retrieve_header( $response, $header ) {
    if ( is_wp_error( $response ) ) return '';
    $headers = isset( $response['headers'] ) ? $response['headers'] : [];
    foreach ( $headers as $k => $v ) {
        if ( strtolower( $k ) === strtolower( $header ) ) {
            return $v;
        }
    }
    return '';
}

// Set up default update server option matching central license service
update_option('ainap_update_server', 'https://ais-dev-xtfcjofsbxglfzqeyabt2v-284245979662.asia-southeast1.run.app/');
update_option('ainap_settings', [
    'rss_feeds' => "https://feeds.bbci.co.uk/news/rss.xml",
    'max_items_run' => 2,
    'gemini_api_key' => getenv('GEMINI_API_KEY') ?: 'TEST_KEY'
]);
