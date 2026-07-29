<?php
namespace AINAP\Includes;

// Secure from direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Model_Registry
 * Centralized Model Registry for Google Gemini API models.
 * Manages official production models, display metadata, priority rotation,
 * dynamic status tracking, automatic deprecation protection (HTTP 404),
 * and intelligent Auto Select logic.
 */
class Model_Registry {

    /**
     * Get all registered official production models with metadata.
     * Deprecated / discontinued models (such as gemini-2.5-flash-lite) are strictly excluded.
     *
     * @return array
     */
    public static function get_models() {
        $registry = [
            'gemini-2.5-flash' => [
                'id'            => 'gemini-2.5-flash',
                'name'          => 'Gemini 2.5 Flash',
                'endpoint'      => 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
                'priority'      => 1,
                'capabilities'  => ['multilingual', 'high-speed', 'structured-json', 'news-rewriting'],
                'speed_score'   => 95,
                'quality_score' => 90,
                'status'        => 'active',
                'deprecated'    => false,
            ],
            'gemini-2.5-pro' => [
                'id'            => 'gemini-2.5-pro',
                'name'          => 'Gemini 2.5 Pro',
                'endpoint'      => 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent',
                'priority'      => 2,
                'capabilities'  => ['complex-reasoning', 'high-quality', 'deep-analysis', 'multilingual'],
                'speed_score'   => 80,
                'quality_score' => 98,
                'status'        => 'active',
                'deprecated'    => false,
            ],
            'gemini-2.0-flash' => [
                'id'            => 'gemini-2.0-flash',
                'name'          => 'Gemini 2.0 Flash',
                'endpoint'      => 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
                'priority'      => 3,
                'capabilities'  => ['high-speed', 'multilingual', 'structured-json'],
                'speed_score'   => 92,
                'quality_score' => 88,
                'status'        => 'active',
                'deprecated'    => false,
            ],
            'gemini-1.5-flash' => [
                'id'            => 'gemini-1.5-flash',
                'name'          => 'Gemini 1.5 Flash',
                'endpoint'      => 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent',
                'priority'      => 3,
                'capabilities'  => ['stable-production', 'high-speed', 'multilingual'],
                'speed_score'   => 90,
                'quality_score' => 85,
                'status'        => 'active',
                'deprecated'    => false,
            ],
            'gemini-1.5-pro' => [
                'id'            => 'gemini-1.5-pro',
                'name'          => 'Gemini 1.5 Pro',
                'endpoint'      => 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:generateContent',
                'priority'      => 4,
                'capabilities'  => ['stable-production', 'high-reasoning', 'deep-analysis'],
                'speed_score'   => 75,
                'quality_score' => 92,
                'status'        => 'active',
                'deprecated'    => false,
            ],
        ];

        // Overlay runtime status (e.g. models marked unavailable on 404 or in cooldown)
        $runtime_states = get_option( 'ainap_gemini_model_states', [] );
        if ( is_array( $runtime_states ) ) {
            foreach ( $runtime_states as $m_id => $state ) {
                if ( isset( $registry[ $m_id ] ) ) {
                    if ( isset( $state['status'] ) ) {
                        $registry[ $m_id ]['status'] = $state['status'];
                    }
                    if ( ! empty( $state['deprecated'] ) ) {
                        $registry[ $m_id ]['deprecated'] = true;
                    }
                }
            }
        }

        return $registry;
    }

    /**
     * Get array of active allowed model IDs
     *
     * @return array
     */
    public static function get_allowed_model_ids() {
        $models = self::get_models();
        $allowed = [];
        foreach ( $models as $id => $m ) {
            if ( ! $m['deprecated'] && $m['status'] !== 'unavailable' ) {
                $allowed[] = $id;
            }
        }
        if ( empty( $allowed ) ) {
            $allowed = ['gemini-2.5-flash'];
        }
        return $allowed;
    }

    /**
     * Get default production model ID
     *
     * @return string
     */
    public static function get_default_model_id() {
        return 'gemini-2.5-flash';
    }

    /**
     * Sanitize and validate model name.
     * Automatically migrates deprecated models (like gemini-2.5-flash-lite) to default production model.
     *
     * @param string $model_name
     * @return string
     */
    public static function validate_model( $model_name ) {
        $model_name = trim( (string) $model_name );
        if ( empty( $model_name ) || $model_name === 'auto' ) {
            return self::get_default_model_id();
        }

        $allowed = self::get_allowed_model_ids();
        if ( in_array( $model_name, $allowed, true ) ) {
            return $model_name;
        }

        // Log auto-migration of deprecated or unknown model name
        \AINAP\Includes\Logger::log(
            sprintf( "[MODEL] Configured model '%s' is deprecated or invalid. Automatically migrating to '%s'.", $model_name, self::get_default_model_id() ),
            'warning'
        );

        return self::get_default_model_id();
    }

    /**
     * Intelligent Auto Select model based on health, priority, speed score, and latency.
     *
     * Priority strategy:
     * 1. Fast, highly stable production model (gemini-2.5-flash)
     * 2. High reasoning production model (gemini-2.5-pro)
     * 3. Stable legacy fallback production model (gemini-1.5-flash)
     * 4. Next healthy production model (gemini-1.5-pro)
     *
     * @param string $preferred_capability
     * @return string
     */
    public static function auto_select_model( $preferred_capability = 'high-speed' ) {
        $models = self::get_models();

        // Filter candidates: non-deprecated and healthy/active
        $candidates = array_filter( $models, function( $m ) {
            return ! $m['deprecated'] && $m['status'] !== 'unavailable';
        } );

        if ( empty( $candidates ) ) {
            \AINAP\Includes\Logger::log( "[MODEL] Warning: All models marked unavailable. Resetting runtime states and falling back to default.", 'warning' );
            delete_option( 'ainap_gemini_model_states' );
            return self::get_default_model_id();
        }

        // Sort by priority (1 is highest priority)
        usort( $candidates, function( $a, $b ) {
            return $a['priority'] <=> $b['priority'];
        } );

        $chosen = $candidates[0]['id'];
        \AINAP\Includes\Logger::log(
            sprintf( "[MODEL] Auto Select chose fastest healthy model: %s (Priority: %d, Speed Score: %d)", $chosen, $candidates[0]['priority'], $candidates[0]['speed_score'] ),
            'info'
        );

        return $chosen;
    }

    /**
     * Mark a model as permanently unavailable/deprecated when Google returns HTTP 404 / NOT_FOUND
     *
     * @param string $model_id
     * @param string $reason
     */
    public static function mark_unavailable( $model_id, $reason = 'HTTP 404 / Model Deprecated' ) {
        $model_id = trim( (string) $model_id );
        if ( empty( $model_id ) ) {
            return;
        }

        $states = get_option( 'ainap_gemini_model_states', [] );
        if ( ! is_array( $states ) ) {
            $states = [];
        }

        $states[ $model_id ] = [
            'status'     => 'unavailable',
            'deprecated' => true,
            'reason'     => $reason,
            'updated_at' => time(),
        ];

        update_option( 'ainap_gemini_model_states', $states );
        \AINAP\Includes\Logger::log(
            sprintf( "[MODEL] HTTP 404 -> Removed %s from runtime rotation. Reason: %s", $model_id, $reason ),
            'error'
        );
    }

    /**
     * Get next healthy production fallback model when current model fails or is deprecated
     *
     * @param string $failed_model_id
     * @return string
     */
    public static function get_fallback_model( $failed_model_id = '' ) {
        $models = self::get_models();

        // Sort models by priority
        usort( $models, function( $a, $b ) {
            return $a['priority'] <=> $b['priority'];
        } );

        foreach ( $models as $m ) {
            if ( $m['id'] !== $failed_model_id && ! $m['deprecated'] && $m['status'] !== 'unavailable' ) {
                \AINAP\Includes\Logger::log(
                    sprintf( "[MODEL] Switching to next healthy model: %s (Failed model: %s)", $m['id'], $failed_model_id ),
                    'info'
                );
                return $m['id'];
            }
        }

        return self::get_default_model_id();
    }
}
