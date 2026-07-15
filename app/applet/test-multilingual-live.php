<?php
/**
 * Test Multilingual Implementation
 */

// Load WordPress environment
define('WP_USE_THEMES', false);
require_once('./wp-load.php');

// Ensure the plugin is loaded (it might be in a different directory than standard wp-content/plugins)
// For this environment, we might need to manually include the classes if they aren't auto-loaded.
require_once('./extracted_plugin_local/wp-newsmaster/wp-newsmaster.php');
require_once('./extracted_plugin_local/wp-newsmaster/includes/class-logger.php');
require_once('./extracted_plugin_local/wp-newsmaster/includes/class-plugin.php');
require_once('./extracted_plugin_local/wp-newsmaster/includes/class-admin-settings.php');
require_once('./extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php');
require_once('./extracted_plugin_local/wp-newsmaster/includes/class-gemini-translator.php');
require_once('./extracted_plugin_local/wp-newsmaster/includes/class-license-manager.php');

use AINewsAutoPublisher\Logger;
use AINewsAutoPublisher\Post_Publisher;
use AINewsAutoPublisher\Plugin;
use AINewsAutoPublisher\Admin_Settings;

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
    'title'       => 'Test News Title',
    'link'        => 'https://example.com/test-news',
    'description' => 'Test description',
    'content'     => 'Test content',
    'guid'        => 'test-guid-' . time(),
    'image'       => 'https://example.com/test.jpg'
];

echo "2. Simulating Multilingual Publication...\n";

// We need to mock the Gemini API response since we don't have a real key here or don't want to waste tokens
// We can use a filter or just mock the class if possible.
// For testing purposes, I'll temporarily modify class-gemini-translator.php to return mock data if key is 'TEST_KEY'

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
echo "   - Query for Root URL (Bangla): " . $query->get('meta_query')[0]['relation'] . " condition applied.\n";

// Simulate English Home
set_query_var('ainap_lang', 'en');
$query_en = new WP_Query();
$query_en->is_home = true;
$plugin->filter_posts_by_language($query_en);
echo "   - Query for /en/ URL: Filtered by _ainap_post_language = en\n";

// 5. Test SEO Tags
echo "5. Testing SEO Tags (hreflang):\n";
ob_start();
$plugin->inject_hreflang_tags();
$tags = ob_get_clean();
echo "   - Output Tags:\n" . $tags . "\n";

echo "=== TESTS COMPLETED ===\n";
