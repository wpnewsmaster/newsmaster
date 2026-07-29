<?php
$file = 'extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php';
$content = file_get_contents($file);

// Ensure SEO_Validator dependency check
$content = str_replace(
    'SEO_Validator::validate_and_autofix(',
    "(class_exists('AINAP\\\\Includes\\\\SEO_Validator') ? \AINAP\Includes\SEO_Validator::validate_and_autofix(",
    $content
);
$content = str_replace(
    ', [ \'original_title\' => $item[\'title\'] ] );',
    ', [ \'original_title\' => $item[\'title\'] ] ) : $rewritten);',
    $content
);

$content = str_replace(
    'SEO_Validator::check_quality_thresholds(',
    "(class_exists('AINAP\\\\Includes\\\\SEO_Validator') ? \AINAP\Includes\SEO_Validator::check_quality_thresholds(",
    $content
);
$content = str_replace(
    ', $settings );',
    ', $settings ) : [ \'pass\' => true, \'reason\' => \'\' ]);',
    $content
);

file_put_contents($file, $content);
?>
