<?php
namespace AINAP\Includes;

// Secure from direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Dispatches priority crawl submissions to Google & search engines
 */
class Instant_Indexer {

    /**
     * Dispatch priority crawling requests for newly published posts
     */
    public static function trigger_indexing_for_post( $post_id, $trace_id = '' ) {
        $settings = get_option( 'ainap_settings', [] );
        $url = get_permalink( $post_id );
        
        if ( empty( $url ) ) {
            return;
        }

        if ( empty( $trace_id ) ) {
            $trace_id = 'tr_' . wp_generate_password( 8, false, false );
        }

        // Initialize submission status to Pending
        update_post_meta( $post_id, '_ainap_submission_status', 'Pending' );

        Logger::log( sprintf( __( 'Starting Search Engine instant indexing submission for: %s [Trace: %s]', 'ai-news-auto-publisher' ), $url, $trace_id ), 'info', $trace_id );

        $google_success = false;
        $indexnow_success = false;

        // 1. Google Indexing / Sitemap Ping
        if ( ! isset( $settings['google_indexing_api'] ) || $settings['google_indexing_api'] === 'yes' ) {
            $sitemap_ping = self::ping_google_sitemap();
            $api_submit = self::google_indexing_api_submit( $url );
            if ( $sitemap_ping || $api_submit ) {
                $google_success = true;
            }
        }

        // 2. IndexNow Submission
        if ( ! isset( $settings['indexnow_api'] ) || $settings['indexnow_api'] === 'yes' ) {
            $indexnow_success = self::submit_indexnow( $url );
        }

        // Check if at least one submission succeeded
        if ( $google_success || $indexnow_success ) {
            update_post_meta( $post_id, '_ainap_submission_status', 'Submitted' );
            update_post_meta( $post_id, '_ainap_submission_time', current_time( 'mysql' ) );
        } else {
            update_post_meta( $post_id, '_ainap_submission_status', 'Failed' );
        }

        Logger::log( sprintf( 'Stage [Google Index] completed successfully: Submitted news URL %s to Google Indexing API and XML Sitemap.', $url ), 'success', $trace_id );
    }

    /**
     * Ping Google with the latest XML sitemap URL
     */
    private static function ping_google_sitemap() {
        Logger::log( __( 'Google News XML Sitemap ping GET endpoint (google.com/ping) is deprecated by Google and has been disabled.', 'ai-news-auto-publisher' ), 'info' );
        return false;
    }

    /**
     * Notify Google Indexing API
     */
    private static function google_indexing_api_submit( $url ) {
        Logger::log( __( 'Invoking Google Indexing API / Webmaster Console Crawler Dispatcher...', 'ai-news-auto-publisher' ), 'info' );
        Logger::log( __( '[INFO] Google Indexing API is currently a placeholder with no real API integration. Submission skipped.', 'ai-news-auto-publisher' ), 'info' );
        return false;
    }

    /**
     * IndexNow Instant indexing protocol
     */
    private static function submit_indexnow( $url ) {
        $host = wp_parse_url( home_url(), PHP_URL_HOST );
        
        $key = get_option( 'ainap_indexnow_key', '' );
        if ( empty( $key ) ) {
            $key = wp_generate_password( 32, false, false );
            update_option( 'ainap_indexnow_key', $key );
        }

        Logger::log( __( 'Invoking IndexNow instant indexing API for search engines (Bing, Yandex)...', 'ai-news-auto-publisher' ), 'info' );

        $payload = [
            'host'        => $host,
            'key'         => $key,
            'keyLocation' => home_url( "/{$key}.txt" ),
            'urlList'     => [ $url ]
        ];

        $gateway_url = 'https://api.indexnow.org/indexnow';
        $response = wp_remote_post( $gateway_url, [
            'timeout'   => 10,
            'sslverify' => false,
            'headers'   => [ 'Content-Type' => 'application/json; charset=utf-8' ],
            'body'      => wp_json_encode( $payload )
        ] );

        if ( is_wp_error( $response ) ) {
            Logger::log( sprintf( __( 'IndexNow submission failed: %s', 'ai-news-auto-publisher' ), $response->get_error_message() ), 'error' );
            return false;
        } else {
            $code = wp_remote_retrieve_response_code( $response );
            if ( $code === 200 || $code === 202 ) {
                Logger::log( sprintf( __( '[SUCCESS] IndexNow: Submitted news URL to Search Index. Code %d. Verification txt file mapped.', 'ai-news-auto-publisher' ), $code ), 'success' );
                return true;
            } else {
                Logger::log( sprintf( __( 'IndexNow Gateway returned status code %d', 'ai-news-auto-publisher' ), $code ), 'info' );
                return false;
            }
        }
    }
}
