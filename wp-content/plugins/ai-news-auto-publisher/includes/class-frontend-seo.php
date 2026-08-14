<?php
namespace AINAP\Includes;

// Secure from direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Frontend SEO Handler
 * Automatically handles Canonical URL and Modified Date in wp_head
 */
class Frontend_SEO {

    /**
     * Constructor - registers hooks and filters
     */
    public function __construct() {
        add_action( 'wp_head', [ $this, 'render_seo_tags' ], 1 );
    }

    /**
     * Render frontend SEO tags in wp_head
     */
    public function render_seo_tags() {
        // Execute ONLY when is_single() and is_main_query()
        if ( ! is_single() || ! is_main_query() ) {
            return;
        }

        // Central Compatibility Check: Do NOT render frontend SEO if a supported third-party SEO plugin is active
        if ( ! SEO_Compatibility::should_render_frontend_seo() ) {
            return;
        }

        $post_id = get_the_ID();
        if ( ! $post_id ) {
            return;
        }

        $settings = get_option( 'ainap_settings', [] );
        if ( ! is_array( $settings ) ) {
            $settings = [];
        }

        // 1. Canonical URL
        $seo_canonical_enabled = ! isset( $settings['seo_canonical_url'] ) || $settings['seo_canonical_url'] === 'yes';
        if ( $seo_canonical_enabled ) {
            $current_url = get_permalink( $post_id );
            if ( $current_url ) {
                echo '<link rel="canonical" href="' . esc_url( $current_url ) . '" />' . "\n";
            }
        }

        // 2. Modified Date
        $seo_modified_enabled = ! isset( $settings['seo_modified_date'] ) || $settings['seo_modified_date'] === 'yes';
        if ( $seo_modified_enabled ) {
            // Retrieve modified timestamp once and reuse the same value
            $modified_time = get_the_modified_date( 'c', $post_id );
            if ( $modified_time ) {
                $sanitized_time = esc_attr( wp_strip_all_tags( $modified_time ) );
                echo '<meta property="article:modified_time" content="' . $sanitized_time . '" />' . "\n";
                echo '<meta property="og:updated_time" content="' . $sanitized_time . '" />' . "\n";
            }
        }
    }
}
