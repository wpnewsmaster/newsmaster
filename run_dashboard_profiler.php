<?php
/**
 * Live Dashboard Performance Profiler & Forensic Audit
 */

// 1. Setup profiling arrays
$timeline = [];
$total_queries = 0;
$total_http_requests = 0;

// Helper function to log timeline milestones
function profile_checkpoint($name, $metadata = []) {
    global $timeline;
    $time = microtime(true);
    $mem = memory_get_usage();
    $timeline[] = [
        'name' => $name,
        'time' => $time,
        'memory' => $mem,
        'metadata' => $metadata
    ];
}

profile_checkpoint('Profiler Bootstrap');

// 2. Include the mock WordPress bootstrap
if ( file_exists( __DIR__ . '/wp-admin/mock-wp-bootstrap.php' ) ) {
    require_once __DIR__ . '/wp-admin/mock-wp-bootstrap.php';
} else {
    die("Error: mock-wp-bootstrap.php not found.\n");
}

profile_checkpoint('WordPress Mock Bootstrapped');

// 3. Include the main plugin entry point
if ( file_exists( __DIR__ . '/stable-plugin/wp-newsmaster.php' ) ) {
    require_once __DIR__ . '/stable-plugin/wp-newsmaster.php';
} else {
    die("Error: stable-plugin/wp-newsmaster.php not found.\n");
}

profile_checkpoint('Plugin Bootstrapped');

// 4. Force transient cache misses to simulate first load / cold state
delete_transient( 'ainap_queue_stats_cache' );
delete_transient( 'ainap_plugin_update_info' );

// Populate some mock logs in our options so we have realistic load sizes
$mock_logs = [];
for ( $i = 0; $i < 100; $i++ ) {
    $mock_logs[] = [
        'time' => date( 'Y-m-d H:i:s', time() - $i * 60 ),
        'type' => ( $i % 10 === 0 ) ? 'error' : 'info',
        'trace_id' => 'TR-' . uniqid(),
        'message' => ( $i % 10 === 0 ) ? 'Gemini API Error: Quota exceeded (429)' : 'Article published successfully'
    ];
}
update_option( 'ainap_system_logs', $mock_logs );

// 5. Profile each key function called during page render
$functions_to_profile = [
    'License_Manager::is_activated' => function() {
        return \AINAP\Includes\License_Manager::is_activated();
    },
    'License_Manager::get_license_data' => function() {
        return \AINAP\Includes\License_Manager::get_license_data();
    },
    'Queue_Manager::get_queue_stats' => function() {
        return \AINAP\Includes\Queue_Manager::get_queue_stats();
    },
    'Logger::get_logs (10)' => function() {
        // First call with argument
        return \AINAP\Includes\Logger::get_logs( 10 );
    },
    'Logger::get_logs (all)' => function() {
        // Second call without arguments
        return \AINAP\Includes\Logger::get_logs();
    },
    'get_option (ainap_settings)' => function() {
        return get_option( 'ainap_settings', [] );
    },
    'get_option (ainap_production_metrics)' => function() {
        return get_option( 'ainap_production_metrics', [] );
    }
];

$profile_results = [];
foreach ( $functions_to_profile as $name => $fn ) {
    // Clear caches where applicable
    if ( $name === 'Queue_Manager::get_queue_stats' ) {
        delete_transient( 'ainap_queue_stats_cache' );
    }
    
    $start_q = isset($GLOBALS['wpdb']->num_queries) ? $GLOBALS['wpdb']->num_queries : 0;
    $start_t = microtime(true);
    $start_m = memory_get_usage();
    
    // Call the function
    $res = $fn();
    
    $end_t = microtime(true);
    $end_m = memory_get_usage();
    $end_q = isset($GLOBALS['wpdb']->num_queries) ? $GLOBALS['wpdb']->num_queries : 0;
    
    $duration_ms = ( $end_t - $start_t ) * 1000;
    $queries_run = $end_q - $start_q;
    $mem_used = $end_m - $start_m;
    
    $profile_results[] = [
        'name' => $name,
        'duration_ms' => $duration_ms,
        'memory_bytes' => $mem_used,
        'queries' => $queries_run,
        'blocking' => ($queries_run > 0 || $duration_ms > 1.0) ? 'YES' : 'NO'
    ];
}

// 6. Capture full dashboard HTML rendering
profile_checkpoint('Before Dashboard Render');
$start_render_queries = isset($GLOBALS['wpdb']->num_queries) ? $GLOBALS['wpdb']->num_queries : 0;

ob_start();
$settings_page = new \AINAP\Includes\Admin_Settings();
$settings_page->render_settings_page();
$output_html = ob_get_clean();

$end_render_queries = isset($GLOBALS['wpdb']->num_queries) ? $GLOBALS['wpdb']->num_queries : 0;
profile_checkpoint('After Dashboard Render', [
    'queries' => $end_render_queries - $start_render_queries,
    'html_length' => strlen($output_html)
]);

// Sort function profiles from slowest to fastest
usort($profile_results, function($a, $b) {
    return $b['duration_ms'] <=> $a['duration_ms'];
});

// Calculate metrics
$total_render_time_ms = 0;
$timeline_len = count($timeline);
if ($timeline_len > 2) {
    $total_render_time_ms = ($timeline[$timeline_len-1]['time'] - $timeline[0]['time']) * 1000;
}

// Write a clean audit report to raw_search.txt or console output
echo "====================================================================================\n";
echo "            MANDATORY PERFORMANCE FORENSIC INVESTIGATION & AUDIT\n";
echo "====================================================================================\n\n";

echo "--- CORE METRICS ---\n";
echo "Total Page Render Time: " . round($total_render_time_ms, 2) . " ms\n";
echo "Total Peak Memory: " . size_format(memory_get_peak_usage()) . "\n";
echo "Total SQL Queries Executed: " . $GLOBALS['wpdb']->num_queries . "\n";
echo "Total Remote HTTP Requests: " . $total_http_requests . "\n\n";

echo "--- DETAILED RENDERING EXECUTION TIMELINE ---\n";
for ($i = 0; $i < count($timeline); $i++) {
    $step = $timeline[$i];
    $elapsed = ($i > 0) ? ($step['time'] - $timeline[$i-1]['time']) * 1000 : 0;
    $queries_meta = isset($step['metadata']['queries']) ? " | Queries: " . $step['metadata']['queries'] : "";
    $html_meta = isset($step['metadata']['html_length']) ? " | HTML Length: " . $step['metadata']['html_length'] . " bytes" : "";
    echo sprintf("[%d] %-30s | Elap: %8.2f ms | Mem: %10s%s%s\n", 
        $i + 1, 
        $step['name'], 
        $elapsed, 
        size_format($step['memory']),
        $queries_meta,
        $html_meta
    );
}
echo "\n";

echo "--- FUNCTION CALL AUDIT (SORTED FROM SLOWEST TO FASTEST) ---\n";
echo sprintf("%-40s | %-12s | %-12s | %-10s | %-10s\n", "Function Name", "Duration (ms)", "Memory (bytes)", "Queries", "Blocking?");
echo str_repeat("-", 95) . "\n";
foreach ($profile_results as $p) {
    echo sprintf("%-40s | %12.4f | %12d | %10d | %-10s\n", 
        $p['name'], 
        $p['duration_ms'], 
        $p['memory_bytes'], 
        $p['queries'], 
        $p['blocking']
    );
}
echo "====================================================================================\n";
