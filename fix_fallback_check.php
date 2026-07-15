<?php
$content = file_get_contents('audit-phase3.php');
$content = str_replace('if (strpos($call[\'url\'], \'gemini-3.1-pro-preview\') !== false) $pro_called = true;', 'if (strpos($call[\'url\'], \'gemini-3.5-flash\') !== false) $pro_called = true;', $content);
file_put_contents('audit-phase3.php', $content);
