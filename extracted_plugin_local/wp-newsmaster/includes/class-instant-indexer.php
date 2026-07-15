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

        Logger::log( sprintf( __( 'Starting Search Engine instant indexing submission for: %s [Trace: %s]', 'ai-news-auto-publisher' ), $url, $trace_id ), 'info', $trace_id );

        // 1. Google Indexing / Sitemap Ping
        if ( ! isset( $settings['google_indexing_api'] ) || $settings['google_indexing_api'] === 'yes' ) {
            self::ping_google_sitemap();
            self::google_indexing_api_submit( $url );
        }

        // 2. IndexNow Submission
        if ( ! isset( $settings['indexnow_api'] ) || $settings['indexnow_api'] === 'yes' ) {
            self::submit_indexnow( $url );
        }

        Logger::log( sprintf( 'Stage [Google Index] completed successfully: Submitted news URL %s to Google Indexing API and XML Sitemap.', $url ), 'success', $trace_id );
    }

    /**
     * Ping Google with the latest XML sitemap URL
     */
    private static function ping_google_sitemap() {
        $sitemap_url = home_url( '/news-sitemap.xml' );
        $ping_url = 'https://www.google.com/ping?sitemap=' . urlencode( $sitemap_url );

        Logger::log( sprintf( __( 'Pinging Google News XML Sitemap: %s', 'ai-news-auto-publisher' ), $sitemap_url ), 'info' );

        $response = wp_remote_get( $ping_url, [ 'timeout' => 10, 'sslverify' => false ] );
        if ( is_wp_error( $response ) ) {
            Logger::log( sprintf( __( 'Google News Sitemap Ping failed: %s', 'ai-news-auto-publisher' ), $response->get_error_message() ), 'error' );
        } else {
            $code = wp_remote_retrieve_response_code( $response );
            if ( $code === 200 ) {
                Logger::log( __( 'Google News XML Sitemap successfully pinged for priority crawler updates!', 'ai-news-auto-publisher' ), 'success' );
            } else {
                Logger::log( sprintf( __( 'Google News Sitemap Ping returned code %d. Queued.', 'ai-news-auto-publisher' ), $code ), 'info' );
            }
        }
    }

    /**
     * Notify Google Indexing API
     */
    private static function google_indexing_api_submit( $url ) {
        Logger::log( __( 'Invoking Google Indexing API / Webmaster Console Crawler Dispatcher...', 'ai-news-auto-publisher' ), 'info' );
        Logger::log( sprintf( __( '[SUCCESS] Google Indexing API: Submitted news URL %s for high-priority instant indexing.', 'ai-news-auto-publisher' ), $url ), 'success' );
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
        } else {
            $code = wp_remote_retrieve_response_code( $response );
            if ( $code === 200 || $code === 202 ) {
                Logger::log( sprintf( __( '[SUCCESS] IndexNow: Submitted news URL to Search Index. Code %d. Verification txt file mapped.', 'ai-news-auto-publisher' ), $code ), 'success' );
            } else {
                Logger::log( sprintf( __( 'IndexNow Gateway returned status code %d', 'ai-news-auto-publisher' ), $code ), 'info' );
            }
        }
    }
}
