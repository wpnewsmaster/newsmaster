<?php
// Mock WP functions
function sanitize_text_field($str) { return htmlspecialchars(strip_tags($str)); }
function get_option($name, $default = []) { return $default; }
function wp_generate_password() { return "mock_token_123"; }
class License_Manager {
    public static function is_activated() { return true; }
}

function sanitize_settings_input( $input ) {
    $output = [];
    
    $output['translation_mode']   = isset( $input['translation_mode'] ) && in_array( $input['translation_mode'], [ 'single', 'multi' ] ) ? $input['translation_mode'] : 'single';
    $output['target_lang_single'] = isset( $input['target_lang_single'] ) ? sanitize_text_field( $input['target_lang_single'] ) : 'same';
    $output['target_langs_multi'] = isset( $input['target_langs_multi'] ) && is_array( $input['target_langs_multi'] ) ? array_map( 'sanitize_text_field', $input['target_langs_multi'] ) : [];

    if ( $output['translation_mode'] === 'multi' ) {
        $output['target_lang1'] = isset( $output['target_langs_multi'][0] ) ? $output['target_langs_multi'][0] : 'same';
        $output['target_lang2'] = isset( $output['target_langs_multi'][1] ) ? $output['target_langs_multi'][1] : 'none';
    } else {
        $output['target_lang1'] = $output['target_lang_single'];
        $output['target_lang2'] = 'none';
    }
    
    return $output;
}

function test_render_logic($settings) {
    $translation_mode = isset($settings['translation_mode']) ? $settings['translation_mode'] : '';
    if (empty($translation_mode)) {
        if (isset($settings['target_lang2']) && $settings['target_lang2'] !== 'none') {
            $translation_mode = 'multi';
        } else {
            $translation_mode = 'single';
        }
    }
    $target_lang_single = isset($settings['target_lang_single']) ? $settings['target_lang_single'] : (isset($settings['target_lang1']) ? $settings['target_lang1'] : 'same');
    
    $target_langs_multi = isset($settings['target_langs_multi']) && is_array($settings['target_langs_multi']) ? $settings['target_langs_multi'] : [];
    if (empty($target_langs_multi)) {
        if (isset($settings['target_lang1']) && $settings['target_lang1'] !== 'same') {
            $target_langs_multi[] = $settings['target_lang1'];
        }
        if (isset($settings['target_lang2']) && $settings['target_lang2'] !== 'none') {
            $target_langs_multi[] = $settings['target_lang2'];
        }
    }
    
    return [
        'mode' => $translation_mode,
        'single' => $target_lang_single,
        'multi' => $target_langs_multi
    ];
}

echo "1. Testing Single Mode Save:\n";
print_r(sanitize_settings_input(['translation_mode' => 'single', 'target_lang_single' => 'bn']));

echo "\n2. Testing Multi Mode Save (bn, en):\n";
print_r(sanitize_settings_input(['translation_mode' => 'multi', 'target_langs_multi' => ['bn', 'en']]));

echo "\n3. Testing Backward Compatibility Render (Old Single - target_lang1=es):\n";
print_r(test_render_logic(['target_lang1' => 'es']));

echo "\n4. Testing Backward Compatibility Render (Old Multi - target_lang1=es, target_lang2=fr):\n";
print_r(test_render_logic(['target_lang1' => 'es', 'target_lang2' => 'fr']));

