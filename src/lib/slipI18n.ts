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
  allDiet: string;
  vegDiet: string;
  pureVeg: string;
  vegAndNonVeg: string;
  jain: string;
  eventDateArea: string;
  perPlateTab: string;
  bulkBoxesTab: string;
  directMenuTab: string;
  packageHeading: string;
  selectMenuHeading: string;
  bulkMenuHeading: string;
  directMenuHeading: string;
  alwaysIncluded: string;
  addOnsHeading: string;
  searchDishes: string;
  searchBulkItems: string;
  searchMenuShort: string;
  reviewAndSend: string;
  reviewShort: string;
  reviewSlipTitle: string;
  sendOnWhatsApp: string;
  shareWithFamily: string;
  copyLink: string;
  copied: string;
  resetSlip: string;
  estimateLabel: string;
  estShort: string;
  estimatedRangeLabel: string;
  customQuoteLabel: string;
  quoteOnWhatsApp: string;
  addItemsToEstimate: string;
  approxRange: string;
  minShort: string;
  guestsBilled: string;
  forReference: string;
  editLabel: string;
  addAnotherFunction: string;
  additionalFunctions: string;
  guestSingular: string;
  guestsPlural: string;
  dishSingular: string;
  dishesUnit: string;
  itemSingular: string;
  itemsUnit: string;
  perPlate: string;
  addLabel: string;
  menuTitle: string;
  noItemsFound: string;
  clearSearch: string;
  tapAgainToReset: string;
  eventDetailsHint: string;
  doneLabel: string;
  addDetailsLabel: string;
  whatsapp: string;
  selectedUnit: string;
  chooseExact: string;
  chooseAny: string;
  fromItemsPrefix: string;
  fromItemsSuffix: string;
  selectAsMany: string;
  freePickLabel: string;
  customDishLabel: string;
  customDishPlaceholder: string;
  minGuestsLockedHint: string;
  detailsLabel: string;
  moreLabel: string;
  licensesHeading: string;
  certificatesHeading: string;
  linksHeading: string;
  contactHeading: string;
  copyLabel: string;
  viewDocument: string;
  aboutHeading: string;
  closeLabel: string;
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
    allDiet: 'All',
    vegDiet: 'Veg',
    pureVeg: 'Pure Veg',
    vegAndNonVeg: 'Veg + Non-Veg',
    jain: 'Jain',
    eventDateArea: 'Event · Date · Area',
    perPlateTab: 'Per-Plate Packages',
    bulkBoxesTab: 'Bulk & Boxes',
    directMenuTab: 'Menu',
    packageHeading: 'Package',
    selectMenuHeading: 'Select Menu',
    bulkMenuHeading: 'Bulk & Boxes Menu',
    directMenuHeading: 'Menu',
    alwaysIncluded: 'Always Included',
    addOnsHeading: 'Add-Ons',
    searchDishes: 'Search dishes...',
    searchBulkItems: 'Search kg trays, biryani, meal boxes...',
    searchMenuShort: 'Search menu...',
    reviewAndSend: 'Review & Send',
    reviewShort: 'Review',
    reviewSlipTitle: 'Review Your Slip',
    sendOnWhatsApp: 'Send on WhatsApp',
    shareWithFamily: 'Share with Family',
    copyLink: 'Copy Link',
    copied: 'Copied',
    resetSlip: 'Reset selections',
    estimateLabel: 'Estimate',
    estShort: 'est.',
    estimatedRangeLabel: 'Estimated range',
    customQuoteLabel: 'Custom Quote',
    quoteOnWhatsApp: 'Quote on WhatsApp',
    addItemsToEstimate: 'Add items to estimate',
    approxRange: 'Approx. range',
    minShort: 'Min',
    guestsBilled: 'guests billed',
    forReference: 'For reference',
    editLabel: 'Edit',
    addAnotherFunction: 'Add another function / meal',
    additionalFunctions: 'Additional Functions',
    guestSingular: 'guest',
    guestsPlural: 'guests',
    dishSingular: 'dish',
    dishesUnit: 'dishes',
    itemSingular: 'item',
    itemsUnit: 'items',
    perPlate: '/plate',
    addLabel: 'Add',
    menuTitle: 'Menu',
    noItemsFound: 'No matching items found.',
    clearSearch: 'Clear search',
    tapAgainToReset: 'Tap again to reset',
    eventDetailsHint: 'Add date, venue, meal time or notes (optional)',
    doneLabel: 'Done',
    addDetailsLabel: 'Add',
    whatsapp: 'WhatsApp',
    selectedUnit: 'selected',
    chooseExact: 'Choose',
    chooseAny: 'Choose any',
    fromItemsPrefix: 'from',
    fromItemsSuffix: 'items',
    selectAsMany: 'Select as many as you like',
    freePickLabel: 'Free pick',
    customDishLabel: 'Other / Custom dish request (optional)',
    customDishPlaceholder: 'e.g. Any dish not listed above...',
    minGuestsLockedHint: 'Min',
    detailsLabel: 'Details',
    moreLabel: 'more',
    licensesHeading: 'Licenses & Registrations',
    certificatesHeading: 'Certificates & Standards',
    linksHeading: 'Links',
    contactHeading: 'Contact',
    copyLabel: 'Copy',
    viewDocument: 'View',
    aboutHeading: 'About & Credentials',
    closeLabel: 'Close',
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
    allDiet: 'Sab',
    vegDiet: 'Veg',
    pureVeg: 'Pure Veg',
    vegAndNonVeg: 'Veg + Non-Veg',
    jain: 'Jain',
    eventDateArea: 'Function · Date · Area',
    perPlateTab: 'Per-Plate Packages',
    bulkBoxesTab: 'KG / Tray / Boxes',
    directMenuTab: 'Menu',
    packageHeading: 'Package Chunein',
    selectMenuHeading: 'Menu Chunein',
    bulkMenuHeading: 'KG / Tray / Box Menu',
    directMenuHeading: 'Menu',
    alwaysIncluded: 'Hamesha Saath Milega',
    addOnsHeading: 'Extra Add-Ons',
    searchDishes: 'Dish khojein...',
    searchBulkItems: 'Biryani, kg tray, meal box khojein...',
    searchMenuShort: 'Menu khojein...',
    reviewAndSend: 'Slip Dekhein & Bhejein',
    reviewShort: 'Dekhein',
    reviewSlipTitle: 'Aapki Order Slip',
    sendOnWhatsApp: 'WhatsApp par Bhejein',
    shareWithFamily: 'Family ko Share Karein',
    copyLink: 'Link Copy Karein',
    copied: 'Copy Ho Gaya',
    resetSlip: 'Reset karein',
    estimateLabel: 'Andaaza Kharch',
    estShort: 'andaaza',
    estimatedRangeLabel: 'Andaaza Range',
    customQuoteLabel: 'Custom Quote',
    quoteOnWhatsApp: 'Rate WhatsApp par',
    addItemsToEstimate: 'Item jodein estimate ke liye',
    approxRange: 'Lagbhag',
    minShort: 'Kam se kam',
    guestsBilled: 'mehmaan billed',
    forReference: 'Jaankari ke liye',
    editLabel: 'Badlein',
    addAnotherFunction: 'Ek aur function / meal jodein',
    additionalFunctions: 'Baaki Functions',
    guestSingular: 'mehmaan',
    guestsPlural: 'mehmaan',
    dishSingular: 'dish',
    dishesUnit: 'dishes',
    itemSingular: 'item',
    itemsUnit: 'items',
    perPlate: '/plate',
    addLabel: 'Add',
    menuTitle: 'Menu',
    noItemsFound: 'Koi item nahi mila.',
    clearSearch: 'Search hatayein',
    tapAgainToReset: 'Reset ke liye dobara dabayein',
    eventDetailsHint: 'Date, jagah, samay ya note jodein (optional)',
    doneLabel: 'Done',
    addDetailsLabel: 'Jodein',
    whatsapp: 'WhatsApp',
    selectedUnit: 'chune',
    chooseExact: 'Chunein',
    chooseAny: 'Koi bhi',
    fromItemsPrefix: 'me se',
    fromItemsSuffix: 'items',
    selectAsMany: 'Jitne chahein utne chunein',
    freePickLabel: 'Free pick',
    customDishLabel: 'Koi aur dish request (optional)',
    customDishPlaceholder: 'Jaise list me na ho koi dish...',
    minGuestsLockedHint: 'Kam se kam',
    detailsLabel: 'Details',
    moreLabel: 'aur',
    licensesHeading: 'License & Registration',
    certificatesHeading: 'Certificates',
    linksHeading: 'Links',
    contactHeading: 'Sampark',
    copyLabel: 'Copy',
    viewDocument: 'Dekhein',
    aboutHeading: 'Jaankari & License',
    closeLabel: 'Band karein',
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
    allDiet: 'सभी',
    vegDiet: 'शाकाहारी',
    pureVeg: 'शुद्ध शाकाहारी',
    vegAndNonVeg: 'शाकाहारी + मांसाहारी',
    jain: 'जैन',
    eventDateArea: 'समारोह · तारीख · पता',
    perPlateTab: 'प्रति-प्लेट पैकेज',
    bulkBoxesTab: 'थोक / बॉक्स मेनू',
    directMenuTab: 'मेनू',
    packageHeading: 'पैकेज चुनें',
    selectMenuHeading: 'मेनू चुनें',
    bulkMenuHeading: 'मेनू',
    directMenuHeading: 'मेनू',
    alwaysIncluded: 'पैकेज में शामिल',
    addOnsHeading: 'अतिरिक्त सेवाएं',
    searchDishes: 'व्यंजन खोजें...',
    searchBulkItems: 'मेनू में खोजें...',
    searchMenuShort: 'मेनू खोजें...',
    reviewAndSend: 'स्लिप देखें और भेजें',
    reviewShort: 'देखें',
    reviewSlipTitle: 'आपकी ऑर्डर स्लिप',
    sendOnWhatsApp: 'व्हाट्सएप पर भेजें',
    shareWithFamily: 'परिवार को भेजें',
    copyLink: 'लिंक कॉपी करें',
    copied: 'कॉपी हो गया',
    resetSlip: 'रीसेट करें',
    estimateLabel: 'अनुमानित खर्च',
    estShort: 'अनुमान',
    estimatedRangeLabel: 'अनुमानित रेंज',
    customQuoteLabel: 'कस्टम कोटेशन',
    quoteOnWhatsApp: 'रेट व्हाट्सएप पर',
    addItemsToEstimate: 'अनुमान के लिए आइटम जोड़ें',
    approxRange: 'लगभग',
    minShort: 'न्यूनतम',
    guestsBilled: 'मेहमान बिल',
    forReference: 'संदर्भ के लिए',
    editLabel: 'बदलें',
    addAnotherFunction: 'अन्य समारोह / भोजन जोड़ें',
    additionalFunctions: 'अन्य समारोह',
    guestSingular: 'मेहमान',
    guestsPlural: 'मेहमान',
    dishSingular: 'व्यंजन',
    dishesUnit: 'व्यंजन',
    itemSingular: 'आइटम',
    itemsUnit: 'आइटम',
    perPlate: '/प्लेट',
    addLabel: 'जोड़ें',
    menuTitle: 'मेनू',
    noItemsFound: 'कोई आइटम नहीं मिला।',
    clearSearch: 'खोज हटाएं',
    tapAgainToReset: 'रीसेट के लिए फिर से दबाएं',
    eventDetailsHint: 'तारीख, पता, समय या विशेष निर्देश जोड़ें (वैकल्पिक)',
    doneLabel: 'हो गया',
    addDetailsLabel: 'जोड़ें',
    whatsapp: 'व्हाट्सएप',
    selectedUnit: 'चुने गए',
    chooseExact: 'चुनें',
    chooseAny: 'कोई भी',
    fromItemsPrefix: 'में से',
    fromItemsSuffix: 'आइटम',
    selectAsMany: 'जितने चाहें उतने चुनें',
    freePickLabel: 'असीमित चयन',
    customDishLabel: 'अन्य / कस्टम व्यंजन अनुरोध (वैकल्पिक)',
    customDishPlaceholder: 'जैसे कोई व्यंजन जो सूची में न हो...',
    minGuestsLockedHint: 'न्यूनतम',
    detailsLabel: 'विवरण',
    moreLabel: 'अन्य',
    licensesHeading: 'लाइसेंस और पंजीकरण',
    certificatesHeading: 'प्रमाणपत्र',
    linksHeading: 'लिंक',
    contactHeading: 'संपर्क',
    copyLabel: 'कॉपी',
    viewDocument: 'देखें',
    aboutHeading: 'परिचय और प्रमाणपत्र',
    closeLabel: 'बंद करें',
  },
};

export function getSlipStrings(language?: SlipLanguage): SlipStrings {
  if (language && language in DICTIONARIES) {
    return DICTIONARIES[language];
  }
  return DICTIONARIES.en;
}
