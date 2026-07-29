<?php
require_once 'wp-load.php';
$pool = [
    [
        'id' => 'test-id-1',
        'key' => 'AIzaSyTest1',
        'enabled' => true
    ],
    [
        'id' => 'test-id-2',
        'key' => 'AIzaSyTest2',
        'enabled' => true
    ]
];
update_option('ainap_gemini_key_pool', $pool);

echo "Initial pool:\n";
print_r(get_option('ainap_gemini_key_pool'));

\AINAP\Includes\Key_Pool_Manager::delete_key('test-id-1');

echo "\nAfter delete test-id-1:\n";
print_r(get_option('ainap_gemini_key_pool'));
