<?php
namespace AINAP\Includes;

// Secure from direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Handles validation and auto-fixing of SEO metadata, content quality, and image SEO.
 */
class SEO_Validator {

    /**
     * Validates and auto-fixes SEO data from AI rewrite payload.
     *
     * @param array $rewritten Raw payload from Gemini API
     * @param array $args      Original article arguments
     * @return array           Sanitized and auto-fixed SEO payload
     */
    public static function validate_and_autofix( $rewritten, $args = [] ) {
        $fixed = $rewritten;

        // 1. Title Validation & Auto-fix
        $raw_title = ! empty( $fixed['title'] ) ? $fixed['title'] : ( ! empty( $args['original_title'] ) ? $args['original_title'] : '' );
        $fixed['title'] = sanitize_text_field( wp_strip_all_tags( $raw_title ) );

        // 2. SEO Title Validation (Sanitize only)
        $fixed['seo_title'] = ! empty( $fixed['seo_title'] ) ? sanitize_text_field( wp_strip_all_tags( $fixed['seo_title'] ) ) : '';

        // 3. Meta Description Validation (Sanitize only)
        $fixed['meta_description'] = ! empty( $fixed['meta_description'] ) ? sanitize_textarea_field( wp_strip_all_tags( $fixed['meta_description'] ) ) : '';

        // 4. Focus Keyword Validation (Sanitize only)
        $fixed['focus_keyword'] = ! empty( $fixed['focus_keyword'] ) ? sanitize_text_field( $fixed['focus_keyword'] ) : '';

        // 5. Image SEO Validation (Sanitize only)
        if ( ! isset( $fixed['image_seo'] ) || ! is_array( $fixed['image_seo'] ) ) {
            $fixed['image_seo'] = [];
        } else {
            $fixed['image_seo']['alt']         = ! empty( $fixed['image_seo']['alt'] ) ? sanitize_text_field( $fixed['image_seo']['alt'] ) : '';
            $fixed['image_seo']['title']       = ! empty( $fixed['image_seo']['title'] ) ? sanitize_text_field( $fixed['image_seo']['title'] ) : '';
            $fixed['image_seo']['caption']     = ! empty( $fixed['image_seo']['caption'] ) ? sanitize_text_field( $fixed['image_seo']['caption'] ) : '';
            $fixed['image_seo']['description'] = ! empty( $fixed['image_seo']['description'] ) ? sanitize_textarea_field( $fixed['image_seo']['description'] ) : '';
        }

        // 6. Freshness & Fact Confidence default values
        $fixed['freshness_score'] = isset( $fixed['freshness_score'] ) ? intval( $fixed['freshness_score'] ) : 85;
        $fixed['fact_preservation_confidence'] = isset( $fixed['fact_preservation_confidence'] ) ? intval( $fixed['fact_preservation_confidence'] ) : 90;

        return $fixed;
    }

    /**
     * Verifies if content meets minimum freshness and fact preservation thresholds.
     *
     * @param array $rewritten
     * @param array $settings
     * @return array [ 'pass' => bool, 'reason' => string ]
     */
    public static function check_quality_thresholds( $rewritten, $settings = [] ) {
        $min_freshness = isset( $settings['min_freshness_score'] ) ? intval( $settings['min_freshness_score'] ) : 40;
        $min_fact_conf = isset( $settings['min_fact_confidence'] ) ? intval( $settings['min_fact_confidence'] ) : 50;

        $freshness_score = isset( $rewritten['freshness_score'] ) ? intval( $rewritten['freshness_score'] ) : 85;
        $fact_conf       = isset( $rewritten['fact_preservation_confidence'] ) ? intval( $rewritten['fact_preservation_confidence'] ) : 90;

        if ( $freshness_score < $min_freshness ) {
            return [
                'pass'   => false,
                'reason' => sprintf( 'Freshness score (%d) is below configured minimum threshold (%d).', $freshness_score, $min_freshness )
            ];
        }

        if ( $fact_conf < $min_fact_conf ) {
            return [
                'pass'   => false,
                'reason' => sprintf( 'Fact preservation confidence (%d) is below configured minimum threshold (%d).', $fact_conf, $min_fact_conf )
            ];
        }

        return [ 'pass' => true, 'reason' => '' ];
    }
}
