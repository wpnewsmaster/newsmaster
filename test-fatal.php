<?php
global $wp_query;
$wp_query = null;
function get_query_var($var) { global $wp_query; return $wp_query->get($var); }
get_query_var('test');
