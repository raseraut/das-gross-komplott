<?php
/**
 * Plugin Name: Das große Komplott
 * Description: WordPress-Fassung der Website das-grosse-komplott.de mit 21-Punkte-Darstellung und den zugehörigen PDF-Anlagen.
 * Version: 1.0.0
 * Author: Website-Projekt Das große Komplott
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * Text Domain: das-grosse-komplott
 */

if (!defined('ABSPATH')) {
    exit;
}

define('DGK_VERSION', '1.0.0');
define('DGK_FILE', __FILE__);
define('DGK_DIR', plugin_dir_path(__FILE__));
define('DGK_URL', plugin_dir_url(__FILE__));

function dgk_enqueue_assets() {
    if (is_admin()) {
        return;
    }
    global $post;
    if ($post instanceof WP_Post && has_shortcode($post->post_content, 'das_grosse_komplott')) {
        wp_enqueue_style('das-grosse-komplott', DGK_URL . 'assets/site.css', array(), DGK_VERSION);
        wp_enqueue_script('das-grosse-komplott-anlage19', DGK_URL . 'assets/anlage19.js', array(), DGK_VERSION, true);
    }
}
add_action('wp_enqueue_scripts', 'dgk_enqueue_assets');

function dgk_render_site() {
    $file = DGK_DIR . 'content.html';
    if (!is_readable($file)) {
        return '<p>Die Website-Inhalte konnten nicht geladen werden.</p>';
    }
    $html = file_get_contents($file);
    $docs_url = trailingslashit(DGK_URL . 'assets/dokumente');
    $html = str_replace('{{DOKUMENTE_URL}}', esc_url($docs_url), $html);
    return $html;
}
add_shortcode('das_grosse_komplott', 'dgk_render_site');

function dgk_activate() {
    $page = get_page_by_path('das-grosse-komplott');
    if (!$page) {
        $page_id = wp_insert_post(array(
            'post_title'   => 'Das große Komplott',
            'post_name'    => 'das-grosse-komplott',
            'post_content' => '[das_grosse_komplott]',
            'post_status'  => 'publish',
            'post_type'    => 'page',
        ));
    } else {
        $page_id = $page->ID;
        if (strpos($page->post_content, '[das_grosse_komplott]') === false) {
            wp_update_post(array(
                'ID' => $page_id,
                'post_content' => '[das_grosse_komplott]',
            ));
        }
    }

    if (!is_wp_error($page_id) && $page_id) {
        update_option('dgk_page_id', (int) $page_id);
        // Make the converted website the WordPress front page.
        update_option('show_on_front', 'page');
        update_option('page_on_front', (int) $page_id);
    }
}
register_activation_hook(__FILE__, 'dgk_activate');

function dgk_plugin_action_links($links) {
    $page_id = (int) get_option('dgk_page_id');
    if ($page_id) {
        array_unshift($links, '<a href="' . esc_url(get_permalink($page_id)) . '">Website ansehen</a>');
    }
    return $links;
}
add_filter('plugin_action_links_' . plugin_basename(__FILE__), 'dgk_plugin_action_links');
