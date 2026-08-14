<?php
namespace AINAP\Includes;

if ( ! defined( 'ABSPATH' ) ) exit;

class Localization {
    private static $instance = null;
    private $dictionary = [];
    private $cache_key = 'ainap_localization_dictionary_cached';
    private $request_cache = [];

    private function __construct() {
        $this->load_dictionary();
    }

    public static function get_instance() {
        if ( null === self::$instance ) self::$instance = new self();
        return self::$instance;
    }

    private function load_dictionary() {
        $cached = wp_cache_get( $this->cache_key, 'ainap' );
        if ( false !== $cached ) {
            $this->dictionary = $cached;
            return;
        }

        $defaults = [
            'en' => [
                'আরও পড়ুন' => 'Read More',
                'read more' => 'Read More',
                'read_more' => 'Read More',
                'পূর্ববর্তী' => 'Previous',
                'পরবর্তী' => 'Next',
                'পূর্ববর্তী পোস্ট' => 'Previous Post',
                'পরবর্তী পোস্ট' => 'Next Post',
                'সবগুলো দেখুন' => 'View All',
                'সব দেখুন' => 'View All',
                'সর্বশেষ খবর' => 'Latest Posts',
                'সর্বশেষ পোস্ট' => 'Latest Posts',
                'জনপ্রিয় পোস্ট' => 'Popular Posts',
                'আর্কাইভ' => 'Archives',
                'অনুসন্ধান' => 'Search',
                'খুঁজুন' => 'Search',
                'অনুসন্ধান করুন...' => 'Search...',
                'প্রচ্ছদ' => 'Home',
                'হোম' => 'Home',
                'বিভাগ' => 'Category',
                'ট্যাগ' => 'Tag',
                'শেয়ার করুন' => 'Share',
                'মন্তব্য' => 'Comments',
                'কোন মন্তব্য নেই' => 'No Comments',
                '১টি মন্তব্য' => '1 Comment',
                'পোস্ট করেছেন' => 'Posted by',
                'তারিখে পোস্ট করা হয়েছে' => 'Posted on',
                'কপিরাইট' => 'Copyright',
                'সর্বস্বত্ব সংরক্ষিত' => 'All Rights Reserved',
            ],
            'hi' => [
                'আরও পড়ুন' => 'और पढ़ें',
                'read more' => 'और पढ़ें',
                'read_more' => 'और पढ़ें',
                'পূর্ববর্তী' => 'पिछला',
                'পরবর্তী' => 'अगला',
                'পূর্ববর্তী পোস্ট' => 'पिछला पोस्ट',
                'পরবর্তী পোস্ট' => 'अगला पोस्ट',
                'সবগুলো দেখুন' => 'सभी देखें',
                'সব দেখুন' => 'सभी देखें',
                'সর্বশেষ খবর' => 'नवीनतम पोस्ट',
                'সর্বশেষ পোস্ট' => 'नवीनतम पोस्ट',
                'জনপ্রিয় পোস্ট' => 'लोकप्रिय पोस्ट',
                'আর্কাইভ' => 'पुरालेख',
                'অনুসন্ধান' => 'खोजें',
                'খুঁজুন' => 'खोजें',
                'অনুসন্ধান করুন...' => 'खोजें...',
                'প্রচ্ছদ' => 'होम',
                'হোম' => 'होम',
                'বিভাগ' => 'श्रेणी',
                'ট্যাগ' => 'टैग',
                'শেয়ার করুন' => 'शेयर करें',
                'মন্তব্য' => 'टिप्पणियाँ',
                'কোন মন্তব্য নেই' => 'कोई टिप्पणी नहीं',
                '১টি মন্তব্য' => '1 टिप्पणी',
                'পোস্ট করেছেন' => 'द्वारा पोस्ट किया गया',
                'তারিখে POST করা হয়েছে' => 'पर प्रविष्ट किया',
                'কপিরাইট' => 'कॉपीराइट',
                'সর্বস্বত্ব সংরক্ষিত' => 'सर्वाधिकार सुरक्षित',
            ],
            'id' => [
                'আরও পড়ুন' => 'Baca Selengkapnya',
                'read more' => 'Baca Selengkapnya',
                'read_more' => 'Baca Selengkapnya',
                'পূর্ববর্তী' => 'Sebelumnya',
                'পরবর্তী' => 'Berikutnya',
                'পূর্ববর্তী পোস্ট' => 'Posting Sebelumnya',
                'পরবর্তী পোস্ট' => 'Posting Berikutnya',
                'সবগুলো দেখুন' => 'Lihat Semua',
                'সব দেখুন' => 'Lihat Semua',
                'সর্বশেষ খবর' => 'Postingan Terbaru',
                'সর্বশেষ পোস্ট' => 'Postingan Terbaru',
                'জনপ্রিয় পোস্ট' => 'Postingan Populer',
                'আর্কাইভ' => 'Arsip',
                'অনুসন্ধান' => 'Cari',
                'খুঁজুন' => 'Cari',
                'অনুসন্ধান করুন...' => 'Cari...',
                'প্রচ্ছদ' => 'Beranda',
                'হোম' => 'Beranda',
                'বিভাগ' => 'Kategori',
                'ট্যাগ' => 'Tag',
                'শেয়ার করুন' => 'Bagikan',
                'মন্তব্য' => 'Komentar',
                'কোন মন্তব্য নেই' => 'Tidak Ada Komentar',
                '১টি মন্তব্য' => '1 Komentar',
                'পোস্ট করেছেন' => 'Diposting oleh',
                'তারিখে পোস্ট করা হয়েছে' => 'Diposting pada',
                'কপিরাইট' => 'Hak Cipta',
                'সর্বস্বত্ব সংরক্ষিত' => 'Semua Hak Dilindungi',
            ]
        ];

        $stored = get_option( 'ainap_localization_dictionary', [] );
        $this->dictionary = is_array($stored) && !empty($stored) ? array_merge($defaults, $stored) : $defaults;
        wp_cache_set( $this->cache_key, $this->dictionary, 'ainap', HOUR_IN_SECONDS );
    }

    public function translate( $text, $lang ) {
        if ( isset( $this->request_cache[$lang][$text] ) ) {
            return $this->request_cache[$lang][$text];
        }

        if ( isset( $this->dictionary[$lang][$text] ) && ! empty( $this->dictionary[$lang][$text] ) ) {
            $this->request_cache[$lang][$text] = $this->dictionary[$lang][$text];
            return $this->dictionary[$lang][$text];
        }
        
        $this->request_cache[$lang][$text] = $text;
        return $text;
    }

    public function get_dictionary() {
        return $this->dictionary;
    }

    public static function clear_cache() {
        wp_cache_delete( 'ainap_localization_dictionary_cached', 'ainap' );
    }
}
