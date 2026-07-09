const fs = require('fs');
let content = fs.readFileSync('src/plugin-files.ts', 'utf8');

const regex = /<!-- Multilingual Support Section -->[\s\S]*?<!-- Google Instant Indexing & Search Engine SEO Setup Section -->/;

const replacement = `<!-- Translation Settings Section -->
                            <tr style="border-top: 1px solid #ccd0d4;">
                                <th scope="row" style="padding-top: 20px;"><strong style="font-size: 14px;"><?php esc_html_e( 'Translation Settings', 'ai-news-auto-publisher' ); ?></strong></th>
                                <td style="padding-top: 20px;">
                                    <?php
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
                                    
                                    $langs = [
                                        'bn' => 'Bengali (বাংলা)', 'en' => 'English', 'hi' => 'Hindi (হিन्दी)', 'ur' => 'Urdu (اردو)', 'ar' => 'Arabic (العربية)',
                                        'es' => 'Spanish (Español)', 'fr' => 'French (Français)', 'de' => 'German (Deutsch)', 'it' => 'Italian (Italiano)', 'pt' => 'Portuguese (Português)',
                                        'nl' => 'Dutch (Nederlands)', 'ru' => 'Russian (Русский)', 'tr' => 'Turkish (Türkçe)', 'ja' => 'Japanese (日本語)', 'ko' => 'Korean (한국어)',
                                        'zh-cn' => 'Chinese Simplified (简体中文)', 'zh-tw' => 'Chinese Traditional (繁體中文)', 'vi' => 'Vietnamese (Tiếng Việt)', 'th' => 'Thai (ไทย)',
                                        'id' => 'Indonesian (Bahasa Indonesia)', 'ms' => 'Malay (Bahasa Melayu)', 'pl' => 'Polish (Polski)', 'ro' => 'Romanian (Română)',
                                        'el' => 'Greek (Ελληνικά)', 'he' => 'Hebrew (עברית)', 'fa' => 'Persian (ফারসি)', 'sv' => 'Swedish (Svenska)', 'no' => 'Norwegian (Norsk)',
                                        'da' => 'Danish (Dansk)', 'fi' => 'Finnish (Suomi)', 'cs' => 'Czech (Čeština)', 'hu' => 'Hungarian (Magyar)', 'sk' => 'Slovak (Slovenčina)',
                                        'sl' => 'Slovenian (Slovenščina)', 'hr' => 'Croatian (Hrvatski)', 'sr' => 'Serbian (Српски)', 'bg' => 'Bulgarian (Български)', 'uk' => 'Ukrainian (Українська)',
                                        'lt' => 'Lithuanian (Lietuvių)', 'lv' => 'Latvian (Latviešu)', 'et' => 'Estonian (Eesti)'
                                    ];
                                    ?>
                                    <?php if ( License_Manager::is_activated() ) : ?>
                                        <div style="max-width: 600px;">
                                            <!-- Translation Mode -->
                                            <div style="margin-bottom: 24px;">
                                                <label style="display: flex; align-items: center; font-weight: 600; margin-bottom: 8px; font-size: 14px;">
                                                    <span style="margin-right: 6px;">🌐</span> <?php esc_html_e( 'Translation Mode', 'ai-news-auto-publisher' ); ?>
                                                </label>
                                                <div style="display: flex; gap: 20px;">
                                                    <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
                                                        <input type="radio" name="ainap_settings[translation_mode]" value="single" class="ainap-trans-mode" <?php checked($translation_mode, 'single'); ?>>
                                                        <span style="font-weight: 500;"><?php esc_html_e('Single Language', 'ai-news-auto-publisher'); ?></span>
                                                    </label>
                                                    <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
                                                        <input type="radio" name="ainap_settings[translation_mode]" value="multi" class="ainap-trans-mode" <?php checked($translation_mode, 'multi'); ?>>
                                                        <span style="font-weight: 500;"><?php esc_html_e('Multi Language', 'ai-news-auto-publisher'); ?></span>
                                                    </label>
                                                </div>
                                                <p class="description" id="ainap-trans-mode-desc-single" style="margin-top: 6px; <?php echo $translation_mode === 'single' ? '' : 'display:none;'; ?>">
                                                    <?php esc_html_e('Best for websites publishing in one target language.', 'ai-news-auto-publisher'); ?>
                                                </p>
                                                <p class="description" id="ainap-trans-mode-desc-multi" style="margin-top: 6px; <?php echo $translation_mode === 'multi' ? '' : 'display:none;'; ?>">
                                                    <?php esc_html_e('Translate each generated article into up to two languages automatically.', 'ai-news-auto-publisher'); ?>
                                                </p>
                                            </div>

                                            <!-- Single Language Target -->
                                            <div id="ainap-trans-single-wrap" style="margin-bottom: 20px; transition: all 0.3s; <?php echo $translation_mode === 'single' ? '' : 'display:none;'; ?>">
                                                <label for="ainap_target_lang_single" style="display: flex; align-items: center; font-weight: 600; margin-bottom: 8px; font-size: 14px;">
                                                    <span style="margin-right: 6px;">🎯</span> <?php esc_html_e( 'Target Language', 'ai-news-auto-publisher' ); ?>
                                                </label>
                                                <select id="ainap_target_lang_single" name="ainap_settings[target_lang_single]" style="width: 100%; max-width: 400px; padding: 6px;">
                                                    <option value="same" <?php selected($target_lang_single, 'same'); ?>><?php esc_html_e('Auto Detect & Keep Source', 'ai-news-auto-publisher'); ?></option>
                                                    <?php foreach ( $langs as $code => $name ) : ?>
                                                        <option value="<?php echo esc_attr($code); ?>" <?php selected($target_lang_single, $code); ?>><?php echo esc_html($name); ?></option>
                                                    <?php endforeach; ?>
                                                </select>
                                            </div>

                                            <!-- Multi Language Target -->
                                            <div id="ainap-trans-multi-wrap" style="margin-bottom: 20px; transition: all 0.3s; <?php echo $translation_mode === 'multi' ? '' : 'display:none;'; ?>">
                                                <label style="display: flex; align-items: center; font-weight: 600; margin-bottom: 8px; font-size: 14px;">
                                                    <span style="margin-right: 6px;">🌎</span> <?php esc_html_e( 'Target Languages', 'ai-news-auto-publisher' ); ?>
                                                </label>
                                                <div style="position: relative; max-width: 400px;">
                                                    <input type="text" id="ainap-multi-search" placeholder="<?php esc_attr_e('Search languages...', 'ai-news-auto-publisher'); ?>" style="width: 100%; margin-bottom: 10px; padding: 6px 8px;">
                                                    <div style="border: 1px solid #8c8f94; max-height: 200px; overflow-y: auto; padding: 10px; border-radius: 4px; background: #fff;" id="ainap-multi-list">
                                                        <?php foreach ( $langs as $code => $name ) : ?>
                                                            <label class="ainap-multi-item" style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px; cursor: pointer;">
                                                                <input type="checkbox" name="ainap_settings[target_langs_multi][]" value="<?php echo esc_attr($code); ?>" class="ainap-multi-checkbox" <?php checked(in_array($code, $target_langs_multi)); ?>>
                                                                <span class="ainap-multi-name"><?php echo esc_html($name); ?></span>
                                                            </label>
                                                        <?php endforeach; ?>
                                                    </div>
                                                </div>
                                                <p id="ainap-multi-error" style="color: #d63638; font-weight: 600; margin-top: 8px; display: none;"></p>
                                            </div>
                                        </div>

                                        <script>
                                        document.addEventListener("DOMContentLoaded", function() {
                                            const modeRadios = document.querySelectorAll(".ainap-trans-mode");
                                            const singleWrap = document.getElementById("ainap-trans-single-wrap");
                                            const multiWrap = document.getElementById("ainap-trans-multi-wrap");
                                            const descSingle = document.getElementById("ainap-trans-mode-desc-single");
                                            const descMulti = document.getElementById("ainap-trans-mode-desc-multi");

                                            modeRadios.forEach(radio => {
                                                radio.addEventListener("change", function() {
                                                    if (this.value === "single") {
                                                        singleWrap.style.display = "block";
                                                        descSingle.style.display = "block";
                                                        multiWrap.style.display = "none";
                                                        descMulti.style.display = "none";
                                                    } else {
                                                        singleWrap.style.display = "none";
                                                        descSingle.style.display = "none";
                                                        multiWrap.style.display = "block";
                                                        descMulti.style.display = "block";
                                                    }
                                                });
                                            });

                                            const searchInput = document.getElementById("ainap-multi-search");
                                            const items = document.querySelectorAll(".ainap-multi-item");
                                            const checkboxes = document.querySelectorAll(".ainap-multi-checkbox");
                                            const errorMsg = document.getElementById("ainap-multi-error");
                                            const form = singleWrap.closest("form");

                                            if (searchInput) {
                                                searchInput.addEventListener("input", function() {
                                                    const filter = this.value.toLowerCase();
                                                    items.forEach(item => {
                                                        const text = item.querySelector(".ainap-multi-name").textContent.toLowerCase();
                                                        item.style.display = text.includes(filter) ? "flex" : "none";
                                                    });
                                                });
                                            }

                                            checkboxes.forEach(cb => {
                                                cb.addEventListener("change", function() {
                                                    const checkedCount = document.querySelectorAll(".ainap-multi-checkbox:checked").length;
                                                    if (checkedCount > 2) {
                                                        this.checked = false;
                                                        errorMsg.textContent = "You can select up to 2 target languages.";
                                                        errorMsg.style.display = "block";
                                                        setTimeout(() => errorMsg.style.display = "none", 3000);
                                                    }
                                                });
                                            });

                                            if (form) {
                                                form.addEventListener("submit", function(e) {
                                                    const isMulti = document.querySelector(".ainap-trans-mode:checked").value === "multi";
                                                    if (isMulti) {
                                                        const checkedCount = document.querySelectorAll(".ainap-multi-checkbox:checked").length;
                                                        if (checkedCount === 0) {
                                                            e.preventDefault();
                                                            errorMsg.textContent = "Please select at least one language.";
                                                            errorMsg.style.display = "block";
                                                        } else if (checkedCount > 2) {
                                                            e.preventDefault();
                                                            errorMsg.textContent = "You can select up to 2 target languages.";
                                                            errorMsg.style.display = "block";
                                                        }
                                                    }
                                                });
                                            }
                                        });
                                        </script>

                                    <?php else : ?>
                                        <div style="background: #eef2ff; padding: 15px; border-radius: 8px; border-left: 4px solid #6366f1; max-width: 32rem;">
                                            <strong style="color: #4338ca; display: block; margin-bottom: 5px;"><?php esc_html_e( 'Pro Feature: Multilingual Publishing', 'ai-news-auto-publisher' ); ?></strong>
                                            <p style="margin: 0; font-size: 13px;"><?php esc_html_e( 'Translate your news automatically into English, Spanish, Arabic, and 40+ other languages. Publish dual-language content simultaneously for a global audience.', 'ai-news-auto-publisher' ); ?></p>
                                            <p style="margin-top: 10px; font-weight: 600;"><a href="https://jeehad.pro" target="_blank" style="color: #6366f1; text-decoration: none;"><?php esc_html_e( 'Get Pro License Key →', 'ai-news-auto-publisher' ); ?></a></p>
                                        </div>
                                    <?php endif; ?>
                                </td>
                            </tr>
                            <!-- Google Instant Indexing & Search Engine SEO Setup Section -->`;

if(regex.test(content)) {
    fs.writeFileSync('src/plugin-files.ts', content.replace(regex, replacement));
    console.log('HTML replacement successful');
} else {
    console.log('Regex not found');
}
