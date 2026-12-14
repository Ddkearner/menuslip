import type { CatererConfig } from '../types/menuslip';

/**
 * Isolated Client Configuration Layer (JSON-serializable).
 * Updating menu rules, guest slabs, pricing visibility mode, or dishes
 * requires editing only this data structure — zero page code changes.
 */
export const DEFAULT_CATERER_CONFIG: CatererConfig = {
  brandName: 'Saffron & Brass',
  city: 'Bengaluru',
  serviceWindowNote: 'Serving 25 to 250 guests across Bengaluru',
  whatsappNumber: '919845012345',
  displayPhone: '+91 98450 12345',
  operatingMode: 'A',
  rangeVariance: 0.05,
  taxInclusive: false,
  taxRate: 0.05,
  dishBoundaryMode: 'paid-upgrade',
  disclaimer:
    'This slip is a selection and rough estimate. Final availability, transport, and pricing are confirmed on call.',
  gallery: [
    {
      id: 'gal-buffet-1',
      category: 'Buffet Setup',
      src: '/src/assets/images/buffet_chafing_setup_1797249132531.jpg',
      caption: 'Golden chafing setup with ivory table linen for 60 guests',
      guestsContext: '60 guests · Indoor banquet',
    },
    {
      id: 'gal-live-1',
      category: 'Live Counters',
      src: '/src/assets/images/live_tandoor_counter_1797249135205.jpg',
      caption: 'Copper live grill & tandoor counter staffed by 1 chef',
      guestsContext: '80 guests · Garden evening',
    },
    {
      id: 'gal-crockery-1',
      category: 'Crockery Quality',
      src: '/src/assets/images/bone_china_crockery_1797249134698.jpg',
      caption: 'Matte Bone China dinnerware, brass cutlery, and linen napkins',
      guestsContext: 'Upgrade add-on · Per guest',
    },
    {
      id: 'gal-live-2',
      category: 'Live Counters',
      src: '/src/assets/images/live_chaat_station_1797249135086.jpg',
      caption: 'Live Delhi chaat counter in hammered brass vessels',
      guestsContext: '100 guests · Lawn reception',
    },
    {
      id: 'gal-events-1',
      category: 'Past Events',
      src: '/src/assets/images/terrace_event_setup_1797249134333.jpg',
      caption: 'Terrace dinner with 10 dressed round tables and buffet line',
      guestsContext: '60 guests · Private terrace',
    },
    {
      id: 'gal-buffet-2',
      category: 'Live Counters',
      src: '/src/assets/images/artisan_coffee_bar_1797249137246.jpg',
      caption: 'Live espresso and South Indian brass filter coffee counter',
      guestsContext: 'Flat counter add-on · With barista',
    },
  ],
  packages: [
    {
      id: 'silver',
      name: 'Silver',
      tagline: 'House gatherings & office lunches',
      minGuests: 25,
      serviceDuration: '3 hrs',
      slabs: [
        { min: 25, max: 40, rate: 690 },
        { min: 41, max: 80, rate: 620 },
        { min: 81, max: null, rate: 570 },
      ],
      slots: [
        { categoryId: 'starters-1', label: 'Starters — Group 1', shortLabel: 'Starters', helperText: 'Pick 2 veg starters', limit: 2, extraDishRate: 85 },
        { categoryId: 'paneer-mains', label: 'Paneer & Veg Mains', shortLabel: 'Mains', helperText: 'Pick 2 vegetarian main courses', limit: 2, extraDishRate: 95 },
        { categoryId: 'dal-rice', label: 'Dal & Rice', shortLabel: 'Dal & Rice', helperText: 'Pick 2 lentil or rice dishes', limit: 2, extraDishRate: 70 },
        { categoryId: 'breads', label: 'Assorted Breads', shortLabel: 'Breads', helperText: 'Pick 2 tandoor or tawa breads', limit: 2, extraDishRate: 45 },
        { categoryId: 'salad-raita', label: 'Salad & Raita', shortLabel: 'Salads', helperText: 'Pick 2 accompaniments', limit: 2, extraDishRate: 40 },
        { categoryId: 'desserts', label: 'Desserts', shortLabel: 'Desserts', helperText: 'Pick 1 dessert', limit: 1, extraDishRate: 75 },
      ],
      inclusions: [
        'Stainless steel buffet chafers with fuel',
        'Melamine plates, steel spoons, and paper napkins',
        '2 uniformed service staff per 50 guests',
        '3 hours of active food service',
      ],
      exclusions: [
        'Transport beyond 10 km from Indiranagar',
        'Venue tables, chairs, and lighting',
        'Bottled drinking water',
        'Extra service hours beyond 3 hours',
      ],
    },
    {
      id: 'gold',
      name: 'Gold',
      tagline: 'Birthdays, engagements & dinners',
      minGuests: 30,
      serviceDuration: '4 hrs',
      slabs: [
        { min: 30, max: 40, rate: 940 },
        { min: 41, max: 80, rate: 860 },
        { min: 81, max: null, rate: 790 },
      ],
      slots: [
        { categoryId: 'starters-1', label: 'Starters — Group 1', shortLabel: 'Starters 1', helperText: 'Pick 2 paneer or veg starters', limit: 2, extraDishRate: 90 },
        { categoryId: 'starters-2', label: 'Starters — Group 2', shortLabel: 'Starters 2', helperText: 'Pick 2 grill or non-veg starters', limit: 2, extraDishRate: 120, allowNonVeg: true },
        { categoryId: 'paneer-mains', label: 'Paneer & Veg Mains', shortLabel: 'Veg Mains', helperText: 'Pick 2 vegetarian main courses', limit: 2, extraDishRate: 100 },
        { categoryId: 'nonveg-mains', label: 'Non-Veg Mains', shortLabel: 'Non-Veg', helperText: 'Pick 1 signature non-veg main', limit: 1, extraDishRate: 150, allowNonVeg: true },
        { categoryId: 'dal-rice', label: 'Dal & Rice', shortLabel: 'Dal & Rice', helperText: 'Pick 2 lentil or rice dishes', limit: 2, extraDishRate: 75 },
        { categoryId: 'breads', label: 'Assorted Breads', shortLabel: 'Breads', helperText: 'Pick 2 tandoor or tawa breads', limit: 2, extraDishRate: 50 },
        { categoryId: 'salad-raita', label: 'Salad & Raita', shortLabel: 'Salads', helperText: 'Pick 2 accompaniments', limit: 2, extraDishRate: 45 },
        { categoryId: 'desserts', label: 'Desserts', shortLabel: 'Desserts', helperText: 'Pick 2 desserts', limit: 2, extraDishRate: 85 },
      ],
      inclusions: [
        'Brushed brass chafers & ivory table skirting',
        'Ceramic dinnerware, steel flatware & napkins',
        '3 uniformed staff per 50 guests + supervisor',
        '4 hours of active food service',
      ],
      exclusions: [
        'Transport beyond 12 km & entry tolls',
        'Guest seating tables and chairs',
        'Custom floral buffet decoration',
        'Power backup / generator for outdoor venues',
      ],
    },
    {
      id: 'platinum',
      name: 'Platinum',
      tagline: 'Receptions & executive dinners',
      minGuests: 40,
      serviceDuration: '4.5 hrs',
      slabs: [
        { min: 40, max: 60, rate: 1320 },
        { min: 61, max: 100, rate: 1220 },
        { min: 101, max: null, rate: 1140 },
      ],
      slots: [
        { categoryId: 'starters-1', label: 'Starters — Group 1', shortLabel: 'Starters 1', helperText: 'Pick 3 paneer or veg starters', limit: 3, extraDishRate: 95 },
        { categoryId: 'starters-2', label: 'Starters — Group 2', shortLabel: 'Starters 2', helperText: 'Pick 2 grill or non-veg starters', limit: 2, extraDishRate: 130, allowNonVeg: true },
        { categoryId: 'paneer-mains', label: 'Paneer & Veg Mains', shortLabel: 'Veg Mains', helperText: 'Pick 3 vegetarian main courses', limit: 3, extraDishRate: 105 },
        { categoryId: 'nonveg-mains', label: 'Non-Veg Mains', shortLabel: 'Non-Veg', helperText: 'Pick 2 signature non-veg mains', limit: 2, extraDishRate: 165, allowNonVeg: true },
        { categoryId: 'dal-rice', label: 'Dal & Rice', shortLabel: 'Dal & Rice', helperText: 'Pick 2 lentil or rice dishes', limit: 2, extraDishRate: 80 },
        { categoryId: 'breads', label: 'Assorted Breads', shortLabel: 'Breads', helperText: 'Pick 3 assorted breads', limit: 3, extraDishRate: 50 },
        { categoryId: 'salad-raita', label: 'Salad & Raita', shortLabel: 'Salads', helperText: 'Pick 2 accompaniments', limit: 2, extraDishRate: 45 },
        { categoryId: 'desserts', label: 'Desserts', shortLabel: 'Desserts', helperText: 'Pick 2 desserts', limit: 2, extraDishRate: 95 },
      ],
      inclusions: [
        'Golden brass chafing line with printed dish cards',
        'Matte Bone China crockery & brushed brass cutlery',
        '1 floor captain + 4 stewards per 50 guests',
        '4.5 hours service including welcome pass-around',
      ],
      exclusions: [
        'Outstation transport beyond 15 km',
        'Venue rental, furniture, and lighting',
        'Live chaat or coffee counter (optional add-ons)',
        'Alcohol bar setup and licensing',
      ],
    },
    {
      id: 'live-grill',
      name: 'Live Grill',
      tagline: 'Terrace barbecues & cocktails',
      minGuests: 25,
      serviceDuration: '3.5 hrs',
      slabs: [
        { min: 25, max: 40, rate: 1080 },
        { min: 41, max: 80, rate: 990 },
        { min: 81, max: null, rate: 920 },
      ],
      slots: [
        { categoryId: 'starters-1', label: 'Starters — Group 1', shortLabel: 'Veg Grill', helperText: 'Pick 3 veg grill starters', limit: 3, extraDishRate: 90 },
        { categoryId: 'starters-2', label: 'Starters — Group 2', shortLabel: 'Non-Veg Grill', helperText: 'Pick 3 charcoal grill or kebab starters', limit: 3, extraDishRate: 125, allowNonVeg: true },
        { categoryId: 'paneer-mains', label: 'Paneer & Veg Mains', shortLabel: 'Mains', helperText: 'Pick 1 main course curry', limit: 1, extraDishRate: 100 },
        { categoryId: 'dal-rice', label: 'Dal & Rice', shortLabel: 'Dal & Rice', helperText: 'Pick 2 dal or rice accompaniments', limit: 2, extraDishRate: 75 },
        { categoryId: 'breads', label: 'Assorted Breads', shortLabel: 'Breads', helperText: 'Pick 2 tandoor breads', limit: 2, extraDishRate: 50 },
        { categoryId: 'desserts', label: 'Desserts', shortLabel: 'Desserts', helperText: 'Pick 1 dessert', limit: 1, extraDishRate: 85 },
      ],
      inclusions: [
        'On-site copper charcoal grill with live chef',
        'Live pass-around skewer service for 90 minutes',
        'Ceramic plates, linen napkins & chutney bar',
        '3.5 hours of active service',
      ],
      exclusions: [
        'Open-flame permission from apartment/venue HOA',
        'Transport beyond 12 km & outdoor rain canopy',
        'Seating furniture and bar glassware',
      ],
    },
  ],
  dishes: [
    // Starters — Group 1 (Veg / Crowd Classics)
    { id: 'st1-paneer-tikka', categoryId: 'starters-1', name: 'Achari Paneer Tikka', diet: 'veg', jainAvailable: true, note: 'Char-grilled cottage cheese, pickled spice' },
    { id: 'st1-hara-bhara', categoryId: 'starters-1', name: 'Hara Bhara Kebab', diet: 'veg', jainAvailable: true, note: 'Spinach, green pea & roasted chana patties' },
    { id: 'st1-dahi-kebab', categoryId: 'starters-1', name: 'Awadhi Dahi Ke Sholey', diet: 'veg', jainAvailable: true, note: 'Crisp bread pockets filled with spiced hung curd' },
    { id: 'st1-corn-tikki', categoryId: 'starters-1', name: 'Malai Broccoli & Corn Seekh', diet: 'veg', jainAvailable: true, note: 'Cardamom cream marinade, roasted in tandoor' },
    { id: 'st1-lotus-stem', categoryId: 'starters-1', name: 'Crispy Honey Chilli Lotus Stem', diet: 'veg', jainAvailable: false, note: 'Wok-tossed lotus root, toasted sesame' },
    { id: 'st1-mushroom-galouti', categoryId: 'starters-1', name: 'Wild Mushroom Galouti on Ulte Tawe Ka Paratha', diet: 'veg', jainAvailable: false, premiumUpgradePerGuest: 55, note: 'Slow-cooked truffle-scented mushroom mince' },
    { id: 'st1-gobi-65', categoryId: 'starters-1', name: 'Curry Leaf Gobi 65', diet: 'veg', jainAvailable: true, note: 'Crisp cauliflower tossed with fried curry leaves' },
    { id: 'st1-dimsum-veg', categoryId: 'starters-1', name: 'Edamame & Water Chestnut Dim Sum', diet: 'veg', jainAvailable: false, premiumUpgradePerGuest: 65, note: 'Served with roasted chilli oil' },

    // Starters — Group 2 (Grill / Non-Veg / Egg)
    { id: 'st2-murgh-malai', categoryId: 'starters-2', name: 'Murgh Malai Tikka', diet: 'non-veg', jainAvailable: false, note: 'Boneless chicken thigh, cashew & cream marinade' },
    { id: 'st2-amritsari-fish', categoryId: 'starters-2', name: 'Amritsari Ajwaini Fish Tikka', diet: 'non-veg', jainAvailable: false, note: 'Carom-spiced basa fillets, mint chutney' },
    { id: 'st2-mutton-seekh', categoryId: 'starters-2', name: 'Lucknowi Mutton Seekh Kebab', diet: 'non-veg', jainAvailable: false, premiumUpgradePerGuest: 85, note: 'Hand-minced lamb, saffron & garam masala' },
    { id: 'st2-ghee-roast-chicken', categoryId: 'starters-2', name: 'Kundapur Chicken Ghee Roast', diet: 'non-veg', jainAvailable: false, note: 'Byadagi chilli masala, clarified butter' },
    { id: 'st2-prawn-koliwada', categoryId: 'starters-2', name: 'Coastal Tiger Prawn Roast', diet: 'non-veg', jainAvailable: false, premiumUpgradePerGuest: 110, note: 'Black pepper, curry leaf & garlic sear' },
    { id: 'st2-egg-pepper', categoryId: 'starters-2', name: 'Chettinad Egg Pepper Fry', diet: 'egg', jainAvailable: false, note: 'Crushed Tellicherry pepper & shallots' },
    { id: 'st2-soya-chaap', categoryId: 'starters-2', name: 'Smoked Afghani Soya Chaap', diet: 'veg', jainAvailable: true, note: 'Vegetarian grill option in cashew cream' },
    { id: 'st2-tandoori-pineapple', categoryId: 'starters-2', name: 'Charred Spice Pineapple & Bell Pepper Skewers', diet: 'veg', jainAvailable: true, note: 'Cinnamon-jaggery glaze on live grill' },

    // Paneer & Veg Mains
    { id: 'pm-paneer-lababdar', categoryId: 'paneer-mains', name: 'Paneer Lababdar', diet: 'veg', jainAvailable: true, note: 'Velvety tomato-cashew gravy, grated paneer' },
    { id: 'pm-palak-paneer', categoryId: 'paneer-mains', name: 'Lasooni Palak Paneer', diet: 'veg', jainAvailable: true, note: 'Fresh spinach puree (no-garlic Jain option)' },
    { id: 'pm-kadhai-paneer', categoryId: 'paneer-mains', name: 'Kadhai Paneer', diet: 'veg', jainAvailable: true, note: 'Crushed coriander seeds, bell peppers' },
    { id: 'pm-subz-diwani', categoryId: 'paneer-mains', name: 'Subz Diwani Handi', diet: 'veg', jainAvailable: true, note: 'Seasonal vegetables in mild saffron gravy' },
    { id: 'pm-malai-kofta', categoryId: 'paneer-mains', name: 'Kesar Malai Kofta', diet: 'veg', jainAvailable: true, note: 'Paneer & dry-fruit dumplings, creamy cashew sauce' },
    { id: 'pm-bhindi-do-pyaza', categoryId: 'paneer-mains', name: 'Kurkuri Bhindi Masala', diet: 'veg', jainAvailable: true, note: 'Crisp okra tossed with dry mango spice' },
    { id: 'pm-thai-green-veg', categoryId: 'paneer-mains', name: 'Thai Green Curry (Vegetables & Tofu)', diet: 'veg', jainAvailable: false, premiumUpgradePerGuest: 45, note: 'Lemongrass, kaffir lime & coconut milk' },
    { id: 'pm-dum-aloo', categoryId: 'paneer-mains', name: 'Kashmiri Dum Aloo', diet: 'veg', jainAvailable: false, note: 'Baby potatoes simmered in fennel-yogurt gravy' },

    // Non-Veg Mains
    { id: 'nv-butter-chicken', categoryId: 'nonveg-mains', name: 'Old Delhi Butter Chicken', diet: 'non-veg', jainAvailable: false, note: 'Tandoor-roasted chicken in slow-simmered makhani' },
    { id: 'nv-kosha-mangsho', categoryId: 'nonveg-mains', name: 'Awadhi Mutton Rogan Josh', diet: 'non-veg', jainAvailable: false, premiumUpgradePerGuest: 95, note: 'Bone-in lamb slow-braised with Kashmiri chilli' },
    { id: 'nv-chicken-chettinad', categoryId: 'nonveg-mains', name: 'Chicken Chettinad', diet: 'non-veg', jainAvailable: false, note: 'Roasted star anise, kalpasi & freshly ground pepper' },
    { id: 'nv-goan-fish', categoryId: 'nonveg-mains', name: 'Goan Kokum Fish Curry', diet: 'non-veg', jainAvailable: false, note: 'Seer fish simmered in tangy coconut gravy' },
    { id: 'nv-egg-curry', categoryId: 'nonveg-mains', name: 'Dhaba Style Egg Masala', diet: 'egg', jainAvailable: false, note: 'Simmered eggs in roasted onion-tomato gravy' },

    // Dal & Rice
    { id: 'dr-dal-makhani', categoryId: 'dal-rice', name: '24-Hour Slow-Cooked Dal Makhani', diet: 'veg', jainAvailable: true, note: 'Whole urad lentils, white butter & cream' },
    { id: 'dr-dal-tadka', categoryId: 'dal-rice', name: 'Yellow Dal Tadka', diet: 'veg', jainAvailable: true, note: 'Toor & moong dal tempered with cumin & ghee' },
    { id: 'dr-subz-biryani', categoryId: 'dal-rice', name: 'Subz Dum Biryani', diet: 'veg', jainAvailable: true, note: 'Aged basmati layered with saffron & mint' },
    { id: 'dr-chicken-biryani', categoryId: 'dal-rice', name: 'Hyderabadi Chicken Dum Biryani', diet: 'non-veg', jainAvailable: false, note: 'Sealed handi basmati, caramelized onions' },
    { id: 'dr-jeera-pulao', categoryId: 'dal-rice', name: 'Kashmiri Jeera & Green Pea Pulao', diet: 'veg', jainAvailable: true, note: 'Fragrant long-grain basmati, whole cumin' },
    { id: 'dr-bisi-bele', categoryId: 'dal-rice', name: 'Bisi Bele Bath with Khara Boondi', diet: 'veg', jainAvailable: true, note: 'Traditional Bengaluru lentil & rice preparation' },

    // Assorted Breads
    { id: 'br-butter-naan', categoryId: 'breads', name: 'Butter Naan', diet: 'veg', jainAvailable: true },
    { id: 'br-garlic-naan', categoryId: 'breads', name: 'Roasted Garlic Naan', diet: 'veg', jainAvailable: false },
    { id: 'br-tandoori-roti', categoryId: 'breads', name: 'Whole Wheat Tandoori Roti', diet: 'veg', jainAvailable: true },
    { id: 'br-laccha-paratha', categoryId: 'breads', name: 'Flaky Laccha Paratha', diet: 'veg', jainAvailable: true },
    { id: 'br-malabar-parotta', categoryId: 'breads', name: 'Malabar Parotta', diet: 'veg', jainAvailable: true },
    { id: 'br-phulka', categoryId: 'breads', name: 'Ghee Phulka', diet: 'veg', jainAvailable: true },

    // Salad & Raita
    { id: 'sr-boondi-raita', categoryId: 'salad-raita', name: 'Roasted Cumin Boondi Raita', diet: 'veg', jainAvailable: true },
    { id: 'sr-pineapple-raita', categoryId: 'salad-raita', name: 'Mint & Pineapple Raita', diet: 'veg', jainAvailable: true },
    { id: 'sr-kachumber', categoryId: 'salad-raita', name: 'Garden Green & Kachumber Salad', diet: 'veg', jainAvailable: true },
    { id: 'sr-sprouts-chaat', categoryId: 'salad-raita', name: 'Pomegranate & Sprouted Moong Salad', diet: 'veg', jainAvailable: true },
    { id: 'sr-kimchi-slaw', categoryId: 'salad-raita', name: 'Sesame Asian Slaw', diet: 'veg', jainAvailable: false },

    // Desserts
    { id: 'ds-gulab-jamun', categoryId: 'desserts', name: 'Warm Khoya Gulab Jamun', diet: 'veg', jainAvailable: true, note: 'Saffron-cardamom syrup' },
    { id: 'ds-moong-halwa', categoryId: 'desserts', name: 'Ghee-Roasted Moong Dal Halwa', diet: 'veg', jainAvailable: true, note: 'Slow-cooked with toasted almonds' },
    { id: 'ds-rasmalai', categoryId: 'desserts', name: 'Kesar Pista Rasmalai', diet: 'veg', jainAvailable: true, note: 'Chilled saffron milk, crushed pistachios' },
    { id: 'ds-shahi-tukda', categoryId: 'desserts', name: 'Awadhi Shahi Tukda with Rabri', diet: 'veg', jainAvailable: true, note: 'Crisp brioche, reduced cardamom milk' },
    { id: 'ds-tiramisu', categoryId: 'desserts', name: 'Espresso Mascarpone Tiramisu (Eggless)', diet: 'veg', jainAvailable: true, premiumUpgradePerGuest: 55, note: 'Served in chilled glass shooters' },
    { id: 'ds-mysore-pak', categoryId: 'desserts', name: 'Warm Ghee Mysore Pak', diet: 'veg', jainAvailable: true, note: 'Prepared fresh 2 hours before service' },
  ],
  addOns: [
    // Flat Event Fees
    {
      id: 'ao-buffet-linen',
      type: 'flat',
      name: 'Standard Buffet Setup & Ivory Linen',
      detail: '6-ft buffet tables, pressed skirting, and table risers (one-time)',
      rate: 3500,
    },
    {
      id: 'ao-coffee-counter',
      type: 'flat',
      name: 'Live Espresso & Filter Coffee Counter',
      detail: 'Machine, brass davara tumblers, beans, and 1 barista for 3 hours',
      rate: 6500,
    },
    // Per-Guest Upgrades
    {
      id: 'ao-bone-china',
      type: 'per-guest',
      name: 'Bone China Crockery & Brass Flatware',
      detail: 'Upgrades standard plates to matte Bone China with linen napkins',
      rate: 95,
    },
    {
      id: 'ao-welcome-drinks',
      type: 'per-guest',
      name: 'Welcome Mocktail Pass-Around (2 Choices)',
      detail: 'Kokum fizz & spiced guava cooler served in glassware for 90 mins',
      rate: 75,
    },
    // Unit-Quantity Add-Ons
    {
      id: 'ao-extra-waiter',
      type: 'unit',
      name: 'Extra Uniformed Waiter',
      detail: 'Dedicated table-side service steward for 4 hours',
      rate: 1200,
      unitLabel: 'waiter',
      maxQuantity: 12,
    },
    {
      id: 'ao-round-table',
      type: 'unit',
      name: '6-Seater Round Table with Cover',
      detail: '5-ft banquet table with floor-length white cloth',
      rate: 650,
      unitLabel: 'table',
      maxQuantity: 30,
    },
    {
      id: 'ao-banquet-chair',
      type: 'unit',
      name: 'Cushioned Banquet Chair',
      detail: 'Cross-back or dressed banquet seating chair',
      rate: 120,
      unitLabel: 'chair',
      maxQuantity: 150,
    },
    // Quote-on-Call Add-Ons ("At Actuals")
    {
      id: 'ao-live-chaat',
      type: 'quote',
      name: 'Live Delhi Chaat Counter (4 Items)',
      detail: 'Pani puri, palak patta, dahi bhalla & aloo tikki with 2 chaat chefs',
    },
    {
      id: 'ao-floral-decor',
      type: 'quote',
      name: 'Custom Floral Buffet Styling',
      detail: 'Fresh seasonal flowers matched to your event palette',
    },
    {
      id: 'ao-outstation-transport',
      type: 'quote',
      name: 'Outstation Transport / Venue Logistics',
      detail: 'Distance beyond 15 km, lift-less terrace carry, or farmhouses',
    },
  ],
};

export const EVENT_TYPE_OPTIONS = [
  'Housewarming',
  'Birthday Dinner',
  'Corporate Lunch',
  'Engagement / Reception',
  'Anniversary',
  'Puja / Family Gathering',
];
