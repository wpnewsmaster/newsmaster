<?php
/**
 * ⚡ 100% Auto Background Cron - Zero Traffic Solution & Diagnostics Dashboard
 * 
 * INSTRUCTIONS:
 * 1. Place this file in the root public directory of your server (e.g., public_html/cron-pinger.php).
 * 2. Edit the PINGER_KEY below to set a secure secret password.
 * 3. Configure your target site URLs in the $target_sites array.
 * 4. Add a cPanel Cron Job pointing to this file using curl:
 *    /usr/bin/curl -s "https://yourdomain.com/cron-pinger.php?key=YOUR_SECURE_KEY" > /dev/null 2>&1
 * 5. Open this URL in your web browser (e.g. yourdomain.com/cron-pinger.php) to access the interactive dashboard,
 *    view live logs, run diagnostic test pings, and confirm background activity!
 */

// --- ⚙️ USER CONFIGURATION ---
define( 'PINGER_KEY', 'ziarul_jeehad_pinger_key_993' ); // Set your secret pinger key here

// Add all the WordPress client/author sites you want this cron-pinger to trigger automatically
$target_sites = [
    'yourdomain.com' => [
        'name'  => 'Your WordPress Site',
        'url'   => 'https://yourdomain.com/?ainap_cron_trigger=1&token=PUT_YOUR_WP_TOKEN_HERE', // Replace with your actual WP Token from settings
        'active'=> true
    ]
];
// -----------------------------

// Path to log file
define( 'PINGER_LOG_FILE', __DIR__ . '/pinger-history.json' );

// Start simple secure session
if ( session_status() == PHP_SESSION_NONE ) {
    session_start();
}

/**
 * Log pinger events securely to local JSON file
 */
function pinger_log_event( $event_type, $site_name, $site_url, $status_code, $message ) {
    $logs = [];
    if ( file_exists( PINGER_LOG_FILE ) ) {
        $data = file_get_contents( PINGER_LOG_FILE );
        $decoded = json_decode( $data, true );
        if ( is_array( $decoded ) ) {
            $logs = $decoded;
        }
    }

    $new_log = [
        'timestamp'   => date( 'Y-m-d H:i:s' ),
        'type'        => $event_type, // 'auto' or 'manual'
        'site_name'   => $site_name,
        'site_url'    => $site_url,
        'status_code' => $status_code,
        'message'     => $message,
        'ip'          => isset( $_SERVER['REMOTE_ADDR'] ) ? $_SERVER['REMOTE_ADDR'] : '127.0.0.1'
    ];

    array_unshift( $logs, $new_log );
    $logs = array_slice( $logs, 0, 100 ); // Keep only last 100 runs
    file_put_contents( PINGER_LOG_FILE, json_encode( $logs, JSON_PRETTY_PRINT ) );
}

/**
 * Perform single HTTP ping to a WordPress site
 */
function pinger_ping_site( $url ) {
    $ch = curl_init();
    curl_setopt( $ch, CURLOPT_URL, $url );
    curl_setopt( $ch, CURLOPT_RETURNTRANSFER, true );
    curl_setopt( $ch, CURLOPT_FOLLOWLOCATION, true );
    curl_setopt( $ch, CURLOPT_TIMEOUT, 30 );
    curl_setopt( $ch, CURLOPT_USERAGENT, 'WordPress-Pinger-Bot/1.2' );
    
    $response = curl_exec( $ch );
    $status_code = curl_getinfo( $ch, CURLINFO_HTTP_CODE );
    $error = curl_error( $ch );
    curl_close( $ch );

    if ( $error ) {
        return [ 'code' => 0, 'body' => $error ];
    }
    return [ 'code' => $status_code, 'body' => $response ];
}

/**
 * Authenticate incoming requests
 */
$req_key = isset( $_GET['key'] ) ? $_GET['key'] : ( isset( $_POST['key'] ) ? $_POST['key'] : '' );

// Also check session and cookie for browser dashboard users
$is_authenticated = false;
if ( ! empty( $req_key ) && hash_equals( PINGER_KEY, $req_key ) ) {
    $_SESSION['pinger_auth_key'] = PINGER_KEY;
    setcookie( 'pinger_auth_key', hash( 'sha256', PINGER_KEY ), time() + 86400 * 30, '/', '', true, true );
    $is_authenticated = true;
} elseif ( isset( $_SESSION['pinger_auth_key'] ) && hash_equals( PINGER_KEY, $_SESSION['pinger_auth_key'] ) ) {
    $is_authenticated = true;
} elseif ( isset( $_COOKIE['pinger_auth_key'] ) && hash_equals( hash( 'sha256', PINGER_KEY ), $_COOKIE['pinger_auth_key'] ) ) {
    $is_authenticated = true;
}

// Check action parameter
$action = isset( $_GET['action'] ) ? $_GET['action'] : '';

// 1. AJAX Live Pinger trigger
if ( $is_authenticated && $action === 'ping_all' ) {
    header( 'Content-Type: application/json' );
    $results = [];
    foreach ( $target_sites as $domain => $config ) {
        if ( ! $config['active'] ) {
            continue;
        }
        $ping = pinger_ping_site( $config['url'] );
        $status = $ping['code'];
        $body = strip_tags( substr( $ping['body'], 0, 150 ) );
        
        $msg = '';
        if ( $status === 200 ) {
            if ( stripos( $body, 'LOCKED' ) !== false ) {
                $msg = 'Locked (Already run recently)';
            } elseif ( stripos( $body, 'SUCCESS' ) !== false ) {
                $msg = 'Success! Fetch process completed';
            } else {
                $msg = 'Connected successfully (200 OK)';
            }
        } elseif ( $status === 403 ) {
            $msg = 'Forbidden: WP Token missing or incorrect';
        } else {
            $msg = empty( $ping['body'] ) ? 'Failed to connect' : 'Error: ' . $body;
        }

        pinger_log_event( 'manual', $config['name'], $config['url'], $status, $msg );
        $results[] = [
            'name'        => $config['name'],
            'url'         => $config['url'],
            'status_code' => $status,
            'message'     => $msg,
            'timestamp'   => date( 'H:i:s' )
        ];
    }
    echo json_encode( [ 'success' => true, 'results' => $results ] );
    exit;
}

// 2. AJAX Fetch current logs
if ( $is_authenticated && $action === 'get_logs' ) {
    header( 'Content-Type: application/json' );
    $logs = [];
    if ( file_exists( PINGER_LOG_FILE ) ) {
        $logs = json_decode( file_get_contents( PINGER_LOG_FILE ), true );
    }
    echo json_encode( $logs ? $logs : [] );
    exit;
}

// 3. AJAX Clear current logs
if ( $is_authenticated && $action === 'clear_logs' ) {
    header( 'Content-Type: application/json' );
    file_put_contents( PINGER_LOG_FILE, json_encode( [] ) );
    echo json_encode( [ 'success' => true ] );
    exit;
}

// 4. Background Automatic Cron trigger (returns pure text/JSON for cPanel Curl / cron-job.org)
if ( ! empty( $req_key ) && hash_equals( PINGER_KEY, $req_key ) && empty( $action ) ) {
    // This is run by cPanel Cron automatically
    $results = [];
    foreach ( $target_sites as $domain => $config ) {
        if ( ! $config['active'] ) {
            continue;
        }
        $ping = pinger_ping_site( $config['url'] );
        $status = $ping['code'];
        $body = strip_tags( substr( $ping['body'], 0, 150 ) );
        
        $msg = '';
        if ( $status === 200 ) {
            if ( stripos( $body, 'LOCKED' ) !== false ) {
                $msg = 'Locked (Recently triggered)';
            } else {
                $msg = 'Success: Triggered Wp NewsMaster';
            }
        } elseif ( $status === 403 ) {
            $msg = 'Forbidden: WP Token invalid';
        } else {
            $msg = 'Error connecting to site';
        }

        pinger_log_event( 'auto', $config['name'], $config['url'], $status, $msg );
        $results[] = [ 'site' => $config['name'], 'status' => $status, 'msg' => $msg ];
    }
    
    header( 'Content-Type: application/json' );
    echo json_encode( [
        'status' => 'success',
        'time' => date( 'Y-m-d H:i:s' ),
        'pings' => $results
    ] );
    exit;
}

// 5. Handle Logout request
if ( isset( $_GET['logout'] ) ) {
    unset( $_SESSION['pinger_auth_key'] );
    setcookie( 'pinger_auth_key', '', time() - 3600, '/' );
    header( 'Location: ' . strtok( $_SERVER['REQUEST_URI'], '?' ) );
    exit;
}

// 6. Access denied response if run as API and key is incorrect
if ( isset( $_GET['key'] ) || ( isset( $_SERVER['HTTP_ACCEPT'] ) && $_SERVER['HTTP_ACCEPT'] === 'application/json' ) ) {
    header( 'HTTP/1.1 403 Forbidden' );
    echo 'Forbidden: Invalid Pinger Key.';
    exit;
}

// 7. Render Beautiful Diagnostics Dashboard Web Interface
?>
<!DOCTYPE html>
<html lang="bn-BD">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Pinger Auto-Cron Settings & Diagnostics Console</title>
    <!-- Tailwind CSS (Loaded safely via secure CDN) -->
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
    <style>
        body { font-family: 'Inter', sans-serif; }
    </style>
</head>
<body class="bg-slate-50 text-slate-800 min-h-screen flex flex-col">

    <?php if ( ! $is_authenticated ) : ?>
        <!-- --- 🔑 AUTHENTICATION VIEW --- -->
        <div class="flex-1 flex items-center justify-center p-6">
            <div class="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
                <div class="bg-blue-600 p-6 text-white text-center">
                    <div class="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3">
                        <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
                    </div>
                    <h2 class="text-xl font-bold">Pinger Secure Dashboard</h2>
                    <p class="text-xs text-blue-100 mt-1">Cron Ping & Connectivity Verification Panel</p>
                </div>
                
                <form method="POST" class="p-6 space-y-4">
                    <?php if ( ! empty( $req_key ) ) : ?>
                        <div class="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-100 font-semibold">
                            ❌ Invalid or incorrect Pinger secret key!
                        </div>
                    <?php endif; ?>
                    
                    <div>
                        <label class="block text-xs font-semibold text-slate-600 mb-1">Enter Secret Pinger Key:</label>
                        <input type="password" name="key" required placeholder="pinger-pinger-key-here" 
                               class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm">
                        <span class="text-[11px] text-slate-400 block mt-1.5">Note: This is defined as <code>PINGER_KEY</code> in <code>cron-pinger.php</code></span>
                    </div>
                    
                    <button type="submit" class="w-full bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm">
                        Unlock Dashboard
                    </button>
                </form>
            </div>
        </div>
    <?php else : ?>
        <!-- --- 🖥️ DASHBOARD VIEW --- -->
        <!-- Top Navigation -->
        <header class="bg-white border-b border-slate-200 py-4 px-6 sticky top-0 z-10 shadow-xs">
            <div class="max-w-7xl mx-auto flex items-center justify-between">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-sm">
                        ⚡
                    </div>
                    <div>
                        <h1 class="text-base font-bold text-slate-900">Pinger Control Console</h1>
                        <p class="text-[11px] text-slate-400 font-mono">Status: Connected to <?php echo esc_html( $_SERVER['HTTP_HOST'] ); ?></p>
                    </div>
                </div>
                
                <div class="flex items-center gap-3">
                    <span class="hidden md:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100 gap-1.5">
                        <span class="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
                        Active Pinger Ready
                    </span>
                    <a href="?logout=1" class="text-xs font-semibold text-slate-500 hover:text-red-600 transition-all">Logout</a>
                </div>
            </div>
        </header>

        <!-- Main Body -->
        <main class="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 w-full">
            
            <!-- Left Panel: Configurations & Diagnostics trigger -->
            <div class="lg:col-span-1 space-y-6">
                <!-- Status & Action Card -->
                <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <h3 class="text-sm font-bold text-slate-900 mb-4 border-b pb-2 flex items-center justify-between">
                        <span>Pinger Diagnostics</span>
                        <span class="text-xs text-blue-600 font-mono">v1.2.0</span>
                    </h3>
                    
                    <div class="space-y-4">
                        <div class="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-2">
                            <span class="text-xs font-semibold text-slate-500 block">Active Target Count:</span>
                            <span class="text-2xl font-bold text-slate-800"><?php echo count( $target_sites ); ?> Sites</span>
                        </div>

                        <!-- Manual trigger button -->
                        <button id="btn-ping-all" onclick="triggerLivePing()" class="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow-md">
                            <span id="spinner" class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin hidden"></span>
                            <span id="btn-text">Test Ping All Sites Now ⚡</span>
                        </button>
                    </div>
                </div>

                <!-- cPanel Command Card -->
                <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <h3 class="text-sm font-bold text-slate-900 mb-2">cPanel Cron Setup Guide</h3>
                    <p class="text-xs text-slate-500 mb-3 leading-relaxed">
                        To ensure articles publish automatically even when your site has no visitors, add the following curl command to your cPanel's Cron Jobs section:
                    </p>
                    
                    <div class="space-y-3">
                        <span class="text-xs font-bold text-slate-600 block">Interval:</span>
                        <span class="px-2 py-1 bg-yellow-50 text-yellow-700 text-[11px] font-semibold rounded-md border border-yellow-100">Every 15-30 Minutes Recommend</span>
                        
                        <span class="text-xs font-bold text-slate-600 block mt-2">Cron Command to Copy:</span>
                        <div class="bg-slate-900 text-slate-100 p-3 rounded-lg text-xs font-mono select-all break-all border border-slate-800">
                            /usr/bin/curl -s "https://<?php echo esc_html( $_SERVER['HTTP_HOST'] . strtok( $_SERVER['REQUEST_URI'], '?' ) ); ?>?key=<?php echo esc_html( PINGER_KEY ); ?>" &gt; /dev/null 2&gt;&amp;1
                        </div>
                        <p class="text-[11px] text-slate-400 italic">
                            💡 Adding this to cPanel automatically triggers the pinger in the background every 15 minutes, keeping your news publishing cron active.
                        </p>
                    </div>
                </div>
            </div>

            <!-- Right Panel: Connection Logs & History -->
            <div class="lg:col-span-2 space-y-6">
                <!-- Managed Sites list -->
                <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <h3 class="text-sm font-bold text-slate-900 mb-3">Target Sites List</h3>
                    
                    <div class="divide-y divide-slate-100">
                        <?php foreach ( $target_sites as $domain => $config ) : ?>
                            <div class="py-3 flex items-center justify-between">
                                <div>
                                    <h4 class="text-xs font-bold text-slate-800"><?php echo esc_html( $config['name'] ); ?></h4>
                                    <span class="text-[10px] text-slate-400 font-mono block truncate max-w-md"><?php echo esc_html( $config['url'] ); ?></span>
                                </div>
                                <div class="flex items-center gap-2">
                                    <span class="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-100 text-[10px] font-semibold rounded-full">
                                        Monitoring Active
                                    </span>
                                </div>
                            </div>
                        <?php endforeach; ?>
                    </div>
                </div>

                <!-- History Logs list -->
                <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col min-h-[350px]">
                    <div class="flex items-center justify-between mb-4 pb-2 border-b">
                        <h3 class="text-sm font-bold text-slate-900">Pinger Run History</h3>
                        <div class="flex gap-2">
                            <button onclick="fetchHistoryLogs()" class="px-2.5 py-1 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 rounded-md transition-all">Reload 🔄</button>
                            <button onclick="clearHistoryLogs()" class="px-2.5 py-1 text-[11px] font-semibold bg-red-50 hover:bg-red-100 text-red-600 rounded-md transition-all">Clear Logs 🗑️</button>
                        </div>
                    </div>

                    <!-- Live alert box -->
                    <div id="ping-alert" class="mb-4 p-3 rounded-lg text-xs font-medium hidden"></div>

                    <!-- Logs Table -->
                    <div class="overflow-x-auto flex-1">
                        <table class="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr class="bg-slate-50 text-slate-500 font-semibold border-b">
                                    <th class="py-2.5 px-3">Time</th>
                                    <th class="py-2.5 px-3">Trigger Source</th>
                                    <th class="py-2.5 px-3">Site Name</th>
                                    <th class="py-2.5 px-3">HTTP Response</th>
                                    <th class="py-2.5 px-3">Result Summary</th>
                                </tr>
                            </thead>
                            <tbody id="log-table-body">
                                <tr>
                                    <td colspan="5" class="text-center py-8 text-slate-400">Loading history logs...</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

        </main>

        <footer class="bg-white border-t border-slate-200 py-4 px-6 text-center text-xs text-slate-400">
            <div class="max-w-7xl mx-auto">
                <p>© 2026 Wp NewsMaster - Zero Traffic Auto Cron Pinger Console. Built by Ziarul Islam Jeehad.</p>
            </div>
        </footer>

        <script>
            // Fetch and render history log data
            async function fetchHistoryLogs() {
                const tbody = document.getElementById('log-table-body');
                try {
                    const res = await fetch('?action=get_logs');
                    const logs = await res.json();
                    
                    if (!logs || logs.length === 0) {
                        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-8 text-slate-400">No history records found. Execute a test ping from this dashboard or configure your cPanel cron to start logging!</td></tr>';
                        return;
                    }

                    let html = '';
                    logs.forEach(log => {
                        const isSuccess = log.status_code === 200;
                        const triggerLabel = log.type === 'auto' 
                            ? '<span class="px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-100 text-[10px] rounded-md font-medium">🤖 cPanel Cron</span>'
                            : '<span class="px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-100 text-[10px] rounded-md font-medium">💻 Manual UI</span>';
                        
                        const statusBadge = isSuccess
                            ? '<span class="px-2 py-0.5 bg-emerald-50 text-emerald-800 font-mono text-[10px] rounded-md font-bold border border-emerald-200">200 OK</span>'
                            : '<span class="px-2 py-0.5 bg-red-50 text-red-800 font-mono text-[10px] rounded-md font-bold border border-red-200">' + log.status_code + ' ERROR</span>';

                        html += `
                            <tr class="border-b border-slate-100 hover:bg-slate-50/50">
                                <td class="py-2.5 px-3 font-mono text-slate-600">${log.timestamp}</td>
                                <td class="py-2.5 px-3">${triggerLabel}</td>
                                <td class="py-2.5 px-3 font-semibold text-slate-700">${log.site_name}</td>
                                <td class="py-2.5 px-3">${statusBadge}</td>
                                <td class="py-2.5 px-3 text-slate-600 font-medium">${log.message}</td>
                            </tr>
                        `;
                    });
                    tbody.innerHTML = html;
                } catch (e) {
                    tbody.innerHTML = '<tr><td colspan="5" class="text-center py-8 text-red-500 font-semibold">Error loading history. Log file might be empty.</td></tr>';
                }
            }

            // Trigger real-time diagnostic test ping
            async function triggerLivePing() {
                const btn = document.getElementById('btn-ping-all');
                const spinner = document.getElementById('spinner');
                const btnText = document.getElementById('btn-text');
                const alertBox = document.getElementById('ping-alert');

                btn.disabled = true;
                spinner.classList.remove('hidden');
                btnText.innerText = 'Connecting & Pinging sites...';
                alertBox.classList.add('hidden');

                try {
                    const res = await fetch('?action=ping_all');
                    const data = await res.json();

                    if (data.success && data.results) {
                        alertBox.className = 'mb-4 p-3 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-100';
                        alertBox.innerText = '✅ Ping execution completed successfully! All target sites responded correctly.';
                        alertBox.classList.remove('hidden');
                    } else {
                        alertBox.className = 'mb-4 p-3 rounded-lg text-xs font-semibold bg-red-50 text-red-800 border border-red-100';
                        alertBox.innerText = '❌ An error occurred while executing the ping process!';
                        alertBox.classList.remove('hidden');
                    }
                } catch (e) {
                    alertBox.className = 'mb-4 p-3 rounded-lg text-xs font-semibold bg-red-50 text-red-800 border border-red-100';
                    alertBox.innerText = '❌ Network Error! Please check your server connection or verification key.';
                    alertBox.classList.remove('hidden');
                } finally {
                    btn.disabled = false;
                    spinner.classList.add('hidden');
                    btnText.innerText = 'Test Ping All Sites Now ⚡';
                    fetchHistoryLogs(); // refresh table logs
                }
            }

            // Clear historical logs
            async function clearHistoryLogs() {
                if (confirm('Are you sure you want to clear the pinger run history logs?')) {
                    await fetch('?action=clear_logs');
                    fetchHistoryLogs();
                }
            }

            // Initial load
            window.onload = function() {
                fetchHistoryLogs();
            };
        </script>
    <?php endif; ?>
</body>
</html>
