<?php
/*
Plugin Name: AI Search Bar
Description: AI-powered search bar with WooCommerce sync
Version: 1.0
Author: You
*/

// Add admin menu page
add_action('admin_menu', function() {
    error_log("admin_menu hook fired");
    add_menu_page(
        'AI Search Bar Sync',
        'AI Search Sync',
        'manage_options',
        'ai-search-bar-sync',
        'ai_search_bar_sync_page',
        'dashicons-update',
        21
    );
});

function ai_search_bar_sync_page() {
    ?>
    <div class="wrap">
        <h1>AI Search Bar - Product Sync</h1>
        <p>Sync your WooCommerce products to the AI Search backend.</p>
        <button id="sync-products-btn" class="button button-primary">Sync Products</button>
        <div id="sync-status" style="margin-top:15px;"></div>
    </div>
    <?php
}

// Enqueue admin JS only on our admin page
add_action('admin_enqueue_scripts', function($hook) {
    if ($hook === 'toplevel_page_ai-search-bar-sync') {
        wp_enqueue_script(
            'ai-search-bar-admin-js',
            plugin_dir_url(__FILE__) . 'assets/ai-search-bar-admin.js',
            ['jquery'],
            null,
            true
        );
        wp_localize_script('ai-search-bar-admin-js', 'AISearchSync', [
            'ajax_url' => admin_url('admin-ajax.php'),
            'nonce'    => wp_create_nonce('ai_search_sync_nonce'),
        ]);
    }
});

wp_enqueue_script(
    'ai-search-bar-js',
    plugin_dir_url(__FILE__) . 'assets/ai-search-bar.js',
    ['jquery'],
    null,
    true
);


// AJAX handler for syncing products
add_action('wp_ajax_ai_search_sync_run', function() {
    check_ajax_referer('ai_search_sync_nonce', 'nonce');

    $batch_size = 10;
    $offset = intval($_POST['offset'] ?? 0);

    $products = wc_get_products([
        'limit'  => $batch_size,
        'status' => 'publish',
        'offset' => $offset,
    ]);

    if (empty($products)) {
        wp_send_json_success(['done' => true]);
    }

    $batch_data = [];
    foreach ($products as $product) {
        $batch_data[] = [
    'id'          => (string) $product->get_id(),
    'name'        => $product->get_name(),
    'description' => $product->get_description(),
    'price'       => floatval($product->get_price()),
    'sku'         => $product->get_sku(),
    'thumbnail'   => wp_get_attachment_url($product->get_image_id())
];

    }

    $response = wp_remote_post('https://api.optmis.yachts/upsert', [
        'headers' => ['Content-Type' => 'application/json'],
        'body'    => json_encode($batch_data),
        'timeout' => 30,
    ]);

    if (is_wp_error($response)) {
        wp_send_json_error(['message' => $response->get_error_message()]);
    }

    $code = wp_remote_retrieve_response_code($response);
    if ($code !== 200) {
        wp_send_json_error(['message' => "HTTP status $code"]);
    }

    wp_send_json_success(['done' => false, 'next_offset' => $offset + $batch_size, 'count' => count($products)]);
});

// Render Search bar
add_shortcode('ai_search_bar', function() {
    ob_start();
    ?>
    <div class="ai-search-wrapper">
        <input type="text" id="ai-search-input" placeholder="Search products..." autocomplete="off"/>
        <div id="ai-search-dropdown" class="ai-search-dropdown"></div>
    </div>
    <?php
    return ob_get_clean();
});


