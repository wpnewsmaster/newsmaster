<?php
namespace AINAP\Includes;

// Secure from direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Handles Conditional Google News NewsArticle JSON-LD Structured Data Schema.
 * Renders high-quality Google News Schema ONLY when no third-party SEO plugin is active or generating schema.
 */
class SEO_Schema {

    /**
     * Initializes hooks
     */
    public function __construct() {
        add_action( 'wp_head', [ $this, 'render_google_news_schema' ], 5 );
    }

    /**
     * Output Google News NewsArticle JSON-LD in wp_head
     */
    public function render_google_news_schema() {
        if ( ! is_single() ) {
            return;
        }

        // Check plugin settings
        $settings = get_option( 'ainap_settings', [] );
        if ( isset( $settings['enable_google_news_schema'] ) && $settings['enable_google_news_schema'] === 'no' ) {
            return;
        }

        // Check if an existing SEO plugin is handling schema
        if ( SEO_Compat::is_seo_plugin_active() ) {
            return;
        }

        global $post;
        if ( ! $post || ! isset( $post->ID ) ) {
            return;
        }

        $post_id = $post->ID;

        // Retrieve metadata
        $title            = get_post_meta( $post_id, '_yoast_wpseo_title', true );
        if ( empty( $title ) ) {
            $title = get_the_title( $post );
        }

        $description      = get_post_meta( $post_id, '_yoast_wpseo_metadesc', true );
        if ( empty( $description ) ) {
            $description = wp_strip_all_tags( wp_trim_words( $post->post_content, 35 ) );
        }

        $published_time   = get_the_date( 'c', $post_id );
        $modified_time    = get_the_modified_date( 'c', $post_id );
        $permalink        = get_permalink( $post_id );
        $author_name      = get_the_author_meta( 'display_name', $post->post_author );
        if ( empty( $author_name ) ) {
            $author_name  = get_bloginfo( 'name' );
        }

        // Image URL
        $image_url = get_the_post_thumbnail_url( $post_id, 'full' );
        if ( ! $image_url ) {
            $image_url = get_post_meta( $post_id, '_ainap_source_image_url', true );
        }

        // Site / Publisher details
        $site_name = get_bloginfo( 'name' );
        $site_logo = get_header_image();
        if ( ! $site_logo && has_custom_logo() ) {
            $custom_logo_id = get_theme_mod( 'custom_logo' );
            $logo_img       = wp_get_attachment_image_src( $custom_logo_id, 'full' );
            if ( ! empty( $logo_img[0] ) ) {
                $site_logo = $logo_img[0];
            }
        }

        $language = get_post_meta( $post_id, '_ainap_post_language', true );
        if ( empty( $language ) || $language === 'same' ) {
            $language = get_locale();
        }

        $schema = [
            '@context'         => 'https://schema.org',
            '@type'            => 'NewsArticle',
            'mainEntityOfPage' => [
                '@type' => 'WebPage',
                '@id'   => esc_url( $permalink ),
            ],
            'headline'         => wp_strip_all_tags( $title ),
            'description'      => wp_strip_all_tags( $description ),
            'datePublished'    => $published_time,
            'dateModified'     => $modified_time,
            'inLanguage'       => sanitize_text_field( $language ),
            'author'           => [
                '@type' => 'Person',
                'name'  => sanitize_text_field( $author_name ),
            ],
            'publisher'        => [
                '@type' => 'Organization',
                'name'  => sanitize_text_field( $site_name ),
            ],
        ];

        if ( ! empty( $site_logo ) ) {
            $schema['publisher']['logo'] = [
                '@type' => 'ImageObject',
                'url'   => esc_url( $site_logo ),
            ];
        }

        if ( ! empty( $image_url ) ) {
            $schema['image'] = [
                '@type' => 'ImageObject',
                'url'   => esc_url( $image_url ),
            ];
        }

        echo '<!-- WP NewsMaster Google News Schema -->' . "\n";
        echo '<script type="application/ld+json">' . "\n";
        echo wp_json_encode( $schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT ) . "\n";
        echo '</script>' . "\n";
    }
}
