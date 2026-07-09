<?php
$settings = [];
$settings['target_lang1'] = 'same';
$settings['target_lang2'] = 'none';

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
print_r(compact('translation_mode', 'target_lang_single', 'target_langs_multi'));
