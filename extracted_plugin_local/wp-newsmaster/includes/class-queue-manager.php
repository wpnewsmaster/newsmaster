<?php
namespace AINAP\Includes;

// Secure from direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Local Queue Manager for WP NewsMaster
 * Handles local staging, retry with exponential backoff, and asynchronous queue processing.
 */
class Queue_Manager {

    /**
     * Table name without prefix
     */
    const TABLE_NAME = 'ainap_article_queue';

    /**
     * Get full table name with WP DB prefix
     */
    public static function get_table_name() {
        global $wpdb;
        return $wpdb->prefix . self::TABLE_NAME;
    }

    /**
     * Create or update the queue table schema
     */
    public static function create_table() {
        global $wpdb;
        $table_name = self::get_table_name();
        $charset_collate = $wpdb->get_charset_collate();

        $sql = "CREATE TABLE {$table_name} (
            id bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
            guid_hash varchar(64) NOT NULL,
            title text NOT NULL,
            content longtext NULL,
            source_url text NULL,
            feed_url text NULL,
            pub_date datetime NULL,
            image_url text NULL,
            item_data longtext NULL,
            status varchar(20) NOT NULL DEFAULT 'queued',
            retry_count int(11) NOT NULL DEFAULT 0,
            next_retry_at datetime NULL,
            error_message text NULL,
            wp_post_id bigint(20) UNSIGNED DEFAULT NULL,
            trace_id varchar(64) NULL,
            created_at datetime NOT NULL,
            updated_at datetime NOT NULL,
            PRIMARY KEY  (id),
            UNIQUE KEY guid_hash_idx (guid_hash),
            KEY status_retry_idx (status, next_retry_at)
        ) {$charset_collate};";

        require_once( ABSPATH . 'wp-admin/includes/upgrade.php' );
        dbDelta( $sql );
    }

    /**
     * Enqueue a raw RSS item into local database table if not already present
     *
     * @param array  $item RSS item array
     * @param string $feed_url Source feed URL
     * @param string $trace_id Unique trace ID
     * @return int|bool Queue Item ID or false if duplicate / already queued
     */
    public static function enqueue_item( $item, $feed_url = '', $trace_id = '' ) {
        global $wpdb;
        self::create_table();

        $link = ! empty( $item['link'] ) ? $item['link'] : ( ! empty( $item['guid'] ) ? $item['guid'] : $item['title'] );
        $guid_hash = md5( $link );

        $table_name = self::get_table_name();

        // Check if item is already in queue
        $existing = $wpdb->get_row( $wpdb->prepare( "SELECT id, status FROM {$table_name} WHERE guid_hash = %s", $guid_hash ) );
        if ( $existing ) {
            Logger::log( sprintf( '[Queue] Item "%s" already exists in queue (ID: %d, Status: %s) [Trace: %s]', esc_html( $item['title'] ), $existing->id, $existing->status, $trace_id ), 'info', $trace_id );
            return (int) $existing->id;
        }

        $now = current_time( 'mysql' );
        $inserted = $wpdb->insert(
            $table_name,
            [
                'guid_hash'    => $guid_hash,
                'title'        => ! empty( $item['title'] ) ? $item['title'] : 'Untitled Article',
                'content'      => ! empty( $item['content'] ) ? $item['content'] : ( ! empty( $item['description'] ) ? $item['description'] : '' ),
                'source_url'   => $link,
                'feed_url'     => $feed_url,
                'pub_date'     => ! empty( $item['pub_date'] ) ? date( 'Y-m-d H:i:s', strtotime( $item['pub_date'] ) ) : $now,
                'image_url'    => ! empty( $item['image_url'] ) ? $item['image_url'] : '',
                'item_data'    => wp_json_encode( $item ),
                'status'       => 'queued',
                'retry_count'  => 0,
                'next_retry_at'=> $now,
                'error_message'=> null,
                'trace_id'     => $trace_id,
                'created_at'   => $now,
                'updated_at'   => $now,
            ],
            [ '%s', '%s', '%s', '%s', '%s', '%s', '%s', '%s', '%s', '%d', '%s', '%s', '%s', '%s', '%s' ]
        );

        if ( $inserted ) {
            $queue_id = $wpdb->insert_id;
            Logger::log( sprintf( '[Queue] Enqueued item "%s" into local table (Queue ID: %d) [Trace: %s]', esc_html( $item['title'] ), $queue_id, $trace_id ), 'success', $trace_id );
            return $queue_id;
        }

        return false;
    }

    /**
     * Retrieve pending queue items eligible for processing
     */
    public static function get_pending_items( $limit = 5 ) {
        global $wpdb;
        $table_name = self::get_table_name();
        $now = current_time( 'mysql' );

        $sql = $wpdb->prepare(
            "SELECT * FROM {$table_name} 
             WHERE status IN ('queued', 'deferred') 
             AND (next_retry_at IS NULL OR next_retry_at <= %s) 
             ORDER BY id ASC LIMIT %d",
            $now,
            $limit
        );

        return $wpdb->get_results( $sql );
    }

    /**
     * Mark item as processing
     */
    public static function mark_processing( $id ) {
        global $wpdb;
        $table_name = self::get_table_name();
        $wpdb->update(
            $table_name,
            [ 'status' => 'processing', 'updated_at' => current_time( 'mysql' ) ],
            [ 'id' => $id ],
            [ '%s', '%s' ],
            [ '%d' ]
        );
    }

    /**
     * Mark item as published
     */
    public static function mark_published( $id, $wp_post_id = null ) {
        global $wpdb;
        $table_name = self::get_table_name();
        $wpdb->update(
            $table_name,
            [
                'status'     => 'published',
                'wp_post_id' => $wp_post_id,
                'updated_at' => current_time( 'mysql' )
            ],
            [ 'id' => $id ],
            [ '%s', '%d', '%s' ],
            [ '%d' ]
        );
    }

    /**
     * Mark item as deferred with exponential backoff
     */
    public static function mark_deferred( $id, $error_msg = '', $cooldown_seconds = 60 ) {
        global $wpdb;
        $table_name = self::get_table_name();

        $item = $wpdb->get_row( $wpdb->prepare( "SELECT retry_count FROM {$table_name} WHERE id = %d", $id ) );
        $retry_count = $item ? ( (int) $item->retry_count + 1 ) : 1;

        if ( $retry_count > 10 ) {
            self::mark_failed( $id, "Max retry limit reached (10). Last error: {$error_msg}" );
            return;
        }

        $next_retry_ts = current_time( 'timestamp' ) + $cooldown_seconds;
        $next_retry_at = date( 'Y-m-d H:i:s', $next_retry_ts );

        $wpdb->update(
            $table_name,
            [
                'status'       => 'deferred',
                'retry_count'  => $retry_count,
                'next_retry_at'=> $next_retry_at,
                'error_message'=> $error_msg,
                'updated_at'   => current_time( 'mysql' )
            ],
            [ 'id' => $id ],
            [ '%s', '%d', '%s', '%s', '%s' ],
            [ '%d' ]
        );
    }

    /**
     * Mark item as failed
     */
    public static function mark_failed( $id, $error_msg = '' ) {
        global $wpdb;
        $table_name = self::get_table_name();
        $wpdb->update(
            $table_name,
            [
                'status'       => 'failed',
                'error_message'=> $error_msg,
                'updated_at'   => current_time( 'mysql' )
            ],
            [ 'id' => $id ],
            [ '%s', '%s', '%s' ],
            [ '%d' ]
        );
    }

    /**
     * Process a batch of queued items
     */
    public static function process_queue_batch( $limit = 5 ) {
        global $wpdb;
        self::create_table();

        // Lock guard to prevent race conditions
        if ( get_transient( 'ainap_queue_worker_lock' ) ) {
            Logger::log( '[Queue Worker] Worker execution skipped - another worker lock is active.', 'info' );
            return [ 'status' => 'locked', 'processed' => 0 ];
        }

        set_transient( 'ainap_queue_worker_lock', true, 120 );

        $pending = self::get_pending_items( $limit );
        if ( empty( $pending ) ) {
            delete_transient( 'ainap_queue_worker_lock' );
            return [ 'status' => 'empty', 'processed' => 0 ];
        }

        $settings = get_option( 'ainap_settings', [] );
        $api_key = isset( $settings['api_key'] ) ? trim( $settings['api_key'] ) : '';

        $summary = [
            'processed' => 0,
            'published' => 0,
            'deferred'  => 0,
            'failed'    => 0,
            'duplicates'=> 0
        ];

        Logger::log( sprintf( '[Queue Worker] Starting batch processing for %d pending items.', count( $pending ) ), 'info' );

        foreach ( $pending as $row ) {
            self::mark_processing( $row->id );
            $summary['processed']++;

            $item = json_decode( $row->item_data, true );
            if ( empty( $item ) || ! is_array( $item ) ) {
                self::mark_failed( $row->id, 'Invalid or corrupted item JSON data in queue.' );
                $summary['failed']++;
                continue;
            }

            $trace_id = ! empty( $row->trace_id ) ? $row->trace_id : 'QWORKER-' . uniqid();

            // Run existing Post Publisher multilingual engine
            $result = Post_Publisher::publish_multilingual_article( $item, $settings, $api_key, $trace_id );

            if ( is_wp_error( $result ) ) {
                $err_code = $result->get_error_code();
                $err_msg  = $result->get_error_message();

                if ( $err_code === 'gemini_deferred' || $err_code === 'quota_blocked' || $err_code === 'gemini_http_error' ) {
                    $cooldown = pow( 2, min( (int) $row->retry_count, 6 ) ) * 60; // 60s, 120s, 240s, 480s...
                    self::mark_deferred( $row->id, "Gemini Quota Exceeded (429): {$err_msg}", $cooldown );
                    $summary['deferred']++;
                    Logger::log( sprintf( '[Queue Worker] Quota limit encountered on Item %d. Pausing batch and deferring with %ds exponential backoff.', $row->id, $cooldown ), 'warning', $trace_id );
                    
                    // Break worker loop on 429 rate limit to preserve quota and avoid hammering API
                    break;
                } else {
                    self::mark_failed( $row->id, $err_msg );
                    $summary['failed']++;
                }
                continue;
            }

            if ( isset( $result['published'] ) && $result['published'] > 0 ) {
                $post_id = ! empty( $result['post_ids'][0] ) ? $result['post_ids'][0] : null;
                self::mark_published( $row->id, $post_id );
                $summary['published'] += $result['published'];
                Logger::log( sprintf( '[Queue Worker] Successfully published Item %d (WP Post ID: %d) [Trace: %s]', $row->id, $post_id, $trace_id ), 'success', $trace_id );
            } elseif ( isset( $result['duplicates'] ) && $result['duplicates'] > 0 ) {
                self::mark_published( $row->id, null );
                $summary['duplicates'] += $result['duplicates'];
                Logger::log( sprintf( '[Queue Worker] Item %d resolved as duplicate in WordPress [Trace: %s]', $row->id, $trace_id ), 'info', $trace_id );
            } elseif ( isset( $result['deferred'] ) && $result['deferred'] > 0 ) {
                $cooldown = pow( 2, min( (int) $row->retry_count, 6 ) ) * 60;
                self::mark_deferred( $row->id, 'Gemini quota deferred during publishing', $cooldown );
                $summary['deferred']++;
                break;
            } else {
                self::mark_failed( $row->id, 'Unknown processing outcome during publishing.' );
                $summary['failed']++;
            }
        }

        delete_transient( 'ainap_queue_worker_lock' );
        Logger::log( sprintf( '[Queue Worker] Batch finished. Processed: %d | Published: %d | Deferred: %d | Failed: %d', $summary['processed'], $summary['published'], $summary['deferred'], $summary['failed'] ), 'info' );

        return $summary;
    }

    /**
     * Get aggregate queue statistics for diagnostics dashboard
     */
    public static function get_queue_stats() {
        global $wpdb;
        self::create_table();
        $table_name = self::get_table_name();

        $results = $wpdb->get_results( "SELECT status, COUNT(*) as count FROM {$table_name} GROUP BY status", ARRAY_A );

        $stats = [
            'queued'     => 0,
            'processing' => 0,
            'deferred'   => 0,
            'published'  => 0,
            'failed'     => 0,
            'total'      => 0
        ];

        if ( ! empty( $results ) ) {
            foreach ( $results as $row ) {
                $st = strtolower( $row['status'] );
                if ( isset( $stats[$st] ) ) {
                    $stats[$st] = (int) $row['count'];
                }
                $stats['total'] += (int) $row['count'];
            }
        }

        return $stats;
    }

    /**
     * Clear finished / published items from queue table
     */
    public static function purge_completed( $days_old = 7 ) {
        global $wpdb;
        $table_name = self::get_table_name();
        $cutoff = date( 'Y-m-d H:i:s', current_time( 'timestamp' ) - ( $days_old * 86400 ) );

        return $wpdb->query( $wpdb->prepare( "DELETE FROM {$table_name} WHERE status IN ('published', 'failed') AND updated_at < %s", $cutoff ) );
    }
}
