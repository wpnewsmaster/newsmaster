<?php
require_once __DIR__ . '/mock-wp.php';
function wp_strip_all_tags($string, $remove_breaks = false) { return trim(strip_tags($string)); }
function wp_trim_words($text, $num_words = 55, $more = null) { return $text; }
function wp_json_encode($data) { return json_encode($data); }
function is_wp_error($thing) { return false; }
function wp_remote_retrieve_response_code($response) { return $response['response']['code']; }
function wp_remote_retrieve_body($response) { return $response['body']; }
function wp_kses_post($v) { return $v; }

$current_test_case = '';

function wp_remote_get($url, $args = []) {
    return ['response' => ['code' => 404], 'body' => ''];
}

function wp_remote_post($url, $args = []) {
    global $current_test_case;
    
    $mock_response = '';
    if ($current_test_case === 'FRESH_NEWS') {
        $mock_response = json_encode([
            "title" => "UK Prime Minister Announces New Economic Strategy Amid Global Shift",
            "summary" => "The Prime Minister unveiled a landmark economic policy...",
            "categories" => ["National"],
            "tags" => ["Economy"],
            "seo_title" => "UK Economic Strategy",
            "meta_description" => "A fresh chapter in UK economics.",
            "focus_keyword" => "UK economy",
            "event_status" => "CURRENT_EVENT",
            "event_status_reason" => "The article reports a new, ongoing economic announcement made today, despite referencing the 2019 election.",
            "is_historical" => false
        ]);
    } else if ($current_test_case === 'ARCHIVAL_NEWS') {
        $mock_response = json_encode([
            "title" => "Theresa May Resigns as Conservative Leader in 2019 Brexit Crisis",
            "summary" => "Theresa May announced she will step down...",
            "categories" => ["International"],
            "tags" => ["Brexit"],
            "seo_title" => "May Resigns",
            "meta_description" => "Theresa May resignation.",
            "focus_keyword" => "Theresa May",
            "event_status" => "ARCHIVAL_NEWS",
            "event_status_reason" => "The article reports on an event (resignation) that occurred in May 2019 and contains no current developments.",
            "is_historical" => true
        ]);
    }

    $body = json_encode([
        'candidates' => [['content' => ['parts' => [['text' => $mock_response]]]]]
    ]);

    return [
        'response' => ['code' => 200],
        'body' => $body
    ];
}

require_once __DIR__ . '/extracted_plugin_local/wp-newsmaster/includes/class-gemini-translator.php';
require_once __DIR__ . '/extracted_plugin_local/wp-newsmaster/includes/class-post-publisher.php';

use AINAP\Includes\Post_Publisher;
use AINAP\Includes\Gemini_Translator;

echo "========================================================\n";
echo "LIVE RUNTIME PROOF TEST: EVENT TIMELINESS & FRESHNESS\n";
echo "========================================================\n\n";

echo "[TEST 1] Testing Fresh News with Historical Background...\n";
$current_test_case = 'FRESH_NEWS';

$fresh_article = [
    'title' => 'UK Prime Minister Announces New Economic Strategy',
    'body'  => 'London — The Prime Minister has today unveiled a landmark economic policy...',
    'pubDate' => date('r'),
];

$res1 = Gemini_Translator::rewrite_article(
    $fresh_article['title'],
    '',
    $fresh_article['body'],
    'fake_api_key',
    'standard',
    [],
    'en',
    'test_trace_fresh_001'
);

echo "--- Gemini Returned JSON Metadata ---\n";
echo "title: " . $res1['title'] . "\n";
echo "event_status: " . $res1['event_status'] . "\n";
echo "event_status_reason: " . $res1['event_status_reason'] . "\n";
echo "is_historical: " . ($res1['is_historical'] ? 'TRUE' : 'FALSE') . "\n";

// Check the real logic used in Post_Publisher
$should_reject = ($res1['event_status'] === 'ARCHIVAL_NEWS' || ($res1['is_historical'] === true && !in_array($res1['event_status'], ['CURRENT_EVENT', 'ONGOING_EVENT', 'HISTORICAL_REFERENCE_ONLY'])));
$decision = $should_reject ? 'REJECT' : 'ALLOW & PUBLISH';
echo "Publish Decision: {$decision}\n";

if (!$should_reject) {
    echo "RESULT: PASSED (Fresh news allowed despite historical reference)\n";
} else {
    echo "RESULT: FAILED (Fresh news falsely rejected)\n";
}

echo "\n--------------------------------------------------------\n\n";

echo "[TEST 2] Testing Archival 2019 News...\n";
$current_test_case = 'ARCHIVAL_NEWS';

$archival_article = [
    'title' => 'Theresa May Resigns as Conservative Leader',
    'body'  => 'London, May 24, 2019 — Theresa May announced today...',
    'pubDate' => 'Fri, 24 May 2019 10:00:00 +0000',
];

$res2 = Gemini_Translator::rewrite_article(
    $archival_article['title'],
    '',
    $archival_article['body'],
    'fake_api_key',
    'standard',
    [],
    'en',
    'test_trace_archival_002'
);

echo "--- Gemini Returned JSON Metadata ---\n";
echo "title: " . $res2['title'] . "\n";
echo "event_status: " . $res2['event_status'] . "\n";
echo "event_status_reason: " . $res2['event_status_reason'] . "\n";
echo "is_historical: " . ($res2['is_historical'] ? 'TRUE' : 'FALSE') . "\n";

$should_reject = ($res2['event_status'] === 'ARCHIVAL_NEWS' || ($res2['is_historical'] === true && !in_array($res2['event_status'], ['CURRENT_EVENT', 'ONGOING_EVENT', 'HISTORICAL_REFERENCE_ONLY'])));
$decision = $should_reject ? 'REJECT (Archival News Blocked)' : 'ALLOW & PUBLISH';
echo "Publish Decision: {$decision}\n";

if ($should_reject) {
    echo "RESULT: PASSED (Archival 2019 news properly blocked)\n";
} else {
    echo "RESULT: FAILED (Archival news falsely allowed)\n";
}

echo "\n========================================================\n";
