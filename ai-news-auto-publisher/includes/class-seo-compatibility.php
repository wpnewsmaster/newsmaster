<?php
namespace AINAP\Includes;

// Secure from direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * SEO Compatibility Layer
 * Central authority for detecting third-party SEO plugins and deciding
 * whether WP NewsMaster should render its own frontend SEO metadata.
 */
class SEO_Compatibility {

    /**
     * Cached active SEO plugin result for current request.
     * @var string|false|null
     */
    private static $active_seo_plugin = null;

    /**
     * Get the active supported third-party SEO plugin.
     *
     * Detects using native WordPress/PHP APIs:
     * - Yoast SEO
     * - Rank Math SEO
     * - All In One SEO (AIOSEO)
     * - SEOPress
     * - Slim SEO
     *
     * @return string|false Plugin display name if active, false otherwise.
     */
    public static function get_active_seo_plugin() {
        if ( self::$active_seo_plugin !== null ) {
            return self::$active_seo_plugin;
        }

        // 1. Yoast SEO
        if ( defined( 'WPSEO_VERSION' ) || class_exists( 'WPSEO_Options' ) || defined( 'WPSEO_PATH' ) ) {
            self::$active_seo_plugin = 'Yoast SEO';
            return self::$active_seo_plugin;
        }

        // 2. Rank Math SEO
        if ( class_exists( 'RankMath' ) || defined( 'RANK_MATH_VERSION' ) || defined( 'RANK_MATH_FILE' ) ) {
            self::$active_seo_plugin = 'Rank Math SEO';
            return self::$active_seo_plugin;
        }

        // 3. All In One SEO (AIOSEO)
        if ( defined( 'AIOSEO_VERSION' ) || class_exists( 'AIOSEO\Plugin\AIOSEO' ) || defined( 'AIOSEOP_VERSION' ) ) {
            self::$active_seo_plugin = 'All In One SEO';
            return self::$active_seo_plugin;
        }

        // 4. SEOPress
        if ( defined( 'SEOPRESS_VERSION' ) || function_exists( 'seopress_init' ) || class_exists( 'SEOPress' ) ) {
            self::$active_seo_plugin = 'SEOPress';
            return self::$active_seo_plugin;
        }

        // 5. Slim SEO
        if ( defined( 'SLIM_SEO_VER' ) || class_exists( 'SlimSEO\Plugin' ) || defined( 'SLIM_SEO_DIR' ) ) {
            self::$active_seo_plugin = 'Slim SEO';
            return self::$active_seo_plugin;
        }

        // Native WordPress plugin activation check fallback
        if ( ! function_exists( 'is_plugin_active' ) && file_exists( ABSPATH . 'wp-admin/includes/plugin.php' ) ) {
            require_once ABSPATH . 'wp-admin/includes/plugin.php';
        }

        if ( function_exists( 'is_plugin_active' ) ) {
            if ( is_plugin_active( 'wordpress-seo/wp-seo.php' ) || is_plugin_active( 'wordpress-seo-premium/wp-seo-premium.php' ) ) {
                self::$active_seo_plugin = 'Yoast SEO';
                return self::$active_seo_plugin;
            }
            if ( is_plugin_active( 'seo-by-rank-math/rank-math.php' ) || is_plugin_active( 'seo-by-rank-math-pro/rank-math-pro.php' ) ) {
                self::$active_seo_plugin = 'Rank Math SEO';
                return self::$active_seo_plugin;
            }
            if ( is_plugin_active( 'all-in-one-seo-pack/all_in_one_seo_pack.php' ) || is_plugin_active( 'all-in-one-seo-pack-pro/all_in_one_seo_pack.php' ) ) {
                self::$active_seo_plugin = 'All In One SEO';
                return self::$active_seo_plugin;
            }
            if ( is_plugin_active( 'wp-seopress/seopress.php' ) || is_plugin_active( 'wp-seopress-pro/seopress-pro.php' ) ) {
                self::$active_seo_plugin = 'SEOPress';
                return self::$active_seo_plugin;
            }
            if ( is_plugin_active( 'slim-seo/slim-seo.php' ) ) {
                self::$active_seo_plugin = 'Slim SEO';
                return self::$active_seo_plugin;
            }
        }

        self::$active_seo_plugin = false;
        return self::$active_seo_plugin;
    }

    /**
     * Check if any supported third-party SEO plugin is active.
     *
     * @return bool
     */
    public static function is_supported_seo_plugin_active() {
        return self::get_active_seo_plugin() !== false;
    }

    /**
     * Determine whether WP NewsMaster should render its own frontend SEO metadata.
     * Returns true ONLY if no supported third-party SEO plugin is active.
     *
     * @return bool
     */
    public static function should_render_frontend_seo() {
        return ! self::is_supported_seo_plugin_active();
    }
}
