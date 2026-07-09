const fs = require('fs');
let content = fs.readFileSync('src/plugin-files.ts', 'utf8');

const regexMulti = /<div style="position: relative; max-width: 400px;">[\s\S]*?<p id="ainap-multi-error"/;

const replacementMulti = `<div style="position: relative; max-width: 400px;" id="ainap-multi-dropdown-container">
                                                    <div id="ainap-multi-trigger" style="border: 1px solid #8c8f94; padding: 6px 10px; border-radius: 4px; background: #fff; cursor: pointer; display: flex; justify-content: space-between; align-items: center; min-height: 32px;">
                                                        <span id="ainap-multi-selected-text" style="color: #2c3338; font-size: 14px;"><?php esc_html_e('Select languages...', 'ai-news-auto-publisher'); ?></span>
                                                        <span style="font-size: 10px; color: #50575e;">▼</span>
                                                    </div>
                                                    <div id="ainap-multi-dropdown" style="display: none; position: absolute; top: 100%; left: 0; right: 0; background: #fff; border: 1px solid #8c8f94; border-top: none; border-radius: 0 0 4px 4px; z-index: 100; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                                                        <input type="text" id="ainap-multi-search" placeholder="<?php esc_attr_e('Search languages...', 'ai-news-auto-publisher'); ?>" style="width: 100%; border: none; border-bottom: 1px solid #eee; padding: 8px 10px; outline: none; box-sizing: border-box; box-shadow: none;">
                                                        <div style="max-height: 200px; overflow-y: auto; padding: 5px 0;" id="ainap-multi-list">
                                                            <?php foreach ( $langs as $code => $name ) : ?>
                                                                <label class="ainap-multi-item" style="display: flex; align-items: center; gap: 8px; padding: 6px 10px; cursor: pointer; margin: 0;">
                                                                    <input type="checkbox" name="ainap_settings[target_langs_multi][]" value="<?php echo esc_attr($code); ?>" class="ainap-multi-checkbox" <?php checked(in_array($code, $target_langs_multi)); ?> style="margin: 0;">
                                                                    <span class="ainap-multi-name" style="font-size: 13px;"><?php echo esc_html($name); ?></span>
                                                                </label>
                                                            <?php endforeach; ?>
                                                        </div>
                                                    </div>
                                                </div>
                                                <p id="ainap-multi-error"`;

if(regexMulti.test(content)) {
    content = content.replace(regexMulti, replacementMulti);
    fs.writeFileSync('src/plugin-files.ts', content);
    console.log('Multi replacement successful');
} else {
    console.log('Multi Regex not found');
}
