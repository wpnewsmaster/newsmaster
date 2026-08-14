<?php
/**
 * Plugin Name: WP NewsMaster ZIP Upload Debugger (MU-Plugin)
 * Description: Logs exact WP_Error code, error data, ZipArchive status, and server upload metrics during plugin installation.
 * Version: 1.0.0
 * Author: AI Studio Diagnostic Tool
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

// 1. Hook into upgrader_source_selection to log check_package errors
add_filter( 'upgrader_source_selection', function( $source, $remote_source, $upgrader, $hook_extra ) {
    if ( is_wp_error( $source ) ) {
        error_log( '=== WP NEWSMASTER UPLOAD DEBUG: UPGRADER_SOURCE_SELECTION ERROR ===' );
        error_log( 'Error Code: ' . $source->get_error_code() );
        error_log( 'Error Message: ' . $source->get_error_message() );
        error_log( 'Error Data: ' . print_r( $source->get_error_data(), true ) );
    } else {
        error_log( '=== WP NEWSMASTER UPLOAD DEBUG: UPGRADER_SOURCE_SELECTION SUCCESS ===' );
        error_log( 'Source Directory: ' . $source );
        error_log( 'Remote Source Directory: ' . $remote_source );
    }
    return $source;
}, 10, 4 );

// 2. Hook into upgrader_process_complete or upgrader_post_install
add_filter( 'upgrader_post_install', function( $response, $hook_extra, $result ) {
    if ( is_wp_error( $response ) ) {
        error_log( '=== WP NEWSMASTER UPLOAD DEBUG: UPGRADER_POST_INSTALL ERROR ===' );
        error_log( 'Error Code: ' . $response->get_error_code() );
        error_log( 'Error Message: ' . $response->get_error_message() );
        error_log( 'Error Data: ' . print_r( $response->get_error_data(), true ) );
    }
    return $response;
}, 10, 3 );

// 3. Log Upload Request Diagnostics whenever a plugin upload POST happens
if ( isset( $_SERVER['REQUEST_METHOD'] ) && 'POST' === $_SERVER['REQUEST_METHOD'] && isset( $_FILES['pluginzip'] ) ) {
    error_log( '===========================================================' );
    error_log( '=== WP NEWSMASTER ZIP UPLOAD DIAGNOSTIC SNAPSHOT ===' );
    error_log( '===========================================================' );
    
    // $_FILES Inspection
    error_log( '1. $_FILES["pluginzip"]: ' . print_r( $_FILES['pluginzip'], true ) );
    
    $tmp_file = $_FILES['pluginzip']['tmp_name'] ?? '';
    if ( ! empty( $tmp_file ) && file_exists( $tmp_file ) ) {
        error_log( '2. Temp File Size: ' . filesize( $tmp_file ) . ' bytes' );
        error_log( '3. Temp File MIME Type: ' . ( function_exists( 'mime_content_type' ) ? mime_content_type( $tmp_file ) : 'mime_content_type missing' ) );
        
        // ZipArchive Open Test
        if ( class_exists( 'ZipArchive' ) ) {
            $zip = new ZipArchive();
            $open_res = $zip->open( $tmp_file, ZipArchive::CHECKCONS );
            error_log( '4. ZipArchive::open() Return Code: ' . var_export( $open_res, true ) );
            if ( true === $open_res ) {
                error_log( '   ZipArchive Files Count: ' . $zip->numFiles );
                for ( $i = 0; $i < min( 10, $zip->numFiles ); $i++ ) {
                    $stat = $zip->statIndex( $i );
                    error_log( "   - File [$i]: " . ( $stat['name'] ?? 'unknown' ) . ' (' . ( $stat['size'] ?? 0 ) . ' bytes)' );
                }
                $zip->close();
            } else {
                // Decode common ZipArchive error codes
                $err_map = array(
                    ZipArchive::ER_EXISTS => 'ER_EXISTS (File already exists)',
                    ZipArchive::ER_INCONS => 'ER_INCONS (Zip archive inconsistent/corrupted)',
                    ZipArchive::ER_INVAL  => 'ER_INVAL (Invalid argument)',
                    ZipArchive::ER_MEMORY => 'ER_MEMORY (Memory allocation failure)',
                    ZipArchive::ER_NOENT  => 'ER_NOENT (No such file)',
                    ZipArchive::ER_NOZIP  => 'ER_NOZIP (Not a zip archive - truncated/corrupted)',
                    ZipArchive::ER_OPEN   => 'ER_OPEN (Can\'t open file)',
                    ZipArchive::ER_READ   => 'ER_READ (Read error)',
                    ZipArchive::ER_SEEK   => 'ER_SEEK (Seek error)',
                );
                error_log( '   ZipArchive Error Name: ' . ( $err_map[ $open_res ] ?? 'Unknown ZipArchive code: ' . $open_res ) );
            }
        } else {
            error_log( '4. ZipArchive Class: NOT AVAILABLE! (PHP ext-zip is disabled/missing)' );
        }
    } else {
        error_log( '2. Temp File Status: File does NOT exist at ' . $tmp_file . ' (PHP upload failed or PHP error code: ' . ( $_FILES['pluginzip']['error'] ?? 'N/A' ) . ')' );
    }
    
    // PHP & Server Limits
    error_log( '5. extension_loaded("zip"): ' . var_export( extension_loaded( 'zip' ), true ) );
    error_log( '6. class_exists("ZipArchive"): ' . var_export( class_exists( 'ZipArchive' ), true ) );
    error_log( '7. upload_max_filesize: ' . ini_get( 'upload_max_filesize' ) );
    error_log( '8. post_max_size: ' . ini_get( 'post_max_size' ) );
    error_log( '9. memory_limit: ' . ini_get( 'memory_limit' ) );
    
    // System Directories & Permissions
    $sys_temp = sys_get_temp_dir();
    error_log( '10. sys_get_temp_dir(): ' . $sys_temp );
    error_log( '11. is_writable(sys_get_temp_dir()): ' . var_export( is_writable( $sys_temp ), true ) );
    
    $upgrade_dir = defined( 'WP_CONTENT_DIR' ) ? WP_CONTENT_DIR . '/upgrade' : '';
    error_log( '12. WP upgrade dir: ' . $upgrade_dir );
    error_log( '13. is_writable(WP upgrade dir): ' . var_export( is_writable( $upgrade_dir ), true ) );
    error_log( '===========================================================' );
}
