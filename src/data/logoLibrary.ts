import {
  siAliexpress,
  siAndroid,
  siApple,
  siApplemusic,
  siApplepay,
  siAsana,
  siBehance,
  siBitcoin,
  siBuymeacoffee,
  siCalendly,
  siCashapp,
  siCloudflare,
  siDailymotion,
  siDiscord,
  siDocker,
  siDribbble,
  siDropbox,
  siEbay,
  siEthereum,
  siEtsy,
  siFacebook,
  siFigma,
  siFirefox,
  siGithub,
  siGitlab,
  siGmail,
  siGoogle,
  siGooglechrome,
  siGoogledrive,
  siGooglemaps,
  siGooglemeet,
  siGooglepay,
  siHubspot,
  siInstagram,
  siLine,
  siLinktree,
  siLinux,
  siMastercard,
  siMedium,
  siMessenger,
  siNetflix,
  siNotion,
  siPatreon,
  siPaypal,
  siPinterest,
  siProtonmail,
  siReddit,
  siRevolut,
  siSafari,
  siShopify,
  siSignal,
  siSnapchat,
  siSoundcloud,
  siSpotify,
  siSquarespace,
  siStackoverflow,
  siStripe,
  siSubstack,
  siTarget,
  siTelegram,
  siThreads,
  siTiktok,
  siTrello,
  siTumblr,
  siTwitch,
  siVenmo,
  siVercel,
  siViber,
  siVimeo,
  siVisa,
  siWechat,
  siWhatsapp,
  siWise,
  siWix,
  siWoocommerce,
  siWordpress,
  siX,
  siYoutube,
  siZoom,
} from 'simple-icons';

export type LogoCategoryId =
  | 'all'
  | 'social'
  | 'messaging'
  | 'video'
  | 'shopping'
  | 'payment'
  | 'websites'
  | 'technology'
  | 'business'
  | 'general';

export interface LogoCategoryMeta {
  id: LogoCategoryId;
  label: string;
}

export const LOGO_CATEGORIES: LogoCategoryMeta[] = [
  { id: 'all', label: 'All' },
  { id: 'social', label: 'Social Media' },
  { id: 'messaging', label: 'Messaging' },
  { id: 'video', label: 'Video' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'payment', label: 'Payment' },
  { id: 'websites', label: 'Websites' },
  { id: 'technology', label: 'Technology' },
  { id: 'business', label: 'Business' },
  { id: 'general', label: 'Symbols' },
];

export interface LogoLibraryEntry {
  id: string;
  name: string;
  category: Exclude<LogoCategoryId, 'all'>;
  extraCategories?: Array<Exclude<LogoCategoryId, 'all'>>;
  kind: 'brand' | 'symbol';
  /** Filled SVG path for 24x24 viewBox (simple-icons CC0) */
  path?: string;
  /** Stroke SVG inner markup for 24x24 viewBox (Lucide-compatible monochrome symbols) */
  strokeMarkup?: string;
  keywords: string[];
  /** Hostname patterns matched automatically by the Smart Suggestion Engine */
  domains?: string[];
  /** Attribution source for transparency */
  licenseNote: string;
}

type SimpleIconLike = { title: string; path: string };

function brandEntry(
  id: string,
  icon: SimpleIconLike,
  category: Exclude<LogoCategoryId, 'all'>,
  keywords: string[],
  domains: string[] = [],
  extraCategories?: Array<Exclude<LogoCategoryId, 'all'>>
): LogoLibraryEntry {
  return {
    id,
    name: icon.title,
    category,
    extraCategories,
    kind: 'brand',
    path: icon.path,
    keywords: [icon.title.toLowerCase(), ...keywords],
    domains,
    licenseNote: 'Simple Icons (CC0)',
  };
}

function symbolEntry(
  id: string,
  name: string,
  category: Exclude<LogoCategoryId, 'all'>,
  strokeMarkup: string,
  keywords: string[],
  domains: string[] = [],
  extraCategories?: Array<Exclude<LogoCategoryId, 'all'>>
): LogoLibraryEntry {
  return {
    id,
    name,
    category,
    extraCategories,
    kind: 'symbol',
    strokeMarkup,
    keywords: [name.toLowerCase(), ...keywords],
    domains,
    licenseNote: 'Clean SVG symbol',
  };
}

export const LOGO_LIBRARY: LogoLibraryEntry[] = [
  // --- SOCIAL MEDIA ---
  brandEntry('youtube', siYoutube, 'social', ['video', 'channel', 'subscribe', 'shorts', 'watch', 'stream', 'yt'], ['youtube.com', 'youtu.be'], ['video']),
  brandEntry('facebook', siFacebook, 'social', ['fb', 'page', 'group', 'profile', 'meta', 'social'], ['facebook.com', 'fb.com', 'fb.watch', 'm.facebook.com']),
  brandEntry('instagram', siInstagram, 'social', ['ig', 'insta', 'reels', 'story', 'photo', 'follow'], ['instagram.com', 'instagr.am']),
  brandEntry('tiktok', siTiktok, 'social', ['reels', 'short video', 'clip', 'viral', 'creator'], ['tiktok.com', 'vm.tiktok.com'], ['video']),
  brandEntry('x', siX, 'social', ['twitter', 'tweet', 'post', 'profile', 'x.com'], ['x.com', 'twitter.com', 't.co']),
  brandEntry('pinterest', siPinterest, 'social', ['pin', 'board', 'ideas', 'design', 'inspiration'], ['pinterest.com', 'pin.it']),
  brandEntry('snapchat', siSnapchat, 'social', ['snap', 'story', 'chat', 'camera'], ['snapchat.com'], ['messaging']),
  brandEntry('reddit', siReddit, 'social', ['forum', 'community', 'subreddit', 'discussion'], ['reddit.com', 'redd.it']),
  brandEntry('threads', siThreads, 'social', ['meta', 'post', 'social', 'thread'], ['threads.net']),
  brandEntry('tumblr', siTumblr, 'social', ['blog', 'microblog', 'post'], ['tumblr.com']),
  brandEntry('twitch', siTwitch, 'social', ['stream', 'gaming', 'live', 'esports'], ['twitch.tv'], ['video']),
  brandEntry('behance', siBehance, 'social', ['portfolio', 'design', 'creative', 'art'], ['behance.net'], ['business']),
  brandEntry('dribbble', siDribbble, 'social', ['design', 'ui', 'portfolio', 'shots'], ['dribbble.com'], ['business']),

  // --- MESSAGING ---
  brandEntry('whatsapp', siWhatsapp, 'messaging', ['wa', 'chat', 'call', 'message', 'support', 'contact'], ['whatsapp.com', 'wa.me', 'chat.whatsapp.com', 'api.whatsapp.com']),
  brandEntry('telegram', siTelegram, 'messaging', ['tg', 'channel', 'group', 'bot', 'chat', 'message'], ['t.me', 'telegram.me', 'telegram.org']),
  brandEntry('messenger', siMessenger, 'messaging', ['fb messenger', 'chat', 'dm', 'inbox'], ['m.me', 'messenger.com']),
  brandEntry('discord', siDiscord, 'messaging', ['server', 'community', 'voice', 'gaming', 'chat'], ['discord.com', 'discord.gg', 'discordapp.com']),
  brandEntry('signal', siSignal, 'messaging', ['private chat', 'encrypted', 'message'], ['signal.org', 'signal.me']),
  brandEntry('viber', siViber, 'messaging', ['call', 'chat', 'message', 'voip'], ['viber.com', 'invite.viber.com']),
  brandEntry('line', siLine, 'messaging', ['chat', 'sticker', 'message', 'japan'], ['line.me', 'lin.ee']),
  brandEntry('wechat', siWechat, 'messaging', ['weixin', 'chat', 'china', 'message'], ['wechat.com', 'weixin.qq.com']),
  brandEntry('zoom', siZoom, 'messaging', ['meeting', 'video call', 'webinar', 'conference'], ['zoom.us', 'zoom.com'], ['business', 'video']),
  brandEntry('googlemeet', siGooglemeet, 'messaging', ['meet', 'meeting', 'video call', 'conference'], ['meet.google.com'], ['business', 'video']),
  brandEntry('gmail', siGmail, 'messaging', ['email', 'mail', 'inbox', 'google mail'], ['mail.google.com'], ['business']),
  brandEntry('protonmail', siProtonmail, 'messaging', ['email', 'secure mail', 'privacy'], ['proton.me', 'protonmail.com']),

  // --- VIDEO & MEDIA PLATFORMS ---
  brandEntry('vimeo', siVimeo, 'video', ['video', 'film', 'portfolio', 'watch'], ['vimeo.com']),
  brandEntry('dailymotion', siDailymotion, 'video', ['video', 'watch', 'stream'], ['dailymotion.com', 'dai.ly']),
  brandEntry('spotify', siSpotify, 'video', ['music', 'podcast', 'playlist', 'song', 'audio'], ['spotify.com', 'open.spotify.com', 'spoti.fi'], ['general']),
  brandEntry('soundcloud', siSoundcloud, 'video', ['music', 'audio', 'track', 'podcast'], ['soundcloud.com'], ['general']),
  brandEntry('applemusic', siApplemusic, 'video', ['music', 'song', 'playlist', 'album'], ['music.apple.com'], ['general']),
  brandEntry('netflix', siNetflix, 'video', ['movie', 'show', 'series', 'stream'], ['netflix.com']),

  // --- SHOPPING ---
  brandEntry('shopify', siShopify, 'shopping', ['shop', 'store', 'ecommerce', 'buy', 'product', 'order'], ['shopify.com', 'myshopify.com'], ['business']),
  brandEntry('ebay', siEbay, 'shopping', ['auction', 'buy', 'sell', 'marketplace', 'deal'], ['ebay.com', 'ebay.co.uk']),
  brandEntry('etsy', siEtsy, 'shopping', ['handmade', 'craft', 'shop', 'gift', 'vintage'], ['etsy.com']),
  brandEntry('aliexpress', siAliexpress, 'shopping', ['shop', 'order', 'deal', 'china', 'wholesale'], ['aliexpress.com', 'a.aliexpress.com']),
  brandEntry('target', siTarget, 'shopping', ['retail', 'store', 'shop', 'buy'], ['target.com']),
  brandEntry('woocommerce', siWoocommerce, 'shopping', ['shop', 'wordpress', 'store', 'checkout'], ['woocommerce.com'], ['websites']),
  symbolEntry(
    'shopping-bag',
    'Shopping Bag',
    'shopping',
    '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    ['shop', 'store', 'buy', 'mall', 'product', 'fashion', 'boutique', 'amazon', 'walmart', 'flipkart', 'daraz', 'order', 'দোকান', 'শপিং', 'কেনাকাটা'],
    ['amazon.com', 'amzn.to', 'amazon.in', 'amazon.co.uk', 'amazon.de', 'walmart.com', 'flipkart.com', 'daraz.com.bd', 'daraz.com', 'shopee.com', 'lazada.com']
  ),
  symbolEntry(
    'shopping-cart',
    'Shopping Cart',
    'shopping',
    '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
    ['cart', 'checkout', 'buy', 'ecommerce', 'grocery', 'supermarket', 'amazon', 'walmart', 'flipkart', 'order', 'অর্ডার', 'কার্ট'],
    ['amazon.com', 'amzn.to', 'walmart.com', 'flipkart.com', 'bestbuy.com', 'ikea.com']
  ),
  symbolEntry(
    'store',
    'Storefront',
    'shopping',
    '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/>',
    ['store', 'shop', 'market', 'retail', 'boutique', 'business', 'marketplace', 'amazon', 'দোকান', 'মার্কেট'],
    ['amazon.com', 'amzn.to', 'daraz.com.bd', 'daraz.com'],
    ['business']
  ),
  symbolEntry(
    'package',
    'Package',
    'shopping',
    '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    ['delivery', 'shipping', 'tracking', 'parcel', 'courier', 'box', 'amazon', 'ডেলিভারি', 'পার্সেল'],
    ['amazon.com', 'amzn.to', 'fedex.com', 'ups.com', 'dhl.com'],
    ['business']
  ),
  symbolEntry(
    'tag',
    'Price Tag',
    'shopping',
    '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
    ['sale', 'discount', 'offer', 'coupon', 'promo', 'deal', 'price', 'অফার', 'ডিসকাউন্ট']
  ),
  symbolEntry(
    'gift',
    'Gift',
    'shopping',
    '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
    ['gift', 'present', 'voucher', 'reward', 'bonus', 'birthday', 'উপহার'],
    [],
    ['general']
  ),

  // --- PAYMENT ---
  brandEntry('paypal', siPaypal, 'payment', ['pay', 'checkout', 'invoice', 'donate', 'money', 'usd'], ['paypal.com', 'paypal.me']),
  brandEntry('stripe', siStripe, 'payment', ['pay', 'checkout', 'card', 'invoice', 'billing'], ['stripe.com', 'buy.stripe.com', 'checkout.stripe.com']),
  brandEntry('visa', siVisa, 'payment', ['card', 'credit', 'debit', 'pay'], ['visa.com']),
  brandEntry('mastercard', siMastercard, 'payment', ['card', 'credit', 'debit', 'pay'], ['mastercard.com']),
  brandEntry('cashapp', siCashapp, 'payment', ['cash', 'pay', 'transfer', 'tip', 'money'], ['cash.app']),
  brandEntry('venmo', siVenmo, 'payment', ['pay', 'send money', 'transfer', 'split'], ['venmo.com']),
  brandEntry('googlepay', siGooglepay, 'payment', ['gpay', 'upi', 'pay', 'tap', 'wallet'], ['pay.google.com']),
  brandEntry('applepay', siApplepay, 'payment', ['pay', 'wallet', 'tap', 'apple'], ['apple.com/apple-pay']),
  brandEntry('wise', siWise, 'payment', ['transfer', 'bank', 'international', 'currency', 'money'], ['wise.com']),
  brandEntry('revolut', siRevolut, 'payment', ['bank', 'card', 'pay', 'transfer'], ['revolut.com', 'revolut.me']),
  brandEntry('bitcoin', siBitcoin, 'payment', ['btc', 'crypto', 'wallet', 'blockchain'], ['bitcoin.org']),
  brandEntry('ethereum', siEthereum, 'payment', ['eth', 'crypto', 'web3', 'wallet'], ['ethereum.org']),
  symbolEntry(
    'credit-card',
    'Credit Card',
    'payment',
    '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
    ['pay', 'payment', 'card', 'debit', 'credit', 'bill', 'invoice', 'checkout', 'bkash', 'nagad', 'rocket', 'upi', 'paytm', 'razorpay', 'পেমেন্ট', 'বিকাশ', 'নগদ', 'টাকা'],
    ['bkash.com', 'nagad.com.bd', 'paytm.com', 'razorpay.com', 'square.site', 'squareup.com']
  ),
  symbolEntry(
    'wallet',
    'Wallet',
    'payment',
    '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    ['wallet', 'money', 'cash', 'send money', 'pay', 'donate', 'tip', 'bkash', 'nagad', 'upi', 'বিকাশ', 'নগদ', 'পেমেন্ট', 'টাকা']
  ),
  symbolEntry(
    'banknote',
    'Banknote',
    'payment',
    '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
    ['cash', 'money', 'currency', 'bill', 'salary', 'invoice', 'rent', 'donate', 'টাকা', 'বিল', 'পেমেন্ট']
  ),
  symbolEntry(
    'landmark',
    'Bank',
    'payment',
    '<line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/>',
    ['bank', 'wire', 'transfer', 'account', 'iban', 'routing', 'finance', 'ব্যাংক'],
    [],
    ['business']
  ),

  // --- WEBSITES ---
  brandEntry('google', siGoogle, 'websites', ['search', 'review', 'business', 'workspace', 'g'], ['google.com', 'g.co', 'goo.gl', 'g.page', 'search.google.com']),
  brandEntry('googlemaps', siGooglemaps, 'websites', ['map', 'location', 'directions', 'gps', 'address', 'pin', 'place'], ['maps.google.com', 'maps.app.goo.gl', 'goo.gl/maps'], ['general']),
  brandEntry('chrome', siGooglechrome, 'websites', ['browser', 'web', 'chrome', 'internet'], []),
  brandEntry('firefox', siFirefox, 'websites', ['browser', 'mozilla', 'web'], ['mozilla.org']),
  brandEntry('safari', siSafari, 'websites', ['browser', 'apple', 'web'], []),
  brandEntry('wordpress', siWordpress, 'websites', ['blog', 'cms', 'site', 'wp'], ['wordpress.com', 'wordpress.org']),
  brandEntry('wix', siWix, 'websites', ['website', 'builder', 'site'], ['wix.com', 'wixsite.com']),
  brandEntry('squarespace', siSquarespace, 'websites', ['website', 'portfolio', 'site'], ['squarespace.com']),
  brandEntry('medium', siMedium, 'websites', ['article', 'blog', 'read', 'writing', 'story'], ['medium.com']),
  brandEntry('substack', siSubstack, 'websites', ['newsletter', 'blog', 'read', 'subscribe'], ['substack.com']),
  brandEntry('linktree', siLinktree, 'websites', ['links', 'bio', 'social links', 'profile'], ['linktr.ee'], ['social']),
  brandEntry('notion', siNotion, 'websites', ['docs', 'notes', 'wiki', 'workspace'], ['notion.so', 'notion.site'], ['technology', 'business']),
  brandEntry('dropbox', siDropbox, 'websites', ['cloud', 'file', 'share', 'download', 'folder'], ['dropbox.com'], ['technology']),
  brandEntry('googledrive', siGoogledrive, 'websites', ['drive', 'cloud', 'file', 'pdf', 'folder', 'share'], ['drive.google.com', 'docs.google.com', 'forms.gle'], ['technology', 'business']),
  symbolEntry(
    'globe',
    'Globe / Website',
    'websites',
    '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    ['website', 'web', 'url', 'link', 'internet', 'domain', 'site', 'page', 'portal', 'ওয়েবসাইট', 'লিংক']
  ),
  symbolEntry(
    'link',
    'Link',
    'websites',
    '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    ['link', 'url', 'redirect', 'share', 'bookmark', 'website', 'লিংক']
  ),
  symbolEntry(
    'map-pin',
    'Location Pin',
    'websites',
    '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    ['location', 'address', 'map', 'directions', 'gps', 'visit', 'store', 'office', 'ঠিকানা', 'লোকেশন'],
    ['maps.apple.com', 'openstreetmap.org', 'waze.com'],
    ['general', 'business']
  ),
  symbolEntry(
    'home',
    'Home',
    'websites',
    '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    ['home', 'house', 'real estate', 'property', 'address', 'airbnb', 'hotel', 'বাড়ি'],
    ['airbnb.com', 'booking.com', 'zillow.com'],
    ['general']
  ),

  // --- TECHNOLOGY ---
  brandEntry('github', siGithub, 'technology', ['code', 'repo', 'git', 'open source', 'developer', 'dev'], ['github.com', 'github.io', 'gist.github.com']),
  brandEntry('gitlab', siGitlab, 'technology', ['code', 'repo', 'git', 'devops'], ['gitlab.com']),
  brandEntry('android', siAndroid, 'technology', ['app', 'apk', 'play store', 'mobile', 'phone'], ['play.google.com', 'android.com']),
  brandEntry('apple', siApple, 'technology', ['ios', 'iphone', 'app store', 'mac', 'download'], ['apps.apple.com', 'apple.com', 'icloud.com']),
  brandEntry('linux', siLinux, 'technology', ['open source', 'os', 'server', 'penguin'], ['kernel.org', 'ubuntu.com']),
  brandEntry('stackoverflow', siStackoverflow, 'technology', ['code', 'programming', 'q&a', 'dev'], ['stackoverflow.com']),
  brandEntry('cloudflare', siCloudflare, 'technology', ['cdn', 'dns', 'security', 'cloud'], ['cloudflare.com']),
  brandEntry('vercel', siVercel, 'technology', ['deploy', 'web app', 'frontend', 'hosting'], ['vercel.com', 'vercel.app']),
  brandEntry('docker', siDocker, 'technology', ['container', 'devops', 'server'], ['docker.com']),
  brandEntry('figma', siFigma, 'technology', ['design', 'ui', 'ux', 'prototype', 'file'], ['figma.com'], ['business']),
  symbolEntry(
    'wifi',
    'Wi-Fi',
    'technology',
    '<path d="M12 20h.01"/><path d="M2 8.82a15 15 0 0 1 20 0"/><path d="M5 12.859a10 10 0 0 1 14 0"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/>',
    ['wifi', 'wi-fi', 'internet', 'network', 'hotspot', 'guest', 'password', 'router', 'ওয়াইফাই', 'ইন্টারনেট'],
    [],
    ['general']
  ),
  symbolEntry(
    'smartphone',
    'Smartphone',
    'technology',
    '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
    ['app', 'mobile', 'phone', 'download', 'android', 'ios', 'call', 'sms', 'মোবাইল', 'অ্যাপ'],
    [],
    ['general']
  ),
  symbolEntry(
    'laptop',
    'Laptop',
    'technology',
    '<path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/>',
    ['computer', 'software', 'web', 'online', 'portal', 'course', 'tech', 'কম্পিউটার']
  ),
  symbolEntry(
    'code',
    'Code',
    'technology',
    '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    ['code', 'api', 'developer', 'programming', 'software', 'tech', 'json', 'html']
  ),
  symbolEntry(
    'shield-check',
    'Verified Shield',
    'technology',
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    ['security', 'verified', 'safe', 'trust', 'ssl', 'official', 'warranty', 'নিরাপদ'],
    [],
    ['business', 'general']
  ),

  // --- BUSINESS ---
  brandEntry('trello', siTrello, 'business', ['board', 'project', 'tasks', 'kanban'], ['trello.com']),
  brandEntry('asana', siAsana, 'business', ['tasks', 'project', 'team', 'workflow'], ['asana.com']),
  brandEntry('hubspot', siHubspot, 'business', ['crm', 'marketing', 'sales', 'lead'], ['hubspot.com']),
  brandEntry('calendly', siCalendly, 'business', ['booking', 'schedule', 'appointment', 'meeting', 'calendar'], ['calendly.com']),
  brandEntry('patreon', siPatreon, 'business', ['support', 'member', 'creator', 'subscribe'], ['patreon.com'], ['social']),
  brandEntry('buymeacoffee', siBuymeacoffee, 'business', ['donate', 'tip', 'support', 'coffee', 'creator'], ['buymeacoffee.com'], ['payment']),
  symbolEntry(
    'briefcase',
    'Briefcase',
    'business',
    '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
    ['business', 'job', 'career', 'company', 'office', 'linkedin', 'resume', 'cv', 'corporate', 'ব্যবসা', 'চাকরি'],
    ['linkedin.com', 'lnkd.in', 'indeed.com', 'glassdoor.com']
  ),
  symbolEntry(
    'building',
    'Building',
    'business',
    '<rect width="16" height="20" x="4" y="2" rx="2" ry="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
    ['company', 'office', 'headquarters', 'agency', 'firm', 'corporate', 'অফিস']
  ),
  symbolEntry(
    'contact-card',
    'Business Card',
    'business',
    '<path d="M16 2v2"/><path d="M7 22v-2a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2"/><path d="M8 2v2"/><circle cx="12" cy="11" r="3"/><rect x="3" y="4" width="18" height="18" rx="2"/>',
    ['vcard', 'contact', 'card', 'profile', 'directory', 'networking', 'linkedin', 'id', 'পরিচয়', 'কার্ড'],
    ['linkedin.com', 'lnkd.in']
  ),
  symbolEntry(
    'calendar',
    'Calendar',
    'business',
    '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    ['event', 'date', 'schedule', 'booking', 'appointment', 'conference', 'rsvp', 'ইভেন্ট', 'তারিখ'],
    ['eventbrite.com', 'lu.ma', 'meetup.com', 'calendar.google.com'],
    ['general']
  ),
  symbolEntry(
    'phone',
    'Phone',
    'business',
    '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    ['phone', 'call', 'tel', 'hotline', 'support', 'contact', 'number', 'ফোন', 'কল'],
    [],
    ['messaging', 'general']
  ),
  symbolEntry(
    'mail',
    'Email',
    'business',
    '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    ['email', 'mail', 'mailto', 'inbox', 'newsletter', 'contact', 'ইমেইল'],
    [],
    ['messaging', 'general']
  ),
  symbolEntry(
    'message-circle',
    'Message Bubble',
    'business',
    '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    ['sms', 'text', 'message', 'chat', 'feedback', 'support', 'slack', 'মেসেজ', 'এসএমএস'],
    ['slack.com'],
    ['messaging', 'general']
  ),
  symbolEntry(
    'users',
    'Team / Community',
    'business',
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    ['team', 'group', 'community', 'linkedin', 'network', 'club', 'member', 'দল'],
    ['linkedin.com', 'meetup.com', 'slack.com']
  ),

  // --- GENERAL SYMBOLS ---
  symbolEntry(
    'star',
    'Star',
    'general',
    '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
    ['review', 'rating', 'favorite', 'best', 'featured', 'vip', 'feedback', 'রিভিউ', 'তারা']
  ),
  symbolEntry(
    'heart',
    'Heart',
    'general',
    '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    ['love', 'wedding', 'charity', 'donate', 'thank you', 'health', 'like', 'ভালোবাসা', 'ধন্যবাদ', 'বিয়ে']
  ),
  symbolEntry(
    'play',
    'Play Button',
    'general',
    '<polygon points="6 3 20 12 6 21 6 3"/>',
    ['video', 'play', 'watch', 'stream', 'audio', 'movie', 'ভিডিও', 'প্লে'],
    [],
    ['video']
  ),
  symbolEntry(
    'music',
    'Music',
    'general',
    '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    ['music', 'song', 'audio', 'playlist', 'concert', 'band', 'গান', 'মিউজিক'],
    [],
    ['video']
  ),
  symbolEntry(
    'camera',
    'Camera',
    'general',
    '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    ['photo', 'photography', 'gallery', 'album', 'picture', 'ছবি', 'ক্যামেরা']
  ),
  symbolEntry(
    'utensils',
    'Menu / Food',
    'general',
    '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    ['menu', 'restaurant', 'food', 'dinner', 'lunch', 'cafe', 'dining', 'খাবার', 'মেনু', 'রেস্টুরেন্ট']
  ),
  symbolEntry(
    'coffee',
    'Coffee / Cafe',
    'general',
    '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
    ['coffee', 'cafe', 'tea', 'bakery', 'drink', 'menu', 'কফি', 'চা']
  ),
  symbolEntry(
    'book-open',
    'Book / Guide',
    'general',
    '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    ['book', 'ebook', 'read', 'pdf', 'guide', 'manual', 'education', 'library', 'course', 'বই', 'পড়া']
  ),
  symbolEntry(
    'graduation-cap',
    'Education',
    'general',
    '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
    ['school', 'college', 'university', 'course', 'class', 'student', 'exam', 'learn', 'শিক্ষা', 'ক্লাস', 'কোর্স']
  ),
  symbolEntry(
    'file-text',
    'Document',
    'general',
    '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    ['document', 'pdf', 'file', 'form', 'invoice', 'resume', 'note', 'text', 'ডকুমেন্ট', 'ফাইল']
  ),
  symbolEntry(
    'info',
    'Info',
    'general',
    '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    ['info', 'about', 'help', 'details', 'guide', 'faq', 'note', 'তথ্য']
  ),
  symbolEntry(
    'qr-code',
    'QR Icon',
    'general',
    '<rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/>',
    ['qr', 'scan', 'code', 'check-in', 'ticket', 'pass', 'স্ক্যান']
  ),
  symbolEntry(
    'check-circle',
    'Check',
    'general',
    '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    ['check', 'done', 'verified', 'pass', 'confirm', 'approved', 'ticket']
  ),
  symbolEntry(
    'sparkles',
    'Sparkles',
    'general',
    '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
    ['special', 'new', 'featured', 'ai', 'magic', 'promo', 'event', 'welcome']
  ),
  symbolEntry(
    'car',
    'Car / Transport',
    'general',
    '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
    ['car', 'auto', 'ride', 'taxi', 'parking', 'uber', 'delivery', 'transport', 'গাড়ি'],
    ['uber.com', 'lyft.com']
  ),
  symbolEntry(
    'plane',
    'Travel / Flight',
    'general',
    '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
    ['travel', 'flight', 'tour', 'ticket', 'airport', 'trip', 'vacation', 'ভ্রমণ', 'ফ্লাইট']
  ),
  symbolEntry(
    'download',
    'Download',
    'general',
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    ['download', 'file', 'save', 'app', 'pdf', 'installer', 'ডাউনলোড']
  ),
  symbolEntry(
    'lock',
    'Lock / Private',
    'general',
    '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    ['private', 'secure', 'password', 'login', 'protected', 'members', 'গোপন', 'নিরাপদ']
  ),
];

export function findLogoById(id?: string | null): LogoLibraryEntry | undefined {
  if (!id) return undefined;
  return LOGO_LIBRARY.find((entry) => entry.id === id);
}

/**
 * Generates a crisp monochrome SVG data URL for any built-in library logo.
 * Rendered at 24x24 viewBox with clean padding so badges stay balanced.
 */
export function buildLogoSvgDataUrl(entry: LogoLibraryEntry, color = '#000000'): string {
  const safeColor = /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : '#000000';
  const body =
    entry.kind === 'brand' && entry.path
      ? `<path d="${entry.path}" fill="${safeColor}"/>`
      : `<g fill="none" stroke="${safeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${entry.strokeMarkup || ''}</g>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1.5 -1.5 27 27" width="128" height="128">${body}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const ALLOWED_SVG_TAGS = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'ellipse',
  'rect',
  'line',
  'polyline',
  'polygon',
  'defs',
  'lineargradient',
  'radialgradient',
  'stop',
  'clippath',
  'mask',
  'title',
  'desc',
]);

const UNSAFE_SVG_URI_RE = /^(?:javascript:|vbscript:|data\s*:\s*text\/html|https?:|\/\/)/i;

/**
 * Sanitizes user-uploaded SVG markup using a strict DOM element/attribute allowlist
 * so scripts, event handlers, SMIL animations, foreignObject HTML, and external URLs
 * are stripped before local preview or export.
 */
export function sanitizeSvgContent(rawSvg: string): string {
  if (typeof DOMParser !== 'undefined' && typeof XMLSerializer !== 'undefined') {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(rawSvg, 'image/svg+xml');
      const parseError = doc.querySelector('parsererror');
      const root = doc.documentElement;
      if (!parseError && root && root.localName.toLowerCase() === 'svg') {
        const cleanNode = (el: Element) => {
          const children = Array.from(el.children);
          for (const child of children) {
            const tag = child.localName.toLowerCase();
            if (!ALLOWED_SVG_TAGS.has(tag)) {
              child.remove();
              continue;
            }
            cleanNode(child);
          }

          for (const attr of Array.from(el.attributes)) {
            const name = attr.name.toLowerCase();
            const val = attr.value.trim();

            if (name.startsWith('on')) {
              el.removeAttribute(attr.name);
              continue;
            }
            if (name === 'href' || name === 'xlink:href') {
              // Allow only internal fragment references (e.g., #grad1).
              if (!val.startsWith('#')) {
                el.removeAttribute(attr.name);
              }
              continue;
            }
            if (
              name === 'style' &&
              (/expression\s*\(|javascript\s*:|@import|url\s*\(\s*['"]?(?:https?:|\/\/|data:)/i.test(val))
            ) {
              el.removeAttribute(attr.name);
              continue;
            }
            if (UNSAFE_SVG_URI_RE.test(val)) {
              el.removeAttribute(attr.name);
            }
          }
        };

        cleanNode(root);
        return new XMLSerializer().serializeToString(root);
      }
    } catch {
      // Fall through to conservative regex stripping below.
    }
  }

  return rawSvg
    .replace(/<(script|foreignObject|iframe|object|embed|applet|link|meta|base|style|animate|set)[\s\S]*?(?:<\/\1>|\/?>)/gi, '')
    .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, '')
    .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, '')
    .replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, '')
    .replace(/\s(?:xlink:)?href\s*=\s*["'](?!#)[^"']*["']/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/data\s*:\s*text\/html/gi, '');
}

export function resolveToneHex(
  tone: 'original' | 'black' | 'white' | 'match-fg' | undefined,
  fgColor: string
): string {
  if (tone === 'white') return '#FFFFFF';
  if (tone === 'match-fg') return fgColor || '#172033';
  return '#111827';
}
