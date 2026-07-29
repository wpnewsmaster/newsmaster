<?php
namespace AINAP\Includes;

// Secure from direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Handles seamless integration and metadata synchronization across all major WordPress SEO plugins.
 * Supports: Yoast SEO, Rank Math, All in One SEO (AIOSEO), SEOPress, and Slim SEO.
 */
class SEO_Compat {

    /**
     * Synchronizes SEO Title, Meta Description, and Focus Keyword to active/installed SEO plugin fields.
     *
     * @param int    $post_id          WordPress Post ID
     * @param string $title            Generated SEO Title
     * @param string $meta_description Generated Meta Description
     * @param string $focus_keyword    Primary Focus Keyword
     */
    public static function sync_seo_metadata( $post_id, $title, $meta_description, $focus_keyword ) {
        if ( ! $post_id || ! is_numeric( $post_id ) ) {
            return;
        }

        $title            = sanitize_text_field( $title );
        $meta_description = sanitize_textarea_field( $meta_description );
        $focus_keyword    = sanitize_text_field( $focus_keyword );

        // --- 1. Yoast SEO ---
        update_post_meta( $post_id, '_yoast_wpseo_title', $title );
        update_post_meta( $post_id, '_yoast_wpseo_metadesc', $meta_description );
        update_post_meta( $post_id, '_yoast_wpseo_focuskw', $focus_keyword );

        if ( class_exists( '\\WPSEO_Meta' ) ) {
            try {
                \WPSEO_Meta::set_value( 'title', $title, $post_id );
                \WPSEO_Meta::set_value( 'metadesc', $meta_description, $post_id );
                \WPSEO_Meta::set_value( 'focuskw', $focus_keyword, $post_id );
            } catch ( \Exception $e ) {
                // Ignore legacy Yoast setters
            }
        }

        // Clear Yoast Indexable database cache so Yoast re-indexes new metadata
        global $wpdb;
        $yoast_table = $wpdb->prefix . 'yoast_indexable';
        if ( $wpdb->get_var( $wpdb->prepare( "SHOW TABLES LIKE %s", $yoast_table ) ) === $yoast_table ) {
            $wpdb->delete( $yoast_table, [ 'object_id' => $post_id, 'object_type' => 'post' ] );
        }

        if ( function_exists( 'YoastSEO' ) ) {
            try {
                $indexable_repository = \YoastSEO()->classes->get( 'Yoast\\WP\\SEO\\Repositories\\Indexable_Repository' );
                if ( $indexable_repository ) {
                    $indexable_repository->find_by_id_and_type( $post_id, 'post' );
                }
            } catch ( \Exception $e ) {
                // Ignore Yoast repository exceptions
            }
        }

        // --- 2. Rank Math ---
        update_post_meta( $post_id, 'rank_math_title', $title );
        update_post_meta( $post_id, 'rank_math_description', $meta_description );
        update_post_meta( $post_id, 'rank_math_focus_keyword', $focus_keyword );

        // --- 3. All in One SEO (AIOSEO) ---
        update_post_meta( $post_id, '_aioseo_title', $title );
        update_post_meta( $post_id, '_aioseo_description', $meta_description );
        update_post_meta( $post_id, '_aioseo_keywords', $focus_keyword );

        // If AIOSEO custom table exists, update post record directly
        $aioseo_table = $wpdb->prefix . 'aioseo_posts';
        if ( $wpdb->get_var( $wpdb->prepare( "SHOW TABLES LIKE %s", $aioseo_table ) ) === $aioseo_table ) {
            $existing_aioseo = $wpdb->get_var( $wpdb->prepare( "SELECT id FROM {$aioseo_table} WHERE post_id = %d", $post_id ) );
            $data = [
                'title'       => $title,
                'description' => $meta_description,
                'keywords'    => json_encode( array_filter( array_map( 'trim', explode( ',', $focus_keyword ) ) ) ),
                'updated'     => current_time( 'mysql' ),
            ];
            if ( $existing_aioseo ) {
                $wpdb->update( $aioseo_table, $data, [ 'post_id' => $post_id ] );
            } else {
                $data['post_id'] = $post_id;
                $data['created'] = current_time( 'mysql' );
                $wpdb->insert( $aioseo_table, $data );
            }
        }

        // --- 4. SEOPress ---
        update_post_meta( $post_id, '_seopress_titles_title', $title );
        update_post_meta( $post_id, '_seopress_titles_desc', $meta_description );
        update_post_meta( $post_id, '_seopress_analysis_target_kw', $focus_keyword );

        // --- 5. Slim SEO ---
        $slim_seo_data = [
            'title'       => $title,
            'description' => $meta_description,
        ];
        update_post_meta( $post_id, '_slim_seo', $slim_seo_data );
    }

    /**
     * Check if a third-party SEO plugin is active and handling SEO output.
     *
     * @return bool
     */
    public static function is_seo_plugin_active() {
        return (
            defined( 'WPSEO_VERSION' ) ||
            defined( 'RANK_MATH_VERSION' ) ||
            defined( 'AIOSEO_VERSION' ) ||
            defined( 'SEOPRESS_VERSION' ) ||
            defined( 'SLIM_SEO_DIR' ) ||
            class_exists( 'WPSEO_Frontend' ) ||
            class_exists( 'RankMath' ) ||
            class_exists( 'AIOSEO\\Plugin\\AIOSEO' )
        );
    }
}
