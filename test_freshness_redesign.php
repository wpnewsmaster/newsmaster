<?php
require_once __DIR__ . '/wp-load.php';

use AINAP\Includes\Gemini_Translator;
use AINAP\Includes\Post_Publisher;

echo "========================================================\n";
echo "LIVE RUNTIME PROOF TEST: EVENT TIMELINESS & FRESHNESS\n";
echo "========================================================\n\n";

// Test Case 1: Fresh News Article with Historical Context (e.g. Current UK politics referencing 2019)
$fresh_article = [
    'title' => 'UK Prime Minister Announces New Economic Strategy Amid Global Shift',
    'body'  => 'London — The Prime Minister has today unveiled a landmark economic policy aimed at boosting domestic manufacturing and green energy investments across the United Kingdom. Speaking at Parliament today, officials outlined a multi-billion pound initiative. While critics point back to economic challenges faced during the 2019 general election and previous administration policies, ministers emphasized that today\'s announcement represents a fresh chapter and immediate response to current inflation trends.',
    'pubDate' => date('r'),
];

echo "[TEST 1] Testing Fresh News with Historical Background...\n";
$current_date = date('F j, Y');
echo "Current Date: {$current_date}\n";
echo "Source Title: {$fresh_article['title']}\n";

$translator = new Gemini_Translator();
$res1 = $translator->rewrite_article(
    $fresh_article['title'],
    $fresh_article['body'],
    'en',
    'same',
    [],
    'test_trace_fresh_001'
);

if (is_wp_error($res1)) {
    echo "ERROR: Gemini API call failed: " . $res1->get_error_message() . "\n";
} else {
    echo "--- Gemini Returned JSON Metadata ---\n";
    echo "title: " . $res1['title'] . "\n";
    echo "event_status: " . $res1['event_status'] . "\n";
    echo "event_status_reason: " . $res1['event_status_reason'] . "\n";
    echo "is_historical: " . ($res1['is_historical'] ? 'TRUE' : 'FALSE') . "\n";
    
    // Evaluate Post_Publisher Decision logic
    $should_reject = ($res1['event_status'] === 'ARCHIVAL_NEWS' || ($res1['is_historical'] === true && !in_array($res1['event_status'], ['CURRENT_EVENT', 'ONGOING_EVENT', 'HISTORICAL_REFERENCE_ONLY'])));
    $decision = $should_reject ? 'REJECT' : 'ALLOW & PUBLISH';
    echo "Publish Decision: {$decision}\n";
    if (!$should_reject) {
        echo "RESULT: PASSED (Fresh news allowed despite 2019 reference)\n";
    } else {
        echo "RESULT: FAILED (Fresh news falsely rejected)\n";
    }
}

echo "\n--------------------------------------------------------\n\n";

// Test Case 2: Archival News from 2019 (Pure Archival News with no current development)
$archival_article = [
    'title' => 'Theresa May Resigns as Conservative Leader in 2019 Brexit Crisis',
    'body'  => 'London, May 24, 2019 — Theresa May announced today she will step down as Conservative leader on Friday June 7, ending a three-year tenure as prime minister dominated by Brexit turmoil. Delivering an emotional speech outside 10 Downing Street, May admitted regret at failing to deliver Brexit after three defeated deal attempts.',
    'pubDate' => 'Fri, 24 May 2019 10:00:00 +0000',
];

echo "[TEST 2] Testing Archival 2019 News...\n";
echo "Source Title: {$archival_article['title']}\n";

$res2 = $translator->rewrite_article(
    $archival_article['title'],
    $archival_article['body'],
    'en',
    'same',
    [],
    'test_trace_archival_002'
);

if (is_wp_error($res2)) {
    echo "ERROR: Gemini API call failed: " . $res2->get_error_message() . "\n";
} else {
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
}

echo "\n========================================================\n";
