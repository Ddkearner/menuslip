import type { SlipLanguage } from '../types/menuslip';

export interface SlipStrings {
  photos: string;
  call: string;
  guests: string;
  vegGuests: string;
  nonVegGuests: string;
  splitVegNonVeg: string;
  singleCount: string;
  food: string;
  pureVeg: string;
  vegAndNonVeg: string;
  jain: string;
  eventDateArea: string;
  perPlateTab: string;
  bulkBoxesTab: string;
  packageHeading: string;
  selectMenuHeading: string;
  bulkMenuHeading: string;
  alwaysIncluded: string;
  addOnsHeading: string;
  searchDishes: string;
  searchBulkItems: string;
  reviewAndSend: string;
  reviewSlipTitle: string;
  sendOnWhatsApp: string;
  shareWithFamily: string;
  copyLink: string;
  copied: string;
  resetSlip: string;
  estimateLabel: string;
  estimatedRangeLabel: string;
  customQuoteLabel: string;
  quoteOnWhatsApp: string;
  approxRange: string;
  minShort: string;
  addAnotherFunction: string;
  additionalFunctions: string;
  dishesUnit: string;
  itemsUnit: string;
  perPlate: string;
  addLabel: string;
  menuTitle: string;
  noItemsFound: string;
  clearSearch: string;
}

const DICTIONARIES: Record<SlipLanguage, SlipStrings> = {
  en: {
    photos: 'Photos',
    call: 'Call',
    guests: 'Guests',
    vegGuests: 'Veg Guests',
    nonVegGuests: 'Non-Veg',
    splitVegNonVeg: 'Split Veg / Non-Veg count',
    singleCount: 'Use total count',
    food: 'Food',
    pureVeg: 'Pure Veg',
    vegAndNonVeg: 'Veg + Non-Veg',
    jain: 'Jain',
    eventDateArea: 'Event · Date · Area',
    perPlateTab: 'Per-Plate Packages',
    bulkBoxesTab: 'Bulk & Boxes',
    packageHeading: 'Package',
    selectMenuHeading: 'Select Menu',
    bulkMenuHeading: 'Bulk & Boxes Menu',
    alwaysIncluded: 'Always Included',
    addOnsHeading: 'Add-Ons',
    searchDishes: 'Search dishes...',
    searchBulkItems: 'Search kg trays, biryani, meal boxes...',
    reviewAndSend: 'Review & Send',
    reviewSlipTitle: 'Review Your Slip',
    sendOnWhatsApp: 'Send on WhatsApp',
    shareWithFamily: 'Share with Family',
    copyLink: 'Copy Link',
    copied: 'Copied',
    resetSlip: 'Reset selections',
    estimateLabel: 'Estimate',
    estimatedRangeLabel: 'Estimated range',
    customQuoteLabel: 'Custom Quote',
    quoteOnWhatsApp: 'Quote on WhatsApp',
    approxRange: 'Approx. range',
    minShort: 'Min',
    addAnotherFunction: 'Add another function / meal',
    additionalFunctions: 'Additional Functions',
    dishesUnit: 'dishes',
    itemsUnit: 'items',
    perPlate: '/plate',
    addLabel: 'Add',
    menuTitle: 'Menu',
    noItemsFound: 'No matching items found.',
    clearSearch: 'Clear search',
  },
  hinglish: {
    photos: 'Photos',
    call: 'Call',
    guests: 'Mehmaan (Guests)',
    vegGuests: 'Veg Mehmaan',
    nonVegGuests: 'Non-Veg',
    splitVegNonVeg: 'Veg / Non-Veg alag ginti karein',
    singleCount: 'Ek hi total rakhein',
    food: 'Khana',
    pureVeg: 'Pure Veg',
    vegAndNonVeg: 'Veg + Non-Veg',
    jain: 'Jain',
    eventDateArea: 'Function · Date · Area',
    perPlateTab: 'Per-Plate Packages',
    bulkBoxesTab: 'KG / Tray / Boxes',
    packageHeading: 'Package Chunein',
    selectMenuHeading: 'Menu Chunein',
    bulkMenuHeading: 'KG / Tray / Box Menu',
    alwaysIncluded: 'Hamesha Saath Milega',
    addOnsHeading: 'Extra Add-Ons',
    searchDishes: 'Dish khojein...',
    searchBulkItems: 'Biryani, kg tray, meal box khojein...',
    reviewAndSend: 'Slip Dekhein & Bhejein',
    reviewSlipTitle: 'Aapki Order Slip',
    sendOnWhatsApp: 'WhatsApp par Bhejein',
    shareWithFamily: 'Family ko Share Karein',
    copyLink: 'Link Copy Karein',
    copied: 'Copy Ho Gaya',
    resetSlip: 'Reset karein',
    estimateLabel: 'Andaaza Kharch',
    estimatedRangeLabel: 'Andaaza Range',
    customQuoteLabel: 'Custom Quote',
    quoteOnWhatsApp: 'Rate WhatsApp par',
    approxRange: 'Lagbhag',
    minShort: 'Kam se kam',
    addAnotherFunction: 'Ek aur function / meal jodein',
    additionalFunctions: 'Baaki Functions',
    dishesUnit: 'dishes',
    itemsUnit: 'items',
    perPlate: '/plate',
    addLabel: 'Add',
    menuTitle: 'Menu',
    noItemsFound: 'Koi item nahi mila.',
    clearSearch: 'Search hatayein',
  },
  hi: {
    photos: 'फ़ोटो',
    call: 'कॉल',
    guests: 'मेहमान',
    vegGuests: 'शाकाहारी',
    nonVegGuests: 'मांसाहारी',
    splitVegNonVeg: 'शाकाहारी / मांसाहारी अलग गिनती',
    singleCount: 'कुल मेहमान रखें',
    food: 'भोजन',
    pureVeg: 'शुद्ध शाकाहारी',
    vegAndNonVeg: 'वेज + नॉन-वेज',
    jain: 'जैन',
    eventDateArea: 'समारोह · तारीख · पता',
    perPlateTab: 'प्रति-प्लेट पैकेज',
    bulkBoxesTab: 'मेनू / रेट कार्ड',
    packageHeading: 'पैकेज चुनें',
    selectMenuHeading: 'मेनू चुनें',
    bulkMenuHeading: 'मेनू',
    alwaysIncluded: 'पैकेज में शामिल',
    addOnsHeading: 'अतिरिक्त सेवाएं',
    searchDishes: 'व्यंजन खोजें...',
    searchBulkItems: 'मेनू में खोजें...',
    reviewAndSend: 'स्लिप देखें और भेजें',
    reviewSlipTitle: 'आपकी ऑर्डर स्लिप',
    sendOnWhatsApp: 'व्हाट्सएप पर भेजें',
    shareWithFamily: 'परिवार को भेजें',
    copyLink: 'लिंक कॉपी करें',
    copied: 'कॉपी हो गया',
    resetSlip: 'रीसेट करें',
    estimateLabel: 'अनुमानित खर्च',
    estimatedRangeLabel: 'अनुमानित रेंज',
    customQuoteLabel: 'कस्टम कोटेशन',
    quoteOnWhatsApp: 'रेट व्हाट्सएप पर',
    approxRange: 'लगभग',
    minShort: 'न्यूनतम',
    addAnotherFunction: 'अन्य समारोह / भोजन जोड़ें',
    additionalFunctions: 'अन्य समारोह',
    dishesUnit: 'व्यंजन',
    itemsUnit: 'आइटम',
    perPlate: '/प्लेट',
    addLabel: 'जोड़ें',
    menuTitle: 'मेनू',
    noItemsFound: 'कोई आइटम नहीं मिला।',
    clearSearch: 'खोज हटाएं',
  },
};

export function getSlipStrings(language?: SlipLanguage): SlipStrings {
  if (language && language in DICTIONARIES) {
    return DICTIONARIES[language];
  }
  return DICTIONARIES.en;
}
