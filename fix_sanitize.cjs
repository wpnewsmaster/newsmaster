const fs = require('fs');
let content = fs.readFileSync('src/plugin-files.ts', 'utf8');

const target = `        $output['target_lang1']     = isset( $input['target_lang1'] ) ? sanitize_text_field( $input['target_lang1'] ) : 'same';
        $output['target_lang2']     = isset( $input['target_lang2'] ) ? sanitize_text_field( $input['target_lang2'] ) : 'none';`;

const replacement = `        // New Translation Settings UI fields
        $output['translation_mode']   = isset( $input['translation_mode'] ) && in_array( $input['translation_mode'], [ 'single', 'multi' ] ) ? $input['translation_mode'] : 'single';
        $output['target_lang_single'] = isset( $input['target_lang_single'] ) ? sanitize_text_field( $input['target_lang_single'] ) : 'same';
        $output['target_langs_multi'] = isset( $input['target_langs_multi'] ) && is_array( $input['target_langs_multi'] ) ? array_map( 'sanitize_text_field', $input['target_langs_multi'] ) : [];

        // Map to backward-compatible keys for the translation engine
        if ( $output['translation_mode'] === 'multi' ) {
            $output['target_lang1'] = isset( $output['target_langs_multi'][0] ) ? $output['target_langs_multi'][0] : 'same';
            $output['target_lang2'] = isset( $output['target_langs_multi'][1] ) ? $output['target_langs_multi'][1] : 'none';
        } else {
            $output['target_lang1'] = $output['target_lang_single'];
            $output['target_lang2'] = 'none';
        }`;

if(content.includes(target)) {
    fs.writeFileSync('src/plugin-files.ts', content.replace(target, replacement));
    console.log('Sanitize replacement successful');
} else {
    console.log('Target string not found in sanitize_settings_input');
}
