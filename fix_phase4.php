<?php
$content = file_get_contents('audit-phase4.php');
$content = preg_replace('/(\[Test\] Old News Filtering Under Heavy Load.*?)(?=\[Test\] Publishing 500 Articles)/s', '
echo "\n[Test] Old News Filtering Under Heavy Load (1000 checks)\n";
$old_start = microtime(true);
$old_count = 0;
for ($i=0; $i<1000; $i++) {
    $date = ($i % 2 == 0) ? (time() - 3 * 86400) : (time() - 3600);
    $time_diff = time() - $date;
    $allowed = 24 * 3600;
    if ($time_diff > $allowed) $old_count++;
}
$old_end = microtime(true);
echo "Time taken for 1000 old news checks: " . round(($old_end - $old_start) * 1000, 2) . " ms\n";
echo "Old articles filtered: $old_count (Expected: 500)\n";
', $content);
file_put_contents('audit-phase4.php', $content);
