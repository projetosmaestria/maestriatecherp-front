<?php
/**
 * The header for Astra Theme.
 *
 * This is the template that displays all of the <head> section and everything up until <div id="content">
 *
 * @link https://developer.wordpress.org/themes/basics/template-files/#template-partials
 *
 * @package Astra
 * @since 1.0.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit; // Exit if accessed directly.
}

?><!DOCTYPE html>
<?php astra_html_before(); ?>
<html <?php language_attributes(); ?>>
<head>
	
	<meta name="facebook-domain-verification" content="qrdmb6r9pnp6r6h4t3wjlbwqk1ot1z" />
	
<?php astra_head_top(); ?>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="profile" href="https://gmpg.org/xfn/11">

<?php wp_head(); ?>
<?php astra_head_bottom(); ?>
	<!-- Facebook Pixel Code -->
<script>
  !function(f,b,e,v,n,t,s)
  {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};
  if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
  n.queue=[];t=b.createElement(e);t.async=!0;
  t.src=v;s=b.getElementsByTagName(e)[0];
  s.parentNode.insertBefore(t,s)}(window, document,'script',
  'https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', '296763829012577');
  fbq('track', 'PageView');
</script>
<noscript><img height="1" width="1" style="display:none"
  src="https://www.facebook.com/tr?id=296763829012577&ev=PageView&noscript=1"
/></noscript>
<!-- End Facebook Pixel Code -->
	<meta name="google-site-verification" content="o_vlXeuv4XCWnTNxgayCJ_xzx3TNtT_OJlnX2zfZGHo" />

	<!-- Support Button -->

	<script src='https://webchat-api.builder4bots.com.br/widget?config=eyJjaGFubmVsSWQiOiIzZTIwNGQ1Ny0wZGRiLTQ1NjMtODcyMC1hOWNlMmMyZDU2MGMiLCJ0b2tlbiI6IkgwcmJzc0hhc1E4QUZibXlZOWtkRzFiNkxXUDJMeURid1g1dzZIdmlBaXVEeHJjNk9Uc29nU2llR2E5OWNYaE4iLCJ1cmwiOiJodHRwczovL2FwcDMubWt0emFwLmNvbS5ici9hcGkvdjEvbmV3Y2hhdC8zNjk2LzNlMjA0ZDU3LTBkZGItNDU2My04NzIwLWE5Y2UyYzJkNTYwYyJ9&display=widget'></script>

</head>
	
<script type="text/javascript" async src="https://d335luupugsy2.cloudfront.net/js/loader-scripts/80b1559f-3828-4c5e-9bd0-6c221e1b7d0c-loader.js" ></script>

<body <?php astra_schema_body(); ?> <?php body_class(); ?>>
<?php astra_body_top(); ?>
<?php wp_body_open(); ?>
<div 
<?php
	echo astra_attr(
		'site',
		array(
			'id'    => 'page',
			'class' => 'hfeed site',
		)
	);
	?>
>
	<a class="skip-link screen-reader-text" href="#content"><?php echo esc_html( astra_default_strings( 'string-header-skip-link', false ) ); ?></a>
	<?php 
	astra_header_before(); 

	astra_header(); 

	astra_header_after();

	astra_content_before(); 
	?>
	<div id="content" class="site-content">
		<div class="ast-container">
		<?php astra_content_top(); ?>