<?php
$content = file_get_contents('audit-phase3.php');
$content = str_replace('global $wpdb; $wpdb = new stdClass(); $wpdb->prefix = "wp_"; $wpdb->prepare = function(){return "";}; $wpdb->get_var = function(){return false;}; $wpdb->delete = function(){};', 'class MockWPDB { public $prefix = "wp_"; public function prepare(){return "";} public function get_var(){return false;} public function delete(){} } global $wpdb; $wpdb = new MockWPDB();', $content);
file_put_contents('audit-phase3.php', $content);
