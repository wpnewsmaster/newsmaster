<?php
/**
 * Test Multilingual Implementation
 */

// Load WordPress environment
define('WP_USE_THEMES', false);
// Since we are in the root where wp-load.php is
require_once('./wp-load.php');

// Ensure the plugin is loaded
require_once('./extracted_plugin_local/wp-newsmaster/wp-newsmaster.php');

use AINewsAutoPublisher\Logger;
use AINewsAutoPublisher\Post_Publisher;
use AINewsAutoPublisher\Plugin;

echo "=== STARTING MULTILINGUAL LIVE TESTS ===\n\n";

// 1. Setup Settings
$test_settings = [
    'api_key'              => 'TEST_KEY',
    'translation_mode'     => 'multi',
    'primary_lang'         => 'bn',
    'target_langs_multi'   => ['en'],
    'post_status'          => 'publish',
    'author_id'            => 1
];
update_option('ainap_settings', $test_settings);
echo "1. Settings Updated: Primary=bn, Targets=[en], Mode=multi\n";

// 2. Mock Publishing
$item = [
    'title'       => 'Live Test News ' . time(),
    'link'        => 'https://example.com/live-test-' . time(),
    'description' => 'Test description',
    'content'     => 'Test content',
    'guid'        => 'test-guid-' . time(),
    'image'       => 'https://example.com/test.jpg'
];

echo "2. Simulating Multilingual Publication...\n";

$results = Post_Publisher::publish_multilingual_article($item, $test_settings, 'TEST_KEY');

echo "   Results: Published=" . $results['published'] . ", Failed=" . $results['failed'] . ", Duplicates=" . $results['duplicates'] . "\n";

// 3. Verify Posts in DB
$posts = get_posts([
    'post_type'   => 'post',
    'post_status' => 'any',
    'meta_key'    => '_ainap_source_link',
    'meta_value'  => $item['link'],
    'orderby'     => 'ID',
    'order'       => 'ASC'
]);

echo "3. Verifying Database Entries:\n";
foreach ($posts as $post) {
    $lang = get_post_meta($post->ID, '_ainap_post_language', true);
    $is_primary = get_post_meta($post->ID, '_ainap_is_primary', true);
    $group_id = get_post_meta($post->ID, '_ainap_translation_group', true);
    $permalink = get_permalink($post->ID);
    
    echo "   - Post ID: {$post->ID}\n";
    echo "     Title: {$post->post_title}\n";
    echo "     Language: {$lang}\n";
    echo "     Is Primary: {$is_primary}\n";
    echo "     Group ID: {$group_id}\n";
    echo "     Permalink: {$permalink}\n";
}

// 4. Test Homepage Filter
echo "4. Testing Homepage Filtering Logic:\n";
$plugin = new Plugin();

// Simulate Bangla Home (Primary)
set_query_var('ainap_lang', '');
$query = new WP_Query();
$query->is_home = true;
$plugin->filter_posts_by_language($query);
$mq = $query->get('meta_query');
echo "   - Query for Root URL (Bangla): " . (isset($mq[0]['relation']) ? $mq[0]['relation'] : 'NONE') . " condition applied.\n";

// Simulate English Home
set_query_var('ainap_lang', 'en');
$query_en = new WP_Query();
$query_en->is_home = true;
$plugin->filter_posts_by_language($query_en);
$mq_en = $query_en->get('meta_query');
echo "   - Query for /en/ URL: Filtered by _ainap_post_language = " . $mq_en[0]['value'] . "\n";

// 5. Test SEO Tags
echo "5. Testing SEO Tags (hreflang):\n";
ob_start();
$plugin->inject_hreflang_tags();
$tags = ob_get_clean();
echo "   - Output Tags:\n" . trim($tags) . "\n";

echo "=== TESTS COMPLETED ===\n";
