"use strict";
/* DevapatlaOne — original demo quick-commerce storefront.
   All branding, product names and data are original. No real payment/delivery.
   Prices are ALWAYS recomputed from this catalogue, never from stored cart data. */

const CATEGORIES = [
  { id: "fruits-veg", name: "Fruits & Vegetables", icon: "leaf", bg: "#e6f4df", img: "assets/categories/fruits-veg.jpg" },
  { id: "dairy-bakery", name: "Dairy & Bakery", icon: "milk", bg: "#e8f1fb", img: "assets/categories/dairy-bakery.jpg" },
  { id: "staples", name: "Atta, Rice & Staples", icon: "wheat", bg: "#fdf0d5", img: "assets/categories/staples.jpg" },
  { id: "snacks", name: "Snacks & Munchies", icon: "cookie", bg: "#fde8e0", img: "assets/categories/snacks.jpg" },
  { id: "drinks", name: "Cold Drinks & Juices", icon: "cup", bg: "#e0f5f2", img: "assets/categories/drinks.jpg" },
  { id: "household", name: "Household Essentials", icon: "home", bg: "#ece9fb", img: "assets/categories/household.jpg" },
  { id: "personal-care", name: "Personal Care", icon: "sparkle", bg: "#fde7f1", img: "assets/categories/personal-care.jpg" },
  { id: "breakfast", name: "Breakfast & Instant", icon: "egg", bg: "#fff3cf", img: "assets/categories/breakfast.jpg" },
];
const CAT_BG = Object.fromEntries(CATEGORIES.map(c => [c.id, c.bg]));
const CAT_NAME = Object.fromEntries(CATEGORIES.map(c => [c.id, c.name]));

/* [name, category, unit, price, mrp, rating, stock, veg(1/0), icon] — original demo catalogue */
const RAW = [
  ["Farm Fresh Tomato","fruits-veg","500 g",28,45,4.4,40,1,"🍅"],["Village Banana Robusta","fruits-veg","6 pcs",42,60,4.6,35,1,"🍌"],
  ["Crisp Onion","fruits-veg","1 kg",38,55,4.3,50,1,"🧅"],["Farm Potato","fruits-veg","1 kg",34,48,4.4,45,1,"🥔"],
  ["Green Chilli","fruits-veg","100 g",16,25,4.2,30,1,"🌶️"],["Fresh Coriander Bunch","fruits-veg","100 g",14,20,4.5,25,1,"🌿"],
  ["Sweet Mango (Seasonal)","fruits-veg","1 kg",149,220,4.7,18,1,"🥭"],["Tender Coconut","fruits-veg","1 pc",45,65,4.6,22,1,"🥥"],
  ["Ladies Finger","fruits-veg","500 g",36,52,4.3,28,1,"🥒"],
  ["Village Fresh Milk","dairy-bakery","500 ml",27,30,4.7,60,1,"🥛"],["Thick Curd Cup","dairy-bakery","400 g",38,45,4.6,40,1,"🍶"],
  ["Farm Paneer","dairy-bakery","200 g",92,120,4.5,20,1,"🧀"],["Salted Butter","dairy-bakery","100 g",58,68,4.6,30,1,"🧈"],
  ["Whole Wheat Bread","dairy-bakery","400 g",35,45,4.4,26,1,"🍞"],["Brown Eggs (Farm)","dairy-bakery","6 pcs",54,72,4.5,24,0,"🥚"],
  ["Mozzarella Cheese Slice","dairy-bakery","200 g",118,145,4.4,15,1,"🧀"],["Sweet Lassi Bottle","dairy-bakery","200 ml",30,40,4.5,32,1,"🥛"],
  ["Milk Rusk Pack","dairy-bakery","300 g",42,55,4.3,20,1,"🍞"],
  ["Sona Masoori Rice","staples","5 kg",329,420,4.7,25,1,"🍚"],["Whole Wheat Atta","staples","5 kg",245,310,4.6,22,1,"🌾"],
  ["Toor Dal","staples","1 kg",138,175,4.5,30,1,"🫘"],["Groundnut Oil","staples","1 L",168,210,4.5,20,1,"🫙"],
  ["Rock Salt","staples","1 kg",28,40,4.4,40,1,"🧂"],["Turmeric Powder","staples","200 g",52,70,4.6,28,1,"🟡"],
  ["Red Chilli Powder","staples","200 g",64,85,4.5,26,1,"🌶️"],["Jaggery Block","staples","500 g",48,65,4.6,18,1,"🟤"],
  ["Raw Peanuts","staples","500 g",72,95,4.5,24,1,"🥜"],
  ["Masala Potato Chips","snacks","150 g",40,60,4.4,45,1,"🍟"],["Roasted Makhana","snacks","100 g",99,140,4.5,20,1,"🍿"],
  ["Coconut Cookies","snacks","300 g",55,75,4.4,30,1,"🍪"],["Spicy Mixture","snacks","400 g",85,115,4.5,26,1,"🥨"],
  ["Dark Chocolate Bar","snacks","80 g",79,110,4.7,28,1,"🍫"],["Peanut Chikki","snacks","200 g",45,60,4.6,34,1,"🍬"],
  ["Banana Chips","snacks","200 g",68,90,4.5,22,1,"🍌"],["Salted Cashews","snacks","200 g",189,260,4.7,14,1,"🥜"],
  ["Instant Noodle Cup","snacks","70 g",35,50,4.2,0,1,"🍜"],
  ["Tender Coconut Water","drinks","350 ml",45,60,4.6,30,1,"🥥"],["Mango Juice","drinks","1 L",99,135,4.5,24,1,"🧃"],
  ["Cold Coffee Bottle","drinks","250 ml",69,95,4.4,20,1,"🧋"],["Sparkling Lemon Soda","drinks","750 ml",45,60,4.3,36,1,"🍋"],
  ["Buttermilk Spiced","drinks","200 ml",20,28,4.5,40,1,"🥛"],["Orange Juice","drinks","1 L",105,140,4.5,18,1,"🍊"],
  ["Mineral Water","drinks","1 L",20,25,4.6,80,1,"💧"],["Masala Tea Leaves","drinks","250 g",115,150,4.6,22,1,"🍵"],
  ["Filter Coffee Powder","drinks","200 g",132,170,4.7,16,1,"☕"],
  ["Dishwash Gel","household","500 ml",99,135,4.5,26,1,"🧽"],["Laundry Detergent","household","1 kg",148,199,4.5,20,1,"🧺"],
  ["Floor Cleaner","household","975 ml",165,220,4.4,16,1,"🪣"],["Garbage Bags (Medium)","household","30 pcs",79,110,4.4,30,1,"🗑️"],
  ["Mosquito Coil Pack","household","10 pcs",42,55,4.2,34,1,"🦟"],["Kitchen Tissue Roll","household","2 rolls",89,120,4.5,24,1,"🧻"],
  ["Scrub Pad Combo","household","3 pcs",35,50,4.3,40,1,"🧽"],["Toilet Cleaner","household","500 ml",92,125,4.4,22,1,"🚿"],
  ["Matchbox Pack","household","10 pcs",25,35,4.4,50,1,"🔥"],
  ["Neem Face Wash","personal-care","100 ml",118,160,4.4,20,1,"🧴"],["Coconut Hair Oil","personal-care","200 ml",86,115,4.6,26,1,"🥥"],
  ["Sandal Soap Bar","personal-care","125 g",42,58,4.5,44,1,"🧼"],["Herbal Shampoo","personal-care","340 ml",168,230,4.4,18,1,"🧴"],
  ["Toothpaste Mint","personal-care","150 g",95,130,4.6,30,1,"🪥"],["Body Lotion","personal-care","200 ml",145,199,4.4,16,1,"🧴"],
  ["Sunscreen SPF 50","personal-care","50 g",249,340,4.5,12,1,"☀️"],["Hand Wash Refill","personal-care","750 ml",99,140,4.5,22,1,"🫧"],
  ["Cotton Pads","personal-care","50 pcs",65,90,4.4,28,1,"☁️"],
  ["Idli Rice Batter","breakfast","1 kg",68,90,4.6,20,1,"🍚"],["Instant Upma Mix","breakfast","500 g",84,110,4.3,18,1,"🍲"],
  ["Rolled Oats","breakfast","1 kg",165,220,4.6,20,1,"🥣"],["Cornflakes Honey","breakfast","475 g",185,245,4.4,16,1,"🌽"],
  ["Peanut Butter Crunchy","breakfast","340 g",178,240,4.6,15,1,"🥜"],["Mixed Fruit Jam","breakfast","500 g",128,170,4.5,18,1,"🍓"],
  ["Instant Poha Mix","breakfast","400 g",72,95,4.3,22,1,"🍚"],["Ragi Flour","breakfast","1 kg",78,105,4.6,24,1,"🌾"],
  ["Frozen Green Peas","breakfast","500 g",88,120,4.5,0,1,"🫛"],
];
const PRODUCTS = RAW.map((r, i) => ({
  id: "p" + (i + 1), name: r[0], cat: r[1], unit: r[2], price: r[3], mrp: r[4],
  rating: r[5], stock: r[6], veg: !!r[7], icon: r[8],
  desc: "Fresh, quality-checked " + r[0].toLowerCase() + " packed close to home in Devapatla. Store in a cool, dry place and check the pack date on delivery.",
}));
const BY_ID = Object.fromEntries(PRODUCTS.map(p => [p.id, p]));
const PRODUCT_IMG = {"p1": "assets/products/farm-fresh-tomato.jpg", "p2": "assets/products/village-banana-robusta.jpg", "p3": "assets/products/crisp-onion.jpg", "p4": "assets/products/farm-potato.jpg", "p5": "assets/products/green-chilli.jpg", "p6": "assets/products/fresh-coriander-bunch.jpg", "p7": "assets/products/sweet-mango-seasonal.jpg", "p8": "assets/products/tender-coconut.jpg", "p9": "assets/products/ladies-finger.jpg", "p10": "assets/products/village-fresh-milk.jpg", "p11": "assets/products/thick-curd-cup.jpg", "p12": "assets/products/farm-paneer.jpg", "p13": "assets/products/salted-butter.jpg", "p14": "assets/products/whole-wheat-bread.jpg", "p15": "assets/products/brown-eggs-farm.jpg", "p16": "assets/products/mozzarella-cheese-slice.jpg", "p17": "assets/products/sweet-lassi-bottle.jpg", "p18": "assets/products/milk-rusk-pack.jpg", "p19": "assets/products/sona-masoori-rice.jpg", "p20": "assets/products/whole-wheat-atta.jpg", "p21": "assets/products/toor-dal.jpg", "p22": "assets/products/groundnut-oil.jpg", "p23": "assets/products/rock-salt.jpg", "p24": "assets/products/turmeric-powder.jpg", "p25": "assets/products/red-chilli-powder.jpg", "p27": "assets/products/raw-peanuts.jpg", "p28": "assets/products/masala-potato-chips.jpg", "p29": "assets/products/roasted-makhana.jpg", "p30": "assets/products/coconut-cookies.jpg", "p31": "assets/products/spicy-mixture.jpg", "p32": "assets/products/dark-chocolate-bar.jpg", "p33": "assets/products/peanut-chikki.jpg", "p34": "assets/products/banana-chips.jpg", "p35": "assets/products/salted-cashews.jpg", "p36": "assets/products/instant-noodle-cup.jpg", "p37": "assets/products/tender-coconut-water.jpg", "p38": "assets/products/mango-juice.jpg", "p39": "assets/products/cold-coffee-bottle.jpg", "p40": "assets/products/sparkling-lemon-soda.jpg", "p42": "assets/products/orange-juice.jpg", "p43": "assets/products/mineral-water.jpg", "p44": "assets/products/masala-tea-leaves.jpg", "p45": "assets/products/filter-coffee-powder.jpg", "p46": "assets/products/dishwash-gel.jpg", "p47": "assets/products/laundry-detergent.jpg", "p48": "assets/products/floor-cleaner.jpg", "p49": "assets/products/garbage-bags-medium.jpg", "p50": "assets/products/mosquito-coil-pack.jpg", "p51": "assets/products/kitchen-tissue-roll.jpg", "p52": "assets/products/scrub-pad-combo.jpg", "p53": "assets/products/toilet-cleaner.jpg", "p54": "assets/products/matchbox-pack.jpg", "p55": "assets/products/neem-face-wash.jpg", "p57": "assets/products/sandal-soap-bar.jpg", "p58": "assets/products/herbal-shampoo.jpg", "p59": "assets/products/toothpaste-mint.jpg", "p60": "assets/products/body-lotion.jpg", "p61": "assets/products/sunscreen-spf-50.jpg", "p62": "assets/products/hand-wash-refill.jpg", "p63": "assets/products/cotton-pads.jpg", "p64": "assets/products/idli-rice-batter.jpg", "p65": "assets/products/instant-upma-mix.jpg", "p66": "assets/products/rolled-oats.jpg", "p67": "assets/products/cornflakes-honey.jpg", "p68": "assets/products/peanut-butter-crunchy.jpg", "p69": "assets/products/mixed-fruit-jam.jpg", "p70": "assets/products/instant-poha-mix.jpg", "p72": "assets/products/frozen-green-peas.jpg"};


const AREAS = [
  { name: "Devapatla Main Road", eta: 12 }, { name: "Devapatla Bus Stand Area", eta: 14 },
  { name: "School Street, Devapatla", eta: 15 }, { name: "Temple Street, Devapatla", eta: 16 },
  { name: "Rayachoti Road (near Devapatla)", eta: 22 }, { name: "Nearby Village Pickup Point", eta: 28 },
];

const COUPONS = {
  FIRST50: { label: "₹50 off", min: 299, type: "flat", value: 50 },
  FREEDEL: { label: "Free delivery", min: 99, type: "freedel", value: 0 },
  FRESH20: { label: "20% off up to ₹80", min: 199, type: "pct", value: 20, cap: 80 },
};
const FREE_DELIVERY_ABOVE = 199, DELIVERY_FEE = 25, HANDLING_FEE = 5, MAX_QTY = 10;

const money = n => "₹" + Math.round(n).toLocaleString("en-IN");
const discountPct = p => p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0;
const clampQty = (q, stock) => Math.max(0, Math.min(MAX_QTY, stock == null ? MAX_QTY : stock, Math.floor(Number(q) || 0)));

/* Pure bill logic — unit-tested in tests/logic.test.js.
   items: [{price, mrp, qty}] taken from the catalogue, never from storage. */
function computeBill(items, couponCode) {
  const clean = (items || []).filter(i => i && i.qty > 0 && i.price >= 0)
    .map(i => ({ price: i.price, mrp: Math.max(i.mrp || i.price, i.price), qty: clampQty(i.qty) }));
  const subtotal = clean.reduce((s, i) => s + i.price * i.qty, 0);
  const mrpTotal = clean.reduce((s, i) => s + i.mrp * i.qty, 0);
  let couponDiscount = 0, couponFreeDel = false, couponOk = false, couponMsg = "";
  const code = String(couponCode || "").trim().toUpperCase();
  if (code) {
    const c = COUPONS[code];
    if (!c) couponMsg = "That coupon code is not valid.";
    else if (subtotal < c.min) couponMsg = code + " needs a subtotal of " + money(c.min) + " (add " + money(c.min - subtotal) + " more).";
    else {
      couponOk = true; couponMsg = code + " applied — " + c.label + ".";
      if (c.type === "flat") couponDiscount = Math.min(c.value, subtotal);
      if (c.type === "pct") couponDiscount = Math.min(Math.floor(subtotal * c.value / 100), c.cap, subtotal);
      if (c.type === "freedel") couponFreeDel = true;
    }
  }
  const deliveryFee = subtotal === 0 || subtotal >= FREE_DELIVERY_ABOVE || couponFreeDel ? 0 : DELIVERY_FEE;
  const handlingFee = subtotal === 0 || subtotal >= 499 ? 0 : HANDLING_FEE;
  const grandTotal = Math.max(0, subtotal - couponDiscount + deliveryFee + handlingFee);
  return { subtotal, mrpTotal, savings: mrpTotal - subtotal + couponDiscount, couponDiscount,
    deliveryFee, handlingFee, grandTotal, couponOk, couponMsg,
    itemCount: clean.reduce((s, i) => s + i.qty, 0) };
}
function validPhone(v) { return /^[6-9]\d{9}$/.test(String(v || "").replace(/[\s-]/g, "").replace(/^\+91/, "")); }
function validPincode(v) { return /^\d{6}$/.test(String(v || "").trim()); }


/* ----- v4 themes, settings, i18n (pure, unit-tested) ----- */
const THEMES = [{ id: "market", name: "Market", desc: "Clean white + green market", colors: ["#177245", "#ffffff", "#f59e0b"], meta: "#143c2a" }];
const LANGUAGES = ["en", "te", "hi"];
function normalizeSettings(input, opts) {
  const o = (input && typeof input === "object") ? input : {};
  const pref = opts || {};
  return {
    theme: "market", // one Market theme only; old saved themes are ignored
    density: o.density === "compact" ? "compact" : "comfortable",
    reduceMotion: typeof o.reduceMotion === "boolean" ? o.reduceMotion : Boolean(pref.prefersReducedMotion),
    language: LANGUAGES.includes(o.language) ? o.language : "en",
    vegOnlyDefault: o.vegOnlyDefault === true,
    notifOrder: o.notifOrder !== false,
    notifOffers: o.notifOffers === true,
    preferredArea: typeof o.preferredArea === "string" ? o.preferredArea.slice(0, 80) : "",
    deliveryInstructions: typeof o.deliveryInstructions === "string" ? o.deliveryInstructions.slice(0, 200) : "",
  };
}
const I18N = {
  en: { wishlist:"Wishlist",orders:"Orders",settings:"Settings",home:"Home",categories:"Categories",search:"Search",shop:"Shop",cart:"Cart",myCart:"My Cart",login:"Login",
    searchPh:'Search milk, rice…',deliveryIn:"{eta} minutes",shopByCategory:"Shop by category",
    bestsellers:"Bestsellers near you",bigDiscounts:"Today's big discounts",freshRail:"Fresh fruits, veg & dairy",snackRail:"Snacks & cold drinks",
    howWorks:"How DevapatlaOne works",yourWishlist:"Your wishlist",yourOrders:"Your orders",checkout:"Checkout",accountHelp:"Account & help",
    appearance:"Display",density:"Display density",
    densityHint:"Compact fits more products on screen.",reduceMotion:"Reduce motion",reduceMotionHint:"Turns off animations and smooth scrolling.",
    language:"Language",languageHint:"Main labels change; product names stay in English.",account:"Account",yourName:"Your name",phone:"Phone",
    saveProfile:"Save profile",deliveryAddress:"Delivery address",notifications:"Notifications",
    notifHint:"Notification preferences are saved on this device.",orderUpdates:"Order updates",
    orderUpdatesHint:"Show a message when your order status changes.",offers:"Offers & coupons",offersHint:"Show offer reminders on this device.",
    deliveryPrefs:"Delivery preferences",preferredArea:"Preferred delivery area",preferredAreaHint:"Also updates the header ETA.",
    deliveryInstructions:"Delivery instructions",vegDefault:"Veg-only by default",vegDefaultHint:"Catalogue opens with the veg-only filter on.",
    privacyData:"Privacy & data",privacyHint:"Everything below is stored only in this browser.",exportData:"Export my data (JSON)",
    clearCart:"Clear cart",clearWishlist:"Clear wishlist",clearOrders:"Clear orders",resetSettings:"Reset settings",
    clearAll:"Clear all my local data",about:"About",help:"Help" },
  te: { wishlist:"విష్‌లిస్ట్",orders:"ఆర్డర్లు",settings:"సెట్టింగ్‌లు",home:"హోమ్",categories:"కేటగిరీలు",search:"వెతకండి",shop:"షాప్",cart:"కార్ట్",myCart:"నా కార్ట్",login:"లాగిన్",
    searchPh:'"పాలు", "అరటి", "బియ్యం" వెతకండి…',deliveryIn:"{eta} నిమిషాల్లో డెలివరీ",shopByCategory:"కేటగిరీ ద్వారా కొనండి",
    bestsellers:"మీ దగ్గర బెస్ట్‌సెల్లర్లు",bigDiscounts:"ఈరోజు పెద్ద డిస్కౌంట్లు",freshRail:"తాజా పండ్లు, కూరగాయలు & పాలు",snackRail:"స్నాక్స్ & కోల్డ్ డ్రింక్స్",
    howWorks:"DevapatlaOne ఎలా పనిచేస్తుంది",yourWishlist:"మీ విష్‌లిస్ట్",yourOrders:"మీ ఆర్డర్లు",checkout:"చెకౌట్",accountHelp:"ఖాతా & సహాయం",
    appearance:"డిస్ప్లే",density:"డిస్ప్లే సాంద్రత",
    densityHint:"కాంపాక్ట్‌లో ఎక్కువ ఉత్పత్తులు కనిపిస్తాయి.",reduceMotion:"కదలిక తగ్గించండి",reduceMotionHint:"యానిమేషన్లు, స్మూత్ స్క్రోలింగ్ ఆపేస్తుంది.",
    language:"భాష",languageHint:"ప్రధాన లేబుళ్లు మారుతాయి; ఉత్పత్తి పేర్లు ఇంగ్లీష్‌లోనే ఉంటాయి.",account:"ఖాతా",yourName:"మీ పేరు",phone:"ఫోన్",
    saveProfile:"ప్రొఫైల్ సేవ్ చేయండి",deliveryAddress:"డెలివరీ చిరునామా",notifications:"నోటిఫికేషన్లు",
    notifHint:"ఈ డెమోలో స్థానిక ఎంపిక మాత్రమే — నిజమైన పుష్ నోటిఫికేషన్లు పంపబడవు.",orderUpdates:"ఆర్డర్ అప్‌డేట్లు",
    orderUpdatesHint:"డెమో ఆర్డర్ స్థితి మారినప్పుడు సందేశం చూపించు.",offers:"ఆఫర్లు & కూపన్లు",offersHint:"ఈ పరికరంలో ఆఫర్ గుర్తులు చూపించు.",
    deliveryPrefs:"డెలివరీ ఎంపికలు",preferredArea:"ఇష్టమైన డెలివరీ ప్రాంతం",preferredAreaHint:"హెడర్ ETA కూడా మారుతుంది.",
    deliveryInstructions:"డెలివరీ సూచనలు",vegDefault:"డిఫాల్ట్‌గా శాఖాహారం మాత్రమే",vegDefaultHint:"కేటలాగ్ శాఖాహార ఫిల్టర్‌తో తెరుచుకుంటుంది.",
    privacyData:"గోప్యత & డేటా",privacyHint:"కిందవన్నీ ఈ బ్రౌజర్‌లో మాత్రమే నిల్వ ఉంటాయి.",exportData:"నా డేటా ఎగుమతి (JSON)",
    clearCart:"కార్ట్ ఖాళీ చేయండి",clearWishlist:"విష్‌లిస్ట్ ఖాళీ చేయండి",clearOrders:"ఆర్డర్లు ఖాళీ చేయండి",resetSettings:"సెట్టింగ్‌లు రీసెట్",
    clearAll:"నా స్థానిక డేటా అంతా ఖాళీ చేయండి",about:"గురించి",help:"సహాయం" },
  hi: { wishlist:"विशलिस्ट",orders:"ऑर्डर",settings:"सेटिंग्स",home:"होम",categories:"श्रेणियाँ",search:"खोजें",shop:"दुकान",cart:"कार्ट",myCart:"मेरा कार्ट",login:"लॉगिन",
    searchPh:'"दूध", "केला", "चावल" खोजें…',deliveryIn:"{eta} मिनट में डिलीवरी",shopByCategory:"श्रेणी से खरीदें",
    bestsellers:"आपके पास बेस्टसेलर",bigDiscounts:"आज की बड़ी छूट",freshRail:"ताज़े फल, सब्ज़ी और डेयरी",snackRail:"स्नैक्स और कोल्ड ड्रिंक्स",
    howWorks:"DevapatlaOne कैसे काम करता है",yourWishlist:"आपकी विशलिस्ट",yourOrders:"आपके ऑर्डर",checkout:"चेकआउट",accountHelp:"खाता और मदद",
    appearance:"डिस्प्ले",density:"डिस्प्ले घनत्व",
    densityHint:"कॉम्पैक्ट में ज़्यादा उत्पाद दिखते हैं।",reduceMotion:"मोशन कम करें",reduceMotionHint:"एनिमेशन और स्मूथ स्क्रॉलिंग बंद करता है।",
    language:"भाषा",languageHint:"मुख्य लेबल बदलेंगे; उत्पादों के नाम अंग्रेज़ी में रहेंगे।",account:"खाता",yourName:"आपका नाम",phone:"फ़ोन",
    saveProfile:"प्रोफ़ाइल सहेजें",deliveryAddress:"डिलीवरी पता",notifications:"सूचनाएँ",
    notifHint:"इस डेमो में केवल स्थानीय पसंद — असली पुश सूचनाएँ नहीं भेजी जातीं।",orderUpdates:"ऑर्डर अपडेट",
    orderUpdatesHint:"डेमो ऑर्डर स्थिति बदलने पर संदेश दिखाएँ।",offers:"ऑफ़र और कूपन",offersHint:"इस डिवाइस पर ऑफ़र याद दिलाएँ।",
    deliveryPrefs:"डिलीवरी पसंद",preferredArea:"पसंदीदा डिलीवरी क्षेत्र",preferredAreaHint:"हेडर ETA भी बदलता है।",
    deliveryInstructions:"डिलीवरी निर्देश",vegDefault:"डिफ़ॉल्ट रूप से केवल शाकाहारी",vegDefaultHint:"कैटलॉग शाकाहारी फ़िल्टर के साथ खुलेगा।",
    privacyData:"गोपनीयता और डेटा",privacyHint:"नीचे सब कुछ केवल इस ब्राउज़र में रखा है।",exportData:"मेरा डेटा निर्यात करें (JSON)",
    clearCart:"कार्ट साफ़ करें",clearWishlist:"विशलिस्ट साफ़ करें",clearOrders:"ऑर्डर साफ़ करें",resetSettings:"सेटिंग्स रीसेट करें",
    clearAll:"मेरा सारा स्थानीय डेटा साफ़ करें",about:"बारे में",help:"मदद" },
};

/* v0.7.23 patterns (original): keyboard suggestion cursor + chart bars */
const nextSuggestIndex = (cur, dir, count) => count <= 0 ? -1
  : cur < 0 ? (dir > 0 ? 0 : count - 1) : (cur + dir + count) % count;
const barWidths = values => { const max = Math.max(0, ...values);
  return values.map(v => max > 0 ? Math.round((v / max) * 100) : 0); };

if (typeof module !== "undefined" && module.exports) {
  module.exports = { PRODUCTS, CATEGORIES, PRODUCT_IMG, COUPONS, AREAS, computeBill, clampQty, discountPct, validPhone, validPincode, money, THEMES, LANGUAGES, I18N, normalizeSettings, nextSuggestIndex, barWidths };
}

/* ---------------- Browser app ---------------- */
if (typeof document !== "undefined") {
const $ = s => document.querySelector(s);
/* Haptic feedback where supported (phones); silent no-op elsewhere.
   Only ever called from real user taps, never on page load. */
function haptic(pattern) {
  try { if (navigator.vibrate && !settings.reduceMotion) navigator.vibrate(pattern || 10); } catch (e) {}
}
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ico = (n, cls) => `<svg class="ico ${cls||""}" aria-hidden="true" focusable="false"><use href="#i-${n}"></use></svg>`;
const CAT_ICO = {}; CATEGORIES.forEach(c => CAT_ICO[c.id] = c.icon);
const imgTag = (p, cls, eager) => PRODUCT_IMG[p.id] ? `<img class="${cls}" src="${typeof photoSrc === "function" ? photoSrc(PRODUCT_IMG[p.id]) : PRODUCT_IMG[p.id]}" alt="${esc(p.name)} — sample photo" width="480" height="360" loading="${eager ? "eager" : "lazy"}" decoding="async" data-icon="${CAT_ICO[p.cat]||"basket"}" onerror="photoFallback(this)">` : `<span class="${cls} img-fallback" aria-hidden="true">${ico(CAT_ICO[p.cat]||"basket","ico-xl")}</span>`;
/* Per-user local data: guest keys are d1_<key> (legacy), logged-in keys are
   d1_u_<email>_<key> so orders/wishlist/cart stay tied to that email. */
const USER_KEYS = ["cart", "wishlist", "orders", "addresses", "recent", "coupon", "selAddr", "profile"];
let currentUserEmail = "";
try { currentUserEmail = JSON.parse(localStorage.getItem("d1_userEmail") || '""') || ""; } catch {}
let savedUserMeta = {};
try { savedUserMeta = JSON.parse(localStorage.getItem("d1_userMeta") || "{}") || {}; } catch {}
const store = {
  key(k) { return USER_KEYS.includes(k) && currentUserEmail
    ? "d1_u_" + encodeURIComponent(currentUserEmail) + "_" + k : "d1_" + k; },
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(store.key(k))); return v == null ? d : v; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(store.key(k), JSON.stringify(v)); return true; } catch { return false; } },
};
let savedSettings = {};
try { savedSettings = JSON.parse(localStorage.getItem("d1_settings") || "{}") || {}; } catch {}
const settings = normalizeSettings(savedSettings, {
  prefersDark: window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches,
  prefersReducedMotion: window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches,
});
const t = key => (I18N[settings.language] && I18N[settings.language][key]) || I18N.en[key] || key;
const state = {
  view: "home", cat: "all", query: "", sort: "pop", vegOnly: settings.vegOnlyDefault, stockOnly: false,
  cart: store.get("cart", {}), wishlist: store.get("wishlist", []), orders: store.get("orders", []),
  addresses: store.get("addresses", []), recent: store.get("recent", []),
  stockOverrides: store.get("stock", {}), coupon: store.get("coupon", ""),
  area: store.get("area", AREAS[0]), selectedAddress: store.get("selAddr", -1),
  profile: store.get("profile", {}), trackId: null, adminQuery: "",
  user: currentUserEmail ? { email: currentUserEmail, role: savedUserMeta.role || "customer",
    name: savedUserMeta.name || "", picture: savedUserMeta.picture || "",
    provider: savedUserMeta.provider || "otp", rider: savedUserMeta.rider || null } : null,
  authDemo: false, afterLogin: null,
  authConfig: null, riders: [], customers: [], adminTab: "overview", systemStatus: null,
};
const roleOf = () => (state.user && state.user.role) || "guest";
/* Shared demo order registry (device-level): customer, admin and rider
   sessions on this browser see the same demo orders, so admin assignment
   and rider delivery updates reflect in customer tracking. Real orders
   move to Postgres via /api/orders when DATABASE_URL is configured. */
const registry = {
  all() { try { return JSON.parse(localStorage.getItem("d1_allOrders") || "[]") || []; } catch { return []; } },
  save(list) { try { localStorage.setItem("d1_allOrders", JSON.stringify(list.slice(0, 100))); } catch {} },
  upsert(order) {
    const list = registry.all(); const i = list.findIndex(o => o.id === order.id);
    if (i >= 0) list[i] = { ...list[i], ...order }; else list.unshift(order);
    registry.save(list);
  },
  patch(id, fields) {
    const list = registry.all(); const o = list.find(x => x.id === id);
    if (!o) return null;
    Object.assign(o, fields); registry.save(list);
    const mine = state.orders.find(x => x.id === id);
    if (mine) { Object.assign(mine, fields); save(); }
    return o;
  },
};
function syncOrdersFromRegistry() {
  const reg = registry.all();
  let changed = false;
  for (const o of state.orders) {
    const r = reg.find(x => x.id === o.id);
    if (r && (r.riderEmail !== o.riderEmail || r.deliveryStatus !== o.deliveryStatus ||
        r.forceStage !== o.forceStage)) {
      o.riderEmail = r.riderEmail; o.riderName = r.riderName;
      o.deliveryStatus = r.deliveryStatus; o.forceStage = r.forceStage; changed = true;
    }
  }
  if (changed) save();
}
function loadUserData() {
  state.cart = store.get("cart", {}); state.wishlist = store.get("wishlist", []);
  state.orders = store.get("orders", []); state.addresses = store.get("addresses", []);
  state.recent = store.get("recent", []); state.coupon = store.get("coupon", "");
  state.selectedAddress = store.get("selAddr", -1); state.profile = store.get("profile", {});
}
const stockOf = p => (p.id in state.stockOverrides ? state.stockOverrides[p.id] : p.stock);
const cartItems = () => Object.entries(state.cart)
  .filter(([id, q]) => BY_ID[id] && q > 0)
  .map(([id, q]) => ({ product: BY_ID[id], qty: clampQty(q, stockOf(BY_ID[id])) }))
  .filter(i => i.qty > 0);
const bill = () => computeBill(cartItems().map(i => ({ price: i.product.price, mrp: i.product.mrp, qty: i.qty })), state.coupon);
let toastTimer;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, 2600); }
function save() {
  return [store.set("cart", state.cart), store.set("wishlist", state.wishlist), store.set("orders", state.orders),
    store.set("addresses", state.addresses), store.set("recent", state.recent), store.set("stock", state.stockOverrides),
    store.set("coupon", state.coupon), store.set("area", state.area), store.set("selAddr", state.selectedAddress),
    store.set("profile", state.profile)].every(Boolean);
}
function pushRecent(id) { state.recent = [id, ...state.recent.filter(x => x !== id)].slice(0, 10); }

/* ----- product card ----- */
function addControl(p) {
  const stock = stockOf(p), q = state.cart[p.id] || 0;
  if (stock <= 0) return `<span class="oos">Out of stock</span>`;
  if (!q) return `<button class="add-btn" data-add="${p.id}" aria-label="Add ${esc(p.name)} to cart">ADD</button>`;
  return `<span class="stepper" role="group" aria-label="Quantity of ${esc(p.name)}">
    <button data-dec="${p.id}" aria-label="Decrease quantity">−</button><span class="qty-num">${q}</span>
    <button data-inc="${p.id}" aria-label="Increase quantity" ${q >= Math.min(MAX_QTY, stock) ? "disabled" : ""}>+</button></span>`;
}
function productCard(p) {
  const stock = stockOf(p), off = discountPct(p), wished = state.wishlist.includes(p.id);
  return `<article class="p-card">
    <button class="wish-heart ${wished ? "on" : ""}" data-wish="${p.id}" aria-label="${wished ? "Remove" : "Add"} ${esc(p.name)} ${wished ? "from" : "to"} wishlist" aria-pressed="${wished}">${ico("heart", wished ? "ico-fill" : "")}</button>
    <button class="p-tile" data-open="${p.id}" aria-label="View ${esc(p.name)}" style="background:${CAT_BG[p.cat]}">${off ? `<span class="off-badge">${off}% OFF</span>` : ""}${imgTag(p,"p-img")}</button>
    <span class="p-time">${ico("clock","ico-sm")} ${state.area.eta} mins</span>
    <button class="p-name" data-open="${p.id}"><span class="veg-dot ${p.veg ? "" : "nonveg"}" aria-hidden="true"></span>${esc(p.name)}</button>
    <span class="p-unit">${esc(p.unit)} · ${esc(CAT_NAME[p.cat])}</span>
    <span class="p-rating">${ico("star","ico-sm ico-fill")} ${p.rating.toFixed(1)}</span>
    ${stock > 0 && stock <= 5 ? `<span class="low-stock">Only ${stock} left</span>` : ""}
    <div class="p-foot"><span><span class="p-price">${money(p.price)}</span><span class="p-mrp">${money(p.mrp)}</span></span>${addControl(p)}</div>
  </article>`;
}
const railInto = (sel, list) => { const el = $(sel); const x = el.scrollLeft; el.innerHTML = list.map(productCard).join(""); el.scrollLeft = x; };

/* ----- render: chrome ----- */
let prevCartCount = null, prevCartTotal = null, prevDockActive = null;
const motionOff = () => settings.reduceMotion ||
  (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
function popEl(el) { if (!el || motionOff()) return;
  el.classList.remove("pop-anim"); void el.offsetWidth; el.classList.add("pop-anim"); }
/* phone bottom dock: sliding active indicator (measured, resize-safe) */
function moveDockIndicator() {
  const nav = document.querySelector(".bottom-nav.dock"); if (!nav) return;
  const btn = nav.querySelector("button.active");
  nav.classList.toggle("no-active", !btn);
  if (!btn) return;
  nav.style.setProperty("--dock-ind-x", btn.offsetLeft + "px");
  nav.style.setProperty("--dock-ind-w", btn.offsetWidth + "px");
}
function countUp(el, from, to, fmt) {
  if (!el) return;
  if (motionOff() || from === null || from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now(), dur = 450;
  const tick = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(Math.round(from + (to - from) * e));
    if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
function flyToCart(sourceEl) {
  if (!sourceEl || motionOff() || !document.body.animate) return;
  const card = sourceEl.closest(".p-card, .cart-line, .modal-card");
  const img = card && card.querySelector("img");
  const dockCart = document.querySelector('.dock [data-nav="cart"]');
  const target = (dockCart && getComputedStyle(dockCart).display !== "none" &&
    dockCart.getBoundingClientRect().width > 0 && innerWidth <= 768) ? dockCart : $("#cartBtn");
  if (!target) return;
  const from = (img || sourceEl).getBoundingClientRect(), to = target.getBoundingClientRect();
  const ghost = document.createElement(img ? "img" : "div");
  if (img) ghost.src = img.currentSrc || img.src; else ghost.innerHTML = ico("cart","ico-lg");
  ghost.className = "fly-ghost"; ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, { left: from.left + "px", top: from.top + "px",
    width: Math.min(from.width, 110) + "px", height: Math.min(from.height, 84) + "px" });
  document.body.appendChild(ghost);
  const dx = to.left + to.width / 2 - (from.left + Math.min(from.width, 110) / 2);
  const dy = to.top + to.height / 2 - (from.top + Math.min(from.height, 84) / 2);
  ghost.animate([
    { transform: "translate(0,0) scale(1)", opacity: 1, borderRadius: "14px" },
    { transform: `translate(${dx * .55}px,${dy - 90}px) scale(.55)`, opacity: .95, offset: .55 },
    { transform: `translate(${dx}px,${dy}px) scale(.12)`, opacity: .35, borderRadius: "50%" },
  ], { duration: 680, easing: "cubic-bezier(.25,.7,.3,1)" })
  .onfinish = () => { ghost.remove(); popEl(target); popEl($("#bottomCartCount")); };
  setTimeout(() => ghost.remove(), 900);
}
function renderChrome() {
  const b = bill();
  $("#cartBtnText").textContent = b.itemCount ? `${b.itemCount} item${b.itemCount > 1 ? "s" : ""} · ${money(b.grandTotal)}` : t("myCart");
  const bc = $("#bottomCartCount"); bc.hidden = !b.itemCount; bc.textContent = b.itemCount;
  if (prevCartCount !== null && b.itemCount > prevCartCount) { popEl(bc); popEl($("#cartBtn")); }
  prevCartCount = b.itemCount;
  const bar = $("#cartBar");
  if (bar) { bar.hidden = !b.itemCount;
    countUp($("#cartBarText"), prevCartTotal, b.grandTotal,
      v => `${b.itemCount} item${b.itemCount > 1 ? "s" : ""} · ${money(v)} — View cart`); }
  prevCartTotal = b.grandTotal;
  const ab = $("#accountBtnText");
  if (ab) ab.textContent = state.user ? (state.profile.name || state.user.name || state.user.email).split(/[\s@]/)[0] : t("login");
  const adminBtn = $("#adminBtn"), riderBtn = $("#riderBtn");
  if (adminBtn) adminBtn.hidden = roleOf() !== "admin";
  if (riderBtn) riderBtn.hidden = !(roleOf() === "rider" || roleOf() === "admin");
  const clb = $("#checkoutLoginBox"); if (clb) clb.hidden = Boolean(state.user);
  $("#etaText").textContent = t("deliveryIn").replace("{eta}", state.area.eta);
  $("#locText").textContent = "HOME - " + state.area.name + " ▾";
  document.body.classList.toggle("has-cart", Boolean(b.itemCount));
  const dockActive = { home:"home", catalog:"catalog", account:"account", orders:"orders", tracking:"orders",
    wishlist:"", settings:"" }[state.view] || "";
  document.querySelectorAll(".bottom-nav button").forEach(btn => {
    const on = btn.dataset.nav === dockActive;
    btn.classList.toggle("active", on);
    if (on) btn.setAttribute("aria-current", "page"); else btn.removeAttribute("aria-current");
    if (on && prevDockActive !== null && prevDockActive !== dockActive && !motionOff()) {
      btn.classList.remove("dock-bounce"); void btn.offsetWidth; btn.classList.add("dock-bounce");
      setTimeout(() => btn.classList.remove("dock-bounce"), 600);
    }
  });
  prevDockActive = dockActive;
  moveDockIndicator();
}
function renderCats() {
  const all = [{ id: "all", name: "All", icon: "grid" }, ...CATEGORIES];
  $("#catStrip").innerHTML = all.map(c => {
    const short = { all:"All", "fruits-veg":"Fresh", "dairy-bakery":"Dairy", staples:"Staples", snacks:"Snacks", drinks:"Drinks", household:"Home", "personal-care":"Beauty", breakfast:"Breakfast" }[c.id] || c.name;
    const tabIco = c.icon;
    return `<button data-goto-cat="${c.id}" class="${state.cat === c.id && state.view === "catalog" ? "active" : ""}" aria-label="${esc(c.name)}"><span class="tab-ico" aria-hidden="true">${ico(tabIco,"ico-tab")}</span><span class="tab-name">${short}</span></button>`;
  }).join("");
  $("#catGrid").innerHTML = CATEGORIES.map(c => {
    const n = PRODUCTS.filter(p => p.cat === c.id).length;
    return `<button class="cat-card" data-goto-cat="${c.id}" style="background:${c.bg}"><img class="cat-img" src="${typeof photoSrc === "function" ? photoSrc(c.img) : c.img}" alt="${esc(c.name)} — sample photo" width="400" height="300" loading="lazy" decoding="async" data-icon="${c.icon}" onerror="photoFallback(this)"><span class="cat-name">${esc(c.name)}</span><small>${n} items</small></button>`;
  }).join("");
  $("#sideCats").innerHTML = all.map(c =>
    `<button data-goto-cat="${c.id}" class="${state.cat === c.id ? "active" : ""}"><span>${c.img ? `<img class="side-thumb" src="${typeof photoSrc === "function" ? photoSrc(c.img) : c.img}" alt="" width="64" height="48" loading="lazy" data-icon="${c.icon}" onerror="photoFallback(this)">` : ico(c.icon)} ${esc(c.name)}</span></button>`).join("");
  $("#footCats").innerHTML = CATEGORIES.map(c => `<button data-goto-cat="${c.id}">${esc(c.name)}</button>`).join("");
}
function renderFest() {
  const el = $("#festGrid"); if (!el) return;
  const img = p => typeof photoSrc === "function" ? photoSrc(p) : p;
  const top = [...PRODUCTS].filter(p => stockOf(p) > 0).sort((a, b) => discountPct(b) - discountPct(a))[0];
  const cards = [["snacks","Snacks Corner"],["drinks","Drinks & Juices"],["personal-care","Get Ready"],["household","Home Party"]]
    .map(([id, label]) => { const c = CATEGORIES.find(x => x.id === id);
      const off = Math.max(...PRODUCTS.filter(p => p.cat === id).map(discountPct));
      return `<button class="fest-card" data-goto-cat="${id}"><span class="fest-off">Up to <b>${off}% OFF</b></span><span class="fest-label">${label}</span><img src="${img(c.img)}" alt="${esc(c.name)} — sample photo" width="400" height="300" loading="lazy" decoding="async" data-icon="${c.icon}" onerror="photoFallback(this)"></button>`; }).join("");
  el.innerHTML = `<button class="fest-card fest-top" data-open="${top.id}"><span class="fest-label">TOP DEALS</span><span class="fest-mrp">${money(top.mrp)}</span><span class="fest-price">${money(top.price)}</span><span class="fest-name">${esc(top.name)}</span><img src="${img(PRODUCT_IMG[top.id] || "assets/categories/hero-veg.jpg")}" alt="${esc(top.name)} — sample photo" width="400" height="300" loading="lazy" decoding="async" data-icon="${CAT_ICO[top.cat]||"basket"}" onerror="photoFallback(this)"></button>` + cards;
}
function renderHome() { renderFest();
  const byRating = [...PRODUCTS].sort((x, y) => y.rating - x.rating);
  const byDeal = [...PRODUCTS].filter(p => stockOf(p) > 0).sort((x, y) => discountPct(y) - discountPct(x));
  const inCats = cats => PRODUCTS.filter(p => cats.includes(p.cat));
  railInto("#bestRail", byRating.slice(0, 12));
  railInto("#dealRail", byDeal.slice(0, 12));
  railInto("#newRail", [...inCats(["drinks","snacks","breakfast"])].sort((x, y) => y.rating - x.rating).slice(0, 12));
  railInto("#freshRail", inCats(["fruits-veg"]));
  railInto("#snackRail", inCats(["snacks"]));
  railInto("#drinkRail", inCats(["drinks"]));
  railInto("#dairyRail", inCats(["dairy-bakery","breakfast"]));
  railInto("#stapleRail", inCats(["staples"]));
  railInto("#homeBeautyRail", inCats(["household","personal-care"]));
  railInto("#partyRail", [...inCats(["snacks","drinks"])].sort((x, y) => discountPct(y) - discountPct(x)).slice(0, 12));
  const recent = state.recent.map(id => BY_ID[id]).filter(Boolean);
  const clearBtn = $("#clearRecentBtn"); if (clearBtn) clearBtn.hidden = !recent.length;
  railInto("#recentRail", recent.length ? recent : byRating.slice(0, 8));
}
function filteredProducts() {
  let list = PRODUCTS.filter(p =>
    (state.cat === "all" || p.cat === state.cat) &&
    (!state.query || (p.name + " " + CAT_NAME[p.cat] + " " + p.unit).toLowerCase().includes(state.query.toLowerCase())) &&
    (!state.vegOnly || p.veg) && (!state.stockOnly || stockOf(p) > 0));
  const by = { "price-asc": (a, b) => a.price - b.price, "price-desc": (a, b) => b.price - a.price,
    discount: (a, b) => discountPct(b) - discountPct(a), rating: (a, b) => b.rating - a.rating,
    pop: (a, b) => b.rating * Math.min(stockOf(b), 30) - a.rating * Math.min(stockOf(a), 30) };
  return list.sort(by[state.sort] || by.pop);
}
function renderCatalog() {
  const list = filteredProducts();
  $("#catalogTitle").textContent = state.query ? `Results for "${state.query}"` : (state.cat === "all" ? "All products" : CAT_NAME[state.cat]);
  $("#catalogCount").textContent = list.length + " product" + (list.length === 1 ? "" : "s") + " · prices include discounts";
  $("#productGrid").innerHTML = list.map(productCard).join("");
  $("#catalogEmpty").hidden = list.length > 0;
}
function renderWishlist() {
  const list = state.wishlist.map(id => BY_ID[id]).filter(Boolean);
  $("#wishGrid").innerHTML = list.map(productCard).join("");
  $("#wishEmpty").hidden = list.length > 0;
}
/* ----- cart ----- */
function billHtml(b) {
  if (!b.subtotal) return `<p class="muted">Your cart is empty.</p>`;
  return `
    <div class="bill-row"><span>Subtotal</span><span>${money(b.subtotal)}</span></div>
    <div class="bill-row"><span>MRP total</span><span>${money(b.mrpTotal)}</span></div>
    ${b.couponDiscount ? `<div class="bill-row"><span>Coupon discount</span><span class="save">− ${money(b.couponDiscount)}</span></div>` : ""}
    <div class="bill-row"><span>Delivery fee</span><span>${b.deliveryFee ? money(b.deliveryFee) : '<span class="save">FREE</span>'}</span></div>
    <div class="bill-row"><span>Handling fee</span><span>${b.handlingFee ? money(b.handlingFee) : '<span class="save">FREE</span>'}</span></div>
    <div class="bill-row"><span>You save</span><span class="save">${money(b.savings)}</span></div>
    <div class="bill-row total"><span>To pay on delivery (COD)</span><span class="bill-total" data-total="${b.grandTotal}">${money(b.grandTotal)}</span></div>`;
}
let prevBillTotal = null;
function renderCart() {
  const items = cartItems(), b = bill();
  $("#cartItems").innerHTML = items.length ? items.map(({ product: p, qty }) => `
    <div class="cart-line">
      <span class="thumb" style="background:${CAT_BG[p.cat]}">${imgTag(p,"thumb-img")}</span>
      <span class="grow"><strong>${esc(p.name)}</strong><br><span class="muted small">${esc(p.unit)} · ${money(p.price)} each</span><br>
      <button class="remove-btn" data-remove="${p.id}">Remove</button></span>
      ${addControl(p)}
      <strong>${money(p.price * qty)}</strong>
    </div>`).join("")
    : `<div class="empty empty-cart"><svg class="empty-cart-art" viewBox="0 0 120 96" aria-hidden="true"><path d="M18 22h10l8 44a8 8 0 0 0 8 6h44a8 8 0 0 0 8-6l6-30H34" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="48" cy="86" r="6" fill="currentColor"/><circle cx="86" cy="86" r="6" fill="currentColor"/><path d="M52 40c4-8 12-12 20-10-2 8-8 13-16 14" fill="currentColor" opacity=".55"/></svg><h3>Your cart is empty</h3><p>Add fresh groceries and they will show up here.</p></div>`;
  const left = FREE_DELIVERY_ABOVE - b.subtotal;
  $("#freeProgress").innerHTML = b.subtotal >= FREE_DELIVERY_ABOVE
    ? `${ico("check")} You unlocked <strong>FREE delivery</strong>.`
    : `Add <strong>${money(Math.max(left, 0))}</strong> more for FREE delivery (above ${money(FREE_DELIVERY_ABOVE)}).
       <span class="bar"><i style="width:${Math.min(100, b.subtotal / FREE_DELIVERY_ABOVE * 100)}%"></i></span>`;
  $("#cartBill").innerHTML = billHtml(b);
  $("#couponInput").value = state.coupon;
  $("#couponMsg").textContent = state.coupon ? b.couponMsg : "Try FIRST50, FREEDEL or FRESH20.";
  $("#checkoutBtn").disabled = !items.length;
  document.querySelectorAll(".bill-total").forEach(el =>
    countUp(el, prevBillTotal, Number(el.dataset.total), v => money(v)));
  prevBillTotal = b.grandTotal;
  $("#checkoutBill").innerHTML = billHtml(b) +
    (items.length ? `<p class="muted small">${items.map(i => esc(i.product.name) + " × " + i.qty).join("<br>")}</p>` : "");
  const ci = $("#checkoutInstructions");
  if (ci) { ci.hidden = !settings.deliveryInstructions;
    ci.textContent = settings.deliveryInstructions ? "Delivery instructions: " + settings.deliveryInstructions : ""; }
}
function openCart() { renderCart(); $("#overlay").hidden = false; $("#cartDrawer").hidden = false; $("#closeCartBtn").focus(); }
function closeCart() { $("#overlay").hidden = true; $("#cartDrawer").hidden = true; }
/* ----- orders / tracking ----- */
const STAGES = [
  { key: "confirmed", label: "Order confirmed", note: "We received your order.", icon: "check" },
  { key: "packing", label: "Packing at the store", note: "Fresh items are being checked and packed.", icon: "basket" },
  { key: "rider", label: "Out for delivery soon", note: "Your order is being prepared for delivery.", icon: "truck" },
  { key: "out", label: "Out for delivery", note: "Your order is on the way to your door.", icon: "pin" },
  { key: "delivered", label: "Delivered", note: "Enjoy your groceries!", icon: "home" },
];
function stageOf(order) {
  if (order.forceStage != null) return Math.min(order.forceStage, STAGES.length - 1);
  const secs = (Date.now() - order.createdAt) / 1000;
  return secs < 20 ? 0 : secs < 45 ? 1 : secs < 75 ? 2 : secs < 120 ? 3 : 4;
}
function renderOrders() {
  syncOrdersFromRegistry();
  $("#ordersEmpty").hidden = state.orders.length > 0;
  $("#ordersList").innerHTML = state.orders.map(o => {
    const st = STAGES[stageOf(o)];
    return `<article class="order-card"><div class="top">
      <div><strong>Order ${esc(o.id)}</strong><br><span class="muted small">${new Date(o.createdAt).toLocaleString("en-IN")} · ${esc(o.area)} · ${esc(o.payment)}</span></div>
      <span class="status-pill">${ico(st.icon,"ico-sm")} ${st.label}</span></div>
      <p>${o.items.map(i => esc(i.name) + " × " + i.qty).join(", ")}</p>
      <p><strong>${money(o.total)}</strong> <span class="muted">· saved ${money(o.savings)}</span></p>
      <button class="btn outline" data-track="${esc(o.id)}">Track order</button>
      <button class="btn green" data-reorder="${esc(o.id)}">Reorder</button></article>`;
  }).join("");
}
function renderTracking() {
  syncOrdersFromRegistry();
  const o = state.orders.find(x => x.id === state.trackId) || state.orders[0];
  if (!o) { $("#trackBody").innerHTML = `<div class="empty"><h3>No order to track</h3><p>Place an order first.</p></div>`; return; }
  const stage = stageOf(o);
  $("#trackTitle").textContent = "Tracking " + o.id;
  $("#trackBody").innerHTML = `<article class="order-card">
    <div class="top"><div><strong>${stage >= 4 ? "Delivered" : "Arriving in about " + Math.max(1, o.eta - stage * 3) + " mins"}</strong>
    <br><span class="muted small">To: ${esc(o.address.name)}, ${esc(o.address.address)} · ${esc(o.area)} · ${esc(o.payment)}</span></div>
    <span class="status-pill">${ico(STAGES[stage].icon,"ico-sm")} ${STAGES[stage].label}</span></div>
    <ol class="timeline">${STAGES.map((s, i) => `
      <li class="${i < stage || stage === 4 ? "done" : i === stage ? "now" : ""}">
        <span class="dot" aria-hidden="true">${ico(i < stage || stage === 4 ? "check" : s.icon,"ico-sm")}</span>
        <span><strong>${s.label}</strong><small>${s.note}</small></span></li>`).join("")}</ol>
    ${o.riderEmail ? `<p>${ico("truck")} Delivery by <strong>${esc(o.riderName || "DevapatlaOne")}</strong> · ${esc(o.deliveryStatus || "assigned")}</p>` : ""}
    <p>${o.items.map(i => esc(i.name) + " × " + i.qty + " — " + money(i.price * i.qty)).join("<br>")}</p>
    <p><strong>Total to pay on delivery: ${money(o.total)}</strong></p>
    ${stage < 4 ? `<button class="btn outline" data-advance="${esc(o.id)}">Refresh status</button>` : ""}
    <button class="btn green" data-reorder="${esc(o.id)}">Reorder these items</button>
  </article>`;
}
/* ----- checkout addresses ----- */
function renderAddresses() {
  $("#savedAddresses").innerHTML = state.addresses.map((a, i) => `
    <label class="saved-addr"><input type="radio" name="savedAddr" value="${i}" ${state.selectedAddress === i ? "checked" : ""}>
    <span><strong>${esc(a.name)}</strong> · ${esc(a.phone)}<br>${esc(a.address)}${a.landmark ? ", " + esc(a.landmark) : ""} — ${esc(a.pincode)}</span></label>`).join("");
}
function readAddressForm() {
  const f = new FormData($("#addressForm"));
  return { name: String(f.get("name") || "").trim(), email: String(f.get("email") || "").trim().toLowerCase(),
    phone: String(f.get("phone") || "").trim(),
    address: String(f.get("address") || "").trim(), landmark: String(f.get("landmark") || "").trim(),
    pincode: String(f.get("pincode") || "").trim() };
}
function addressError(a) {
  if (a.name.length < 2) return "Please enter your full name.";
  if (!validPhone(a.phone)) return "Enter a valid 10-digit Indian mobile number.";
  if (a.address.length < 8) return "Please enter your house / street address.";
  if (!validPincode(a.pincode)) return "Enter a valid 6-digit PIN code.";
  return "";
}
/* ----- admin (Google, one admin email) + rider ----- */
const DELIVERY_LABEL = { unassigned: "Unassigned", assigned: "Assigned to rider",
  accepted: "Rider accepted", picked: "Picked up — out for delivery",
  delivered: "Delivered", declined: "Rider declined" };
function demoOrdersAll() {
  const reg = registry.all();
  const seen = new Set(reg.map(o => o.id));
  return [...reg, ...state.orders.filter(o => !seen.has(o.id))];
}
function renderAdmin() {
  const isAdmin = roleOf() === "admin";
  $("#adminGate").hidden = isAdmin;
  $("#adminPanel").hidden = !isAdmin;
  const pill = $("#adminModePill");
  if (pill) pill.textContent = state.authConfig && state.authConfig.demoGoogle
    ? "Demo Google sign-in (local preview) · one admin email only"
    : "Google sign-in · one admin email only";
  if (!isAdmin) {
    $("#adminGateWho").textContent = state.user
      ? `You are signed in as ${state.user.email} (${roleOf()}). That account does not have admin access.`
      : "You are not signed in.";
    renderGoogleAreas();
    return;
  }
  document.querySelectorAll("[data-admin-tab]").forEach(b =>
    b.setAttribute("aria-selected", String(b.dataset.adminTab === state.adminTab)));
  document.querySelectorAll("[data-admin-pane]").forEach(p =>
    p.hidden = p.dataset.adminPane !== state.adminTab);
  const orders = demoOrdersAll();
  const revenue = orders.reduce((sum, o) => sum + o.total, 0);
  const low = PRODUCTS.filter(p => stockOf(p) <= 5).length;
  const activeRiders = state.riders.filter(r => r.active).length;
  $("#adminStats").innerHTML = [
    [PRODUCTS.length, "Products in catalogue"], [orders.length, "Orders"],
    [money(revenue), "Order value"], [activeRiders, "Active riders"],
    [low, "Low / out-of-stock items"],
  ].map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join("");
  renderAdminCharts(orders);
  const riderOptions = sel => `<option value="">— no rider —</option>` +
    state.riders.filter(r => r.active).map(r =>
      `<option value="${esc(r.email)}" ${sel === r.email ? "selected" : ""}>${esc(r.name || r.email)}</option>`).join("");
  $("#adminOrders").innerHTML = orders.length ? `<table><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th>Assign rider</th></tr></thead>
    <tbody>${orders.map(o => `<tr><td>${esc(o.id)}<br><span class="muted small">${new Date(o.createdAt).toLocaleString("en-IN")}</span></td>
      <td>${esc(o.email || (o.address && o.address.name) || "")}<br><span class="muted small">${esc(o.area || "")}</span></td>
      <td>${o.items.reduce((sum, i) => sum + i.qty, 0)}</td><td>${money(o.total)}</td>
      <td>${STAGES[stageOf(o)].label}<br><span class="muted small">${esc(DELIVERY_LABEL[o.deliveryStatus || "unassigned"] || o.deliveryStatus || "")}</span></td>
      <td><span class="assign-ctl"><select data-assign-sel="${esc(o.id)}" aria-label="Rider for order ${esc(o.id)}">${riderOptions(o.riderEmail)}</select>
      <button class="btn outline" data-assign="${esc(o.id)}">Assign</button></span></td></tr>`).join("")}</tbody></table>`
    : `<p style="padding:16px" class="muted">No orders yet. When a customer places an order, assign a rider here.</p>`;
  renderRiderAccessList(); renderCustomerAccessList();
  if (state.adminTab === "system") renderSystemStatus();
  const q = state.adminQuery.toLowerCase();
  const rows = PRODUCTS.filter(p => !q || p.name.toLowerCase().includes(q) || CAT_NAME[p.cat].toLowerCase().includes(q));
  $("#adminInventory").innerHTML = `<table><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Available</th></tr></thead>
    <tbody>${rows.map(p => { const s = stockOf(p); return `<tr><td>${imgTag(p,"admin-img")} ${esc(p.name)} <span class="muted">(${esc(p.unit)})</span></td>
      <td>${esc(CAT_NAME[p.cat])}</td><td>${money(p.price)}</td>
      <td><span class="stock-ctl"><button data-stock-dec="${p.id}" aria-label="Reduce stock of ${esc(p.name)}">−</button><strong>${s}</strong>
      <button data-stock-inc="${p.id}" aria-label="Increase stock of ${esc(p.name)}">+</button></span></td>
      <td><button class="btn outline" data-stock-toggle="${p.id}">${s > 0 ? "Mark out of stock" : "Restock to 20"}</button></td></tr>`; }).join("")}</tbody></table>`;
}
/* Admin charts (original SVG/CSS bars) from data actually stored here:
   demo orders on this device + catalogue stock. No invented revenue —
   order value is the sum of the stored demo orders, labelled as such. */
function renderAdminCharts(orders) {
  const box = $("#adminCharts"); if (!box) return;
  const byCat = CATEGORIES.map(c => ({ label: c.name,
    value: PRODUCTS.filter(p => p.cat === c.id).reduce((n, p) => n + stockOf(p), 0) }));
  const byStage = STAGES.map((st, i) => ({ label: st.label,
    value: orders.filter(o => stageOf(o) === i).length }));
  const chart = (title, rows, unit) => {
    const widths = barWidths(rows.map(r => r.value));
    return `<div class="chart-card"><h4>${title}</h4>` + rows.map((r, i) =>
      `<div class="chart-row"><span class="chart-label">${esc(r.label)}</span>
       <span class="chart-track"><span class="chart-bar" style="width:${widths[i]}%"></span></span>
       <span class="chart-value">${r.value}${unit}</span></div>`).join("") + `</div>`;
  };
  box.innerHTML =
    chart("Stock by category (units in catalogue)", byCat, "") +
    chart("Demo orders by stage (this device)", byStage, "") +
    `<p class="muted small chart-note">Charts use only data stored on this device (demo orders + catalogue stock). Order value above is the sum of those stored demo orders — not live revenue.</p>`;
}
function renderRiderAccessList() {
  const box = $("#riderAccessList"); if (!box) return;
  box.innerHTML = state.riders.length ? `<table><thead><tr><th>Rider (Google email)</th><th>Phone</th><th>Vehicle</th><th>Access</th><th>Granted by</th><th>Actions</th></tr></thead>
    <tbody>${state.riders.map(r => `<tr><td><strong>${esc(r.name || "—")}</strong><br><span class="muted small">${esc(r.email)}</span></td>
      <td>${esc(r.phone || "—")}</td><td>${esc(r.vehicle || "—")}</td>
      <td><span class="status-pill ${r.active ? "st-active" : "st-deactivated"}">${r.active ? "Active" : "Deactivated"}</span></td>
      <td>${esc(r.grantedBy || "")}<br><span class="muted small">${r.grantedAt ? new Date(r.grantedAt).toLocaleDateString("en-IN") : ""}</span></td>
      <td><span class="assign-ctl"><button class="btn outline" data-rider-toggle="${esc(r.email)}">${r.active ? "Deactivate" : "Activate"}</button>
      <button class="btn outline danger" data-rider-remove="${esc(r.email)}">Remove</button></span></td></tr>`).join("")}</tbody></table>`
    : `<p style="padding:16px" class="muted">No rider accounts yet. Add a rider above using their Google email.</p>`;
}
async function loadRiders() {
  if (roleOf() !== "admin") return;
  try {
    const { status, data } = await authFetch("/api/admin/riders");
    if (status === 200 && data.ok) { state.riders = data.riders || []; if (state.view === "admin") renderAdmin(); }
  } catch { /* API unavailable in static preview */ }
}
function renderCustomerAccessList() {
  const box = $("#customerAccessList"); if (!box) return;
  box.innerHTML = state.customers.length ? `<table><thead><tr><th>Customer email</th><th>Status</th><th>Added by</th><th>Invite mail</th><th>Actions</th></tr></thead>
    <tbody>${state.customers.map(c => `<tr><td><strong>${esc(c.name || "—")}</strong><br><span class="muted small">${esc(c.email)}</span></td>
      <td><span class="status-pill st-${esc(c.status)}">${esc(c.status)}</span></td>
      <td>${esc(c.invitedBy || "")}<br><span class="muted small">${c.invitedAt ? new Date(c.invitedAt).toLocaleDateString("en-IN") : ""}</span></td>
      <td>${c.lastInviteSentAt ? "Sent " + new Date(c.lastInviteSentAt).toLocaleDateString("en-IN") : "Not sent"}</td>
      <td><span class="assign-ctl"><button class="btn outline" data-customer-resend="${esc(c.email)}">Resend invite</button>
      <button class="btn outline" data-customer-toggle="${esc(c.email)}">${c.status === "deactivated" ? "Reactivate" : "Deactivate"}</button>
      <button class="btn outline danger" data-customer-remove="${esc(c.email)}">Remove</button></span></td></tr>`).join("")}</tbody></table>`
    : `<p style="padding:16px" class="muted">No customer accounts yet. Add a customer above — only added emails can log in.</p>`;
}
async function loadCustomers() {
  if (roleOf() !== "admin") return;
  try {
    const { status, data } = await authFetch("/api/admin/customers");
    if (status === 200 && data.ok) { state.customers = data.customers || []; if (state.view === "admin") renderAdmin(); }
  } catch { /* API unavailable in static preview */ }
}
async function renderSystemStatus() {
  const box = $("#systemStatus"); if (!box) return;
  try {
    const { status, data } = await authFetch("/api/system/status");
    if (status !== 200 || !data.ok) throw new Error("status unavailable");
    state.systemStatus = data;
    box.innerHTML = `<table><thead><tr><th>Component</th><th>Mode</th><th>Detail</th></tr></thead><tbody>${
      data.components.map(c => `<tr><td><strong>${esc(c.name)}</strong></td>
        <td><span class="status-pill">${esc(c.mode)}</span></td><td>${esc(c.detail)}</td></tr>`).join("")
      }</tbody></table><p class="muted small" style="padding:0 16px 14px">Checked ${esc(data.checkedAt)} · version ${esc(data.version)}</p>`;
  } catch {
    box.innerHTML = `<p style="padding:16px" class="muted">System status API unavailable here (static preview without the server). Run <code>npm start</code> locally or open the hosted site.</p>`;
  }
}
function renderRider() {
  const role = roleOf();
  const allowed = role === "rider" || role === "admin";
  $("#riderGate").hidden = allowed;
  $("#riderPanel").hidden = !allowed;
  if (!allowed) {
    $("#riderGateText").innerHTML = state.user
      ? `No rider access for <strong>${esc(state.user.email)}</strong> yet. Ask the admin to grant access to this Google email (Admin → Riders &amp; access), then sign in again.`
      : "Sign in with Google. You get the rider dashboard only if the admin has granted access to your Google email.";
    $("#riderGateWho").textContent = state.user ? `Signed in as ${state.user.email} (${role}).` : "";
    renderGoogleAreas();
    return;
  }
  const r = (state.user && state.user.rider) || {};
  $("#riderProfile").innerHTML = `<div class="who" style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
    ${state.user.picture ? `<img class="avatar-img" src="${esc(state.user.picture)}" alt="" width="52" height="52">`
      : `<span class="avatar" aria-hidden="true">${ico("truck","ico-lg")}</span>`}
    <div><strong>${esc(state.user.name || r.name || "Rider")}</strong> <span class="status-pill">${role === "admin" ? "Admin preview" : "Rider · access active"}</span><br>
    <span class="muted">${esc(state.user.email)}</span>
    ${r.phone || r.vehicle ? `<br><span class="muted small">${esc(r.phone || "")}${r.vehicle ? " · " + esc(r.vehicle) : ""}</span>` : ""}
    </div>
    <button class="btn outline danger" id="riderLogoutBtn" type="button" style="margin-left:auto">Logout</button></div>`;
  $("#riderLogoutBtn").addEventListener("click", logout);
  const mine = demoOrdersAll().filter(o => role === "admin" ? o.riderEmail : o.riderEmail === state.user.email);
  $("#riderOrdersEmpty").hidden = mine.length > 0;
  const actions = o => {
    const st = o.deliveryStatus || "assigned";
    if (st === "assigned") return `<button class="btn green" data-rider-act="accepted" data-order="${esc(o.id)}">Accept delivery</button>
      <button class="btn outline danger" data-rider-act="declined" data-order="${esc(o.id)}">Decline</button>`;
    if (st === "accepted") return `<button class="btn green" data-rider-act="picked" data-order="${esc(o.id)}">Picked up — out for delivery</button>`;
    if (st === "picked") return `<button class="btn green" data-rider-act="delivered" data-order="${esc(o.id)}">Mark delivered</button>`;
    return "";
  };
  $("#riderOrders").innerHTML = mine.map(o => `<article class="order-card"><div class="top">
    <div><strong>Order ${esc(o.id)}</strong><br><span class="muted small">${esc(o.address ? o.address.name + ", " + o.address.address : "")} · ${esc(o.area || "")} · ${esc(o.payment || "")}</span></div>
    <span class="status-pill">${esc(DELIVERY_LABEL[o.deliveryStatus || "assigned"] || o.deliveryStatus)}</span></div>
    <p>${o.items.map(i => esc(i.name) + " × " + i.qty).join(", ")}</p>
    <p><strong>${money(o.total)}</strong> <span class="muted">· customer ${esc(o.email || "")}</span></p>
    <span class="assign-ctl">${actions(o)}</span></article>`).join("");
}
/* ----- views ----- */
const HASH_VIEWS = ["home","catalog","wishlist","orders","checkout","account","admin","rider","settings","terms","privacy","refunds","delivery","contact"];
function showView(view) {
  state.view = view;
  /* Keep the URL hash in sync so deep links + browser back work. */
  if (typeof history !== "undefined" && HASH_VIEWS.includes(view)) {
    const want = view === "home" ? "" : "#" + view;
    if (location.hash !== want) history.replaceState(null, "", location.pathname + location.search + want);
  }
  document.body.dataset.view = view;
  document.body.classList.remove("dock-hidden"); /* new view: dock back in */
  ["home", "catalog", "wishlist", "orders", "tracking", "checkout", "account", "admin", "rider", "settings", "terms", "privacy", "refunds", "delivery", "contact"].forEach(v =>
    $("#view-" + v).hidden = v !== view);
  if (view === "home") renderHome();
  if (view === "catalog") renderCatalog();
  if (view === "wishlist") renderWishlist();
  if (view === "orders") renderOrders();
  if (view === "tracking") renderTracking();
  if (view === "checkout") { renderAddresses(); renderCart(); prefillCheckoutEmail(); }
  if (view === "account") renderAccount();
  if (view === "admin") { renderGoogleAreas(); renderAdmin(); loadRiders(); }
  if (view === "rider") { renderGoogleAreas(); renderRider(); }
  if (view === "settings") renderSettings();
  renderCats(); renderChrome();
  window.scrollTo({ top: 0, behavior: "auto" }); /* instant: smooth fought user scroll */
}
function refresh() { const saved = save(); renderChrome(); renderCats();
  if (state.view === "home") renderHome(); if (state.view === "catalog") renderCatalog();
  if (state.view === "wishlist") renderWishlist(); if (!$("#cartDrawer").hidden) renderCart();
  if (state.view === "checkout") renderCart(); if (state.view === "admin") renderAdmin();
  if (state.view === "rider") renderRider();
  if (state.view === "settings") renderSettings();
  return saved;
}
/* Optimistic cart: quantity + cart bar update instantly (fly-to-cart kept
   by callers); the cart is local, so the only save that can fail is
   localStorage — if it does, revert visibly instead of faking success. */
function setQty(id, qty) {
  const p = BY_ID[id]; if (!p) return false;
  const prev = { ...state.cart };
  const q = clampQty(qty, stockOf(p));
  if (q <= 0) delete state.cart[id]; else state.cart[id] = q;
  if (refresh()) return true;
  state.cart = prev; refresh();
  toast("Could not save your cart on this device — change reverted");
  return false;
}
/* ----- product modal ----- */
function openProduct(id) {
  const p = BY_ID[id]; if (!p) return;
  pushRecent(id); save();
  $("#pmBody").innerHTML = `
    <div class="pm-tile" style="background:${CAT_BG[p.cat]}">${imgTag(p,"pm-img",true)}</div>
    <h2 id="pmName"><span class="veg-dot ${p.veg ? "" : "nonveg"}" aria-hidden="true"></span>${esc(p.name)}</h2>
    <p class="muted">${esc(p.unit)} · ${esc(CAT_NAME[p.cat])} · ${ico("star","ico-sm ico-fill")} ${p.rating.toFixed(1)} · ${stockOf(p) > 0 ? stockOf(p) + " in stock" : "Out of stock"}</p>
    <p>${esc(p.desc)}</p>
    <p><span class="p-price" style="font-size:1.3rem">${money(p.price)}</span> <span class="p-mrp">${money(p.mrp)}</span>
       <span class="save" style="color:var(--green-dark);font-weight:700">${discountPct(p)}% off</span></p>
    <p class="muted small">${ico("clock","ico-sm")} Delivery in about ${state.area.eta} mins to ${esc(state.area.name)}.</p>
    <div style="display:flex;gap:12px;align-items:center">${addControl(p)}
      <button class="btn outline" data-wish="${p.id}">${ico("heart", state.wishlist.includes(p.id) ? "ico-fill" : "")} ${state.wishlist.includes(p.id) ? "Wishlisted" : "Add to wishlist"}</button></div>`;
  $("#productModal").hidden = false;
}
function closeModals() { ["#productModal", "#locModal", "#infoModal", "#loginModal"].forEach(s => $(s).hidden = true); }
function openInfo(title, html) { $("#infoTitle").textContent = title; $("#infoBody").innerHTML = html; $("#infoModal").hidden = false; }

/* ----- events ----- */
document.addEventListener("click", e => {
  const t = e.target.closest("[data-add],[data-inc],[data-dec],[data-wish],[data-open],[data-goto-cat],[data-coupon],[data-nav],[data-help],[data-remove],[data-track],[data-reorder],[data-advance],[data-loc],[data-stock-inc],[data-stock-dec],[data-stock-toggle],[data-close-modal],[data-admin-tab],[data-assign],[data-rider-toggle],[data-rider-remove],[data-rider-act],[data-customer-toggle],[data-customer-remove],[data-customer-resend]");
  if (!t) return;
  const d = t.dataset;
  if (d.add) { haptic([12, 40, 18]); flyToCart(t); if (setQty(d.add, (state.cart[d.add] || 0) + 1)) { pushRecent(d.add); save(); toast(BY_ID[d.add].name + " added to cart"); } if (!$("#productModal").hidden) openProduct(d.add); }
  else if (d.inc) { haptic(10); flyToCart(t); setQty(d.inc, (state.cart[d.inc] || 0) + 1); if (!$("#productModal").hidden) openProduct(d.inc); }
  else if (d.dec) { setQty(d.dec, (state.cart[d.dec] || 0) - 1); if (!$("#productModal").hidden) openProduct(d.dec); }
  else if (d.wish) { const i = state.wishlist.indexOf(d.wish);
    if (i >= 0) { state.wishlist.splice(i, 1); toast("Removed from wishlist"); } else { state.wishlist.push(d.wish); toast("Saved to wishlist"); }
    refresh(); if (!$("#productModal").hidden) openProduct(d.wish); }
  else if (d.open) openProduct(d.open);
  else if (d.gotoCat) { state.cat = d.gotoCat; state.query = ""; $("#searchInput").value = ""; closeCart(); showView("catalog"); }
  else if (d.coupon) { state.coupon = d.coupon; save(); openCart(); toast(d.coupon + " applied in cart — check the bill"); }
  else if (d.nav) { haptic(8);
    if (d.nav === "cart") openCart();
    else if (d.nav === "catalog") { state.cat = "all"; showView("catalog"); }
    else if (d.nav === "search") { if (state.view !== "home" && state.view !== "catalog") showView("home");
      window.scrollTo({ top: 0, behavior: "auto" });
      setTimeout(() => $("#searchInput").focus({ preventScroll: true }), 60); }
    else if (d.nav === "account") { if (state.user) showView("account"); else openLogin(); }
    else showView(d.nav);
  }
  else if (d.help !== undefined) showView("account");
  else if (d.remove) setQty(d.remove, 0);
  else if (d.track) { state.trackId = d.track; showView("tracking"); }
  else if (d.reorder) { const o = state.orders.find(x => x.id === d.reorder); let added = 0, skipped = 0;
    if (o) o.items.forEach(i => { const p = BY_ID[i.id]; if (!p || stockOf(p) <= 0) { skipped++; return; }
      setQty(i.id, (state.cart[i.id] || 0) + i.qty); added++; });
    toast(added ? `Added ${added} item type(s) to cart${skipped ? `, ${skipped} out of stock` : ""}` : "Those items are out of stock right now");
    if (added) openCart(); }
  else if (d.advance) { const o = state.orders.find(x => x.id === d.advance);
    if (o) { o.forceStage = Math.min(stageOf(o) + 1, STAGES.length - 1); save(); registry.patch(o.id, { forceStage: o.forceStage }); renderTracking(); if (settings.notifOrder) toast(STAGES[o.forceStage].label); } }
  else if (d.loc !== undefined) { state.area = AREAS[Number(d.loc)]; save(); closeModals(); refresh(); toast("Delivering to " + state.area.name + " · " + state.area.eta + " mins"); }
  else if (d.stockInc) { const p = BY_ID[d.stockInc]; state.stockOverrides[p.id] = stockOf(p) + 5; refresh(); }
  else if (d.stockDec) { const p = BY_ID[d.stockDec]; state.stockOverrides[p.id] = Math.max(0, stockOf(p) - 5);
    if ((state.cart[p.id] || 0) > state.stockOverrides[p.id]) setQty(p.id, state.stockOverrides[p.id]); refresh(); }
  else if (d.stockToggle) { const p = BY_ID[d.stockToggle]; state.stockOverrides[p.id] = stockOf(p) > 0 ? 0 : 20;
    if (!state.stockOverrides[p.id]) delete state.cart[p.id]; refresh(); toast(p.name + (stockOf(p) ? " back in stock" : " marked out of stock")); }
  else if (d.adminTab) { state.adminTab = d.adminTab; renderAdmin(); if (d.adminTab === "riders") loadRiders(); if (d.adminTab === "customers") loadCustomers(); }
  else if (d.assign) {
    const sel = document.querySelector(`[data-assign-sel="${CSS.escape(d.assign)}"]`);
    const email = sel ? sel.value : "";
    const rider = state.riders.find(r => r.email === email);
    registry.patch(d.assign, email
      ? { riderEmail: email, riderName: rider ? (rider.name || email) : email, deliveryStatus: "assigned", forceStage: 2 }
      : { riderEmail: "", riderName: "", deliveryStatus: "unassigned", forceStage: 1 });
    const o = state.orders.find(x => x.id === d.assign);
    if (o && !registry.all().some(x => x.id === o.id)) registry.upsert(o);
    toast(email ? "Rider assigned: " + (rider && rider.name ? rider.name : email) : "Rider unassigned");
    renderAdmin();
  }
  else if (d.riderToggle) {
    const r = state.riders.find(x => x.email === d.riderToggle);
    if (r) riderAccessCall("PATCH", { email: r.email, active: !r.active },
      r.active ? "Rider access deactivated for " + r.email : "Rider access activated for " + r.email);
  }
  else if (d.riderRemove) {
    if (confirm("Remove rider access for " + d.riderRemove + "?"))
      riderAccessCall("DELETE", { email: d.riderRemove }, "Rider access removed for " + d.riderRemove);
  }
  else if (d.customerToggle) {
    const c = state.customers.find(x => x.email === d.customerToggle);
    if (c) customerAccessCall("PATCH", { email: c.email,
      status: c.status === "deactivated" ? "invited" : "deactivated" },
      c.status === "deactivated" ? "Customer reactivated: " + c.email : "Customer deactivated: " + c.email);
  }
  else if (d.customerRemove) {
    if (confirm("Remove customer access for " + d.customerRemove + "?"))
      customerAccessCall("DELETE", { email: d.customerRemove }, "Customer access removed for " + d.customerRemove);
  }
  else if (d.customerResend) {
    customerAccessCall("POST", { email: d.customerResend, action: "resend" },
      "Invite resent to " + d.customerResend);
  }
  else if (d.riderAct) {
    const stage = { accepted: 2, picked: 3, delivered: 4, declined: 1 }[d.riderAct];
    registry.patch(d.order, { deliveryStatus: d.riderAct, forceStage: stage });
    toast(DELIVERY_LABEL[d.riderAct] + " — order " + d.order);
    renderRider();
  }
  else if (d.closeModal !== undefined) closeModals();
});
$("#logoBtn").addEventListener("click", () => showView("home"));
$("#wishBtn").addEventListener("click", () => showView("wishlist"));
$("#ordersBtn").addEventListener("click", () => showView("orders"));
$("#accountBtn").addEventListener("click", () => { if (state.user) showView("account"); else openLogin(); });
$("#checkoutLoginBtn").addEventListener("click", () => openLogin("checkout"));
$("#adminBtn").addEventListener("click", () => showView("admin"));
$("#riderBtn").addEventListener("click", () => showView("rider"));
$("#footAccountBtn").addEventListener("click", () => showView("account"));
$("#footOrdersBtn").addEventListener("click", () => showView("orders"));
$("#backOrdersBtn").addEventListener("click", () => showView("orders"));
$("#footAboutBtn").addEventListener("click", () => openInfo("About DevapatlaOne",
  `<p>DevapatlaOne delivers fresh groceries, dairy, snacks and household essentials in Devapatla, packed close to home.</p>
   <p>Order in minutes and pay Cash on Delivery when your groceries arrive. Delivery in Devapatla areas.</p>`));
$("#copyCouponBtn").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText("FIRST50"); toast("Code FIRST50 copied"); }
  catch { state.coupon = "FIRST50"; save(); openCart(); }
});
$("#clearRecentBtn").addEventListener("click", () => { state.recent = []; save(); renderHome(); });
$("#cartBtn").addEventListener("click", openCart);
const _cb = $("#cartBar"); if (_cb) _cb.addEventListener("click", openCart);
$("#closeCartBtn").addEventListener("click", closeCart);
$("#overlay").addEventListener("click", closeCart);
$("#checkoutBtn").addEventListener("click", () => { closeCart(); showView("checkout"); });
$("#locBtn").addEventListener("click", () => {
  $("#locList").innerHTML = AREAS.map((a, i) =>
    `<button class="loc-opt ${state.area.name === a.name ? "active" : ""}" data-loc="${i}"><span>${ico("pin")} ${esc(a.name)}</span><span>${a.eta} mins</span></button>`).join("");
  $("#locModal").hidden = false;
});
document.addEventListener("keydown", e => { if (e.key === "Escape") { closeCart(); closeModals(); $("#suggestBox").hidden = true; } });
["#productModal", "#locModal", "#infoModal", "#loginModal"].forEach(s =>
  $(s).addEventListener("click", e => { if (e.target === $(s)) closeModals(); }));

/* phone bottom dock: hide on scroll down, show on scroll up.
   Never fights checkout/modal/drawer/keyboard (CSS hides it there too),
   always visible near the top, hysteresis so it does not flicker. */
(function dockScroll() {
  let lastY = window.scrollY || 0, ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = window.scrollY || 0, dy = y - lastY;
      const blocked = document.body.dataset.view === "checkout" ||
        document.body.classList.contains("kb-open") ||
        document.querySelector(".drawer:not([hidden]), .modal:not([hidden])");
      if (blocked || y < 90) document.body.classList.remove("dock-hidden");
      else if (dy > 10 && y > 180) document.body.classList.add("dock-hidden");
      else if (dy < -10) document.body.classList.remove("dock-hidden");
      if (Math.abs(dy) > 4) lastY = y;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => moveDockIndicator(), { passive: true });
  window.addEventListener("orientationchange", () => setTimeout(moveDockIndicator, 140), { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => moveDockIndicator()).catch(() => {});
  /* press ripple on dock tabs */
  const nav = document.querySelector(".bottom-nav.dock");
  if (nav) nav.addEventListener("pointerdown", e => {
    const btn = e.target.closest("button"); if (!btn || motionOff()) return;
    const r = btn.getBoundingClientRect(), size = Math.max(r.width, r.height) * 1.7;
    const rip = document.createElement("span"); rip.className = "dock-ripple"; rip.setAttribute("aria-hidden", "true");
    rip.style.width = rip.style.height = size + "px";
    rip.style.left = (e.clientX - r.left - size / 2) + "px";
    rip.style.top = (e.clientY - r.top - size / 2) + "px";
    btn.appendChild(rip); setTimeout(() => rip.remove(), 580);
  });
})();

/* phone dock: hide while typing (keyboard open) */
document.addEventListener("focusin", e => {
  if (e.target.matches("input, textarea, select")) document.body.classList.add("kb-open");
});
document.addEventListener("focusout", () => setTimeout(() => {
  if (!document.activeElement || !document.activeElement.matches("input, textarea, select"))
    document.body.classList.remove("kb-open");
}, 80));

/* search */
const searchInput = $("#searchInput"), suggestBox = $("#suggestBox");
const micBtn = $("#micBtn");
if (micBtn) micBtn.addEventListener("click", () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast("Voice search is not supported on this browser — type to search"); searchInput.focus(); return; }
  const rec = new SR(); rec.lang = "en-IN"; rec.interimResults = false;
  micBtn.classList.add("listening"); toast("Listening… say a product name");
  rec.onresult = e => { const q = e.results[0][0].transcript.trim();
    searchInput.value = q; state.query = q; state.cat = "all"; showView("catalog"); };
  rec.onerror = () => toast("Could not hear that — try typing");
  rec.onend = () => micBtn.classList.remove("listening");
  try { rec.start(); } catch { micBtn.classList.remove("listening"); }
});
let suggestIndex = -1;
function paintSuggest() {
  suggestBox.querySelectorAll("[data-open]").forEach((b, i) => {
    b.classList.toggle("sug-active", i === suggestIndex);
    b.setAttribute("aria-selected", String(i === suggestIndex));
    if (i === suggestIndex) b.scrollIntoView({ block: "nearest" });
  });
  const active = suggestBox.querySelectorAll("[data-open]")[suggestIndex];
  if (active) searchInput.setAttribute("aria-activedescendant", active.id);
  else searchInput.removeAttribute("aria-activedescendant");
}
searchInput.addEventListener("input", () => {
  const q = searchInput.value.trim().toLowerCase();
  suggestIndex = -1;
  if (!q) { suggestBox.hidden = true; searchInput.setAttribute("aria-expanded", "false"); return; }
  const hits = PRODUCTS.filter(p => (p.name + " " + CAT_NAME[p.cat]).toLowerCase().includes(q)).slice(0, 6);
  suggestBox.innerHTML = hits.length ? hits.map((p, i) =>
    `<button role="option" id="sug-${i}" aria-selected="false" data-open="${p.id}"><span class="sug-name">${imgTag(p,"sug-img")} ${esc(p.name)}</span><span>${money(p.price)}</span></button>`).join("")
    : `<button role="option" disabled>No matches for "${esc(searchInput.value)}"</button>`;
  suggestBox.hidden = false; searchInput.setAttribute("aria-expanded", "true");
});
searchInput.addEventListener("keydown", e => {
  const options = suggestBox.querySelectorAll("[data-open]");
  if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !suggestBox.hidden && options.length) {
    e.preventDefault();
    suggestIndex = nextSuggestIndex(suggestIndex, e.key === "ArrowDown" ? 1 : -1, options.length);
    paintSuggest();
  } else if (e.key === "Enter") {
    const active = options[suggestIndex];
    suggestBox.hidden = true; suggestIndex = -1;
    if (active) openProduct(active.dataset.open);
    else { state.query = searchInput.value.trim(); state.cat = "all"; showView("catalog"); }
  } else if (e.key === "Escape") {
    suggestBox.hidden = true; suggestIndex = -1;
    searchInput.setAttribute("aria-expanded", "false");
  }
});
/* Command-style search: Ctrl/Cmd+K focuses search from anywhere */
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (state.view !== "home" && state.view !== "catalog") showView("home");
    window.scrollTo({ top: 0, behavior: "auto" });
    setTimeout(() => { searchInput.focus({ preventScroll: true }); searchInput.select(); }, 60);
  }
});
document.addEventListener("click", e => { if (!e.target.closest(".search-wrap")) suggestBox.hidden = true; });

/* filters */
$("#sortSel").addEventListener("change", e => { state.sort = e.target.value; renderCatalog(); });
$("#vegOnly").addEventListener("change", e => { state.vegOnly = e.target.checked; renderCatalog(); });
$("#stockOnly").addEventListener("change", e => { state.stockOnly = e.target.checked; renderCatalog(); });
$("#resetFiltersBtn").addEventListener("click", () => {
  state.query = ""; state.cat = "all"; state.vegOnly = state.stockOnly = false; state.sort = "pop";
  searchInput.value = ""; $("#vegOnly").checked = $("#stockOnly").checked = false; $("#sortSel").value = "pop"; showView("catalog");
});
/* coupon */
$("#couponForm").addEventListener("submit", e => {
  e.preventDefault();
  state.coupon = $("#couponInput").value.trim().toUpperCase(); save(); renderCart(); renderChrome();
  toast(bill().couponMsg || "Coupon removed");
});
/* address + order */
$("#addressForm").addEventListener("submit", e => {
  e.preventDefault();
  const a = readAddressForm(), err = addressError(a);
  $("#addressError").textContent = err;
  if (err) return;
  state.addresses.push(a); state.selectedAddress = state.addresses.length - 1; save(); renderAddresses();
  toast("Address saved");
});
$("#savedAddresses").addEventListener("change", e => { state.selectedAddress = Number(e.target.value); save(); });
$("#placeOrderBtn").addEventListener("click", () => {
  if (!state.user) { toast("Login to place your order (accounts are added by admin only)"); openLogin("checkout"); return; }
  const items = cartItems();
  if (!items.length) { toast("Your cart is empty"); return; }
  let addr = state.addresses[state.selectedAddress];
  const formAddr = readAddressForm();
  if (!addr || formAddr.name || formAddr.address) {
    const err = addressError(formAddr);
    if (err) { $("#addressError").textContent = err; $("#addressForm").scrollIntoView({ behavior: "smooth" }); return; }
    addr = formAddr;
    if (!state.addresses.some(a => JSON.stringify(a) === JSON.stringify(addr))) state.addresses.push(addr);
    state.selectedAddress = state.addresses.indexOf(addr);
  }
  $("#addressError").textContent = "";
  const b = bill(), payment = (document.querySelector('input[name="pay"]:checked') || {}).value || "Cash on delivery";
  const order = {
    id: "D1-" + Date.now().toString(36).toUpperCase().slice(-6), createdAt: Date.now(), forceStage: null,
    items: items.map(i => ({ id: i.product.id, name: i.product.name, qty: i.qty, price: i.product.price })),
    total: b.grandTotal, savings: b.savings, payment, address: addr, area: state.area.name, eta: state.area.eta,
    email: state.user.email, instructions: settings.deliveryInstructions || "",
    riderEmail: "", riderName: "", deliveryStatus: "unassigned",
  };
  items.forEach(i => { state.stockOverrides[i.product.id] = Math.max(0, stockOf(i.product) - i.qty); });
  state.orders.unshift(order); state.cart = {}; state.coupon = ""; state.trackId = order.id;
  save(); registry.upsert(order); showView("tracking");
  toast("Order placed · " + order.id);
});
/* admin rider-access API */
async function riderAccessCall(method, body, successMsg) {
  try {
    const res = await fetch("/api/admin/riders", { method,
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      credentials: "same-origin" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) { toast(data.error || "Could not update rider access."); return null; }
    state.riders = data.riders || state.riders;
    toast(successMsg); renderAdmin();
    return data;
  } catch { toast("Rider access API unavailable here. Open the site via the local server or hosted site."); return null; }
}
$("#grantRiderForm").addEventListener("submit", async e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const body = { email: String(f.get("email") || "").trim().toLowerCase(),
    name: String(f.get("name") || "").trim(), phone: String(f.get("phone") || "").trim(),
    vehicle: String(f.get("vehicle") || "").trim() };
  $("#grantRiderError").textContent = ""; $("#grantRiderMsg").textContent = "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(body.email)) {
    $("#grantRiderError").textContent = "Enter the rider's valid Google email address."; return;
  }
  if (body.phone && !validPhone(body.phone)) {
    $("#grantRiderError").textContent = "Enter a valid 10-digit rider phone number, or leave it blank."; return;
  }
  const data = await riderAccessCall("POST", body, "Rider added: " + body.email);
  if (data) {
    $("#grantRiderMsg").textContent = "Granted. " + body.email + " can now sign in with Google and open the rider dashboard.";
    e.target.reset(); state.adminTab = "riders"; renderAdmin();
  }
});
/* admin customer-invite API */
async function customerAccessCall(method, body, successMsg) {
  try {
    const res = await fetch("/api/admin/customers", { method,
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      credentials: "same-origin" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) { toast(data.error || "Could not update customer access."); return null; }
    state.customers = data.customers || state.customers;
    toast(data.mailSent === false ? (data.note || "Saved — mail not sent.") : successMsg);
    renderAdmin();
    return data;
  } catch { toast("Customer account API unavailable here. Open the site via the local server or hosted site."); return null; }
}
$("#inviteCustomerForm").addEventListener("submit", async e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const body = { email: String(f.get("email") || "").trim().toLowerCase(),
    name: String(f.get("name") || "").trim() };
  $("#inviteCustomerError").textContent = ""; $("#inviteCustomerMsg").textContent = "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(body.email)) {
    $("#inviteCustomerError").textContent = "Enter the customer's valid email address."; return;
  }
  const data = await customerAccessCall("POST", body, "Customer added: " + body.email);
  if (data) {
    $("#inviteCustomerMsg").textContent = data.note || ("Added " + body.email);
    e.target.reset(); state.adminTab = "customers"; renderAdmin();
  }
});
/* profile / data / admin */
$("#profileForm").addEventListener("submit", e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const name = String(f.get("pname") || "").trim(), phone = String(f.get("pphone") || "").trim();
  if (phone && !validPhone(phone)) { $("#profileMsg").textContent = "Enter a valid 10-digit phone number, or leave it blank."; return; }
  state.profile = { name, phone }; save(); $("#profileMsg").textContent = "Profile saved on this device.";
});
$("#clearDataBtn").addEventListener("click", () => {
  if (confirm("Clear all local DevapatlaOne data on this device?")) clearAllLocalData();
});
$("#adminSearch").addEventListener("input", e => { state.adminQuery = e.target.value; renderAdmin(); });
$("#resetStockBtn").addEventListener("click", () => { state.stockOverrides = {}; refresh(); toast("Stock reset to catalogue defaults"); });


/* ----- v4 theme + settings ----- */
function saveSettings() { try { localStorage.setItem("d1_settings", JSON.stringify(settings)); } catch {} }
function applySettings() {
  const d = document.documentElement;
  d.dataset.theme = settings.theme; d.dataset.density = settings.density;
  d.dataset.reduceMotion = settings.reduceMotion ? "true" : "false";
  d.lang = settings.language;
  const theme = THEMES.find(x => x.id === settings.theme) || THEMES[0];
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme.meta);
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-ph]").forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  renderChrome();
}
function renderSettings() {
  $("#densitySel").value = settings.density;
  $("#reduceMotionToggle").checked = settings.reduceMotion;
  $("#langSel").value = settings.language;
  $("#notifOrderToggle").checked = settings.notifOrder;
  $("#notifOffersToggle").checked = settings.notifOffers;
  $("#vegDefaultToggle").checked = settings.vegOnlyDefault;
  $("#deliveryInstructions").value = settings.deliveryInstructions;
  const areaSel = $("#prefAreaSel");
  areaSel.innerHTML = AREAS.map(a => `<option value="${esc(a.name)}">${esc(a.name)} · ${a.eta} mins</option>`).join("");
  areaSel.value = state.area.name;
  const form = $("#setProfileForm");
  form.sname.value = state.profile.name || ""; form.sphone.value = state.profile.phone || "";
  const box = $("#setAccountBox");
  if (state.user) {
    box.innerHTML = `<div class="who" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
      <span class="avatar" aria-hidden="true">${esc((state.profile.name || state.user.email).trim().charAt(0).toUpperCase())}</span>
      <span><strong>${esc(state.profile.name || state.user.name || "Welcome")}</strong> <span class="status-pill">${esc(roleOf())}</span><br><span class="muted">${esc(state.user.email)}</span></span>
      <button class="btn outline danger" id="setLogoutBtn" type="button" style="margin-left:auto">Logout</button></div>`;
    $("#setLogoutBtn").addEventListener("click", logout);
  } else {
    box.innerHTML = `<p class="muted">You are browsing as a guest. Accounts are added by admin only — login with Google or email OTP if your email is added.</p>
      <button class="btn green" id="setLoginBtn" type="button">Login</button>`;
    $("#setLoginBtn").addEventListener("click", () => openLogin());
  }
}
function clearAllLocalData() {
  Object.keys(localStorage).filter(k => k.startsWith("d1_")).forEach(k => localStorage.removeItem(k));
  state.cart = {}; state.wishlist = []; state.orders = []; state.addresses = []; state.recent = [];
  state.stockOverrides = {}; state.coupon = ""; state.profile = {}; state.selectedAddress = -1;
  currentUserEmail = ""; state.user = null;
  Object.assign(settings, normalizeSettings({}));
  state.vegOnly = settings.vegOnlyDefault; $("#vegOnly").checked = state.vegOnly;
  applySettings(); refresh(); renderAccount(); showView("home");
  toast("All local DevapatlaOne data cleared");
}
function clearScope(scope) {
  const labels = { cart: "cart", wishlist: "wishlist", orders: "orders", settings: "settings", all: "all local data" };
  if (!confirm("Clear " + (labels[scope] || scope) + " on this device?")) return;
  if (scope === "all") { clearAllLocalData(); return; }
  if (scope === "cart") { state.cart = {}; state.coupon = ""; }
  if (scope === "wishlist") state.wishlist = [];
  if (scope === "orders") state.orders = [];
  if (scope === "settings") {
    try { localStorage.removeItem("d1_settings"); } catch {}
    Object.assign(settings, normalizeSettings({}));
    state.vegOnly = settings.vegOnlyDefault; $("#vegOnly").checked = state.vegOnly;
    applySettings();
  }
  save(); refresh(); if (state.view === "settings") renderSettings();
  toast("Cleared: " + (labels[scope] || scope));
}
function exportMyData() {
  const data = { app: "DevapatlaOne", version: "0.7.23", exportedAt: new Date().toISOString(),
    user: state.user ? state.user.email : null, settings: { ...settings }, profile: state.profile,
    area: state.area, cart: state.cart, wishlist: state.wishlist, orders: state.orders, addresses: state.addresses };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = "devapatlaone-my-data.json";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast("Your data file downloaded");
}
document.addEventListener("click", e => {
  const clear = e.target.closest("[data-clear]");
  if (clear) { clearScope(clear.dataset.clear); return; }
});
$("#settingsBtn").addEventListener("click", () => showView("settings"));
$("#footSettingsBtn").addEventListener("click", () => showView("settings"));
$("#accountSettingsBtn").addEventListener("click", () => showView("settings"));
$("#aboutHelpBtn").addEventListener("click", () => showView("account"));
$("#addressShortcutBtn").addEventListener("click", () => showView("checkout"));
$("#exportDataBtn").addEventListener("click", exportMyData);
$("#densitySel").addEventListener("change", e => { settings.density = e.target.value; saveSettings(); applySettings(); toast("Density: " + settings.density); });
$("#reduceMotionToggle").addEventListener("change", e => { settings.reduceMotion = e.target.checked; saveSettings(); applySettings(); });
$("#langSel").addEventListener("change", e => { settings.language = e.target.value; saveSettings(); applySettings(); renderSettings(); toast(t("language") + ": " + e.target.selectedOptions[0].textContent); });
$("#notifOrderToggle").addEventListener("change", e => { settings.notifOrder = e.target.checked; saveSettings(); });
$("#notifOffersToggle").addEventListener("change", e => {
  settings.notifOffers = e.target.checked; saveSettings();
  if (settings.notifOffers) toast("Offer reminder: FIRST50 gives ₹50 off above ₹299");
});
$("#vegDefaultToggle").addEventListener("change", e => {
  settings.vegOnlyDefault = e.target.checked; saveSettings();
  state.vegOnly = settings.vegOnlyDefault; $("#vegOnly").checked = state.vegOnly;
  $("#deliveryPrefMsg").textContent = state.vegOnly ? "Veg-only filter is now on in the catalogue." : "Veg-only default is off.";
});
$("#prefAreaSel").addEventListener("change", e => {
  const area = AREAS.find(a => a.name === e.target.value);
  if (area) { state.area = area; settings.preferredArea = area.name; saveSettings(); save(); refresh(); renderSettings();
    toast("Delivering to " + area.name + " · " + area.eta + " mins"); }
});
$("#deliveryInstructions").addEventListener("input", e => {
  settings.deliveryInstructions = e.target.value.slice(0, 200); saveSettings();
  $("#deliveryPrefMsg").textContent = "Delivery instructions saved on this device.";
});
$("#setProfileForm").addEventListener("submit", e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const name = String(f.get("sname") || "").trim(), phone = String(f.get("sphone") || "").trim();
  if (phone && !validPhone(phone)) { $("#setProfileMsg").textContent = "Enter a valid 10-digit phone number, or leave it blank."; return; }
  state.profile = { name, phone }; save();
  const form = $("#profileForm"); form.pname.value = name; form.pphone.value = phone;
  $("#setProfileMsg").textContent = "Profile saved on this device.";
  renderChrome(); renderSettings();
});

/* simulated tracking clock */
setInterval(() => {
  if (state.view === "tracking") renderTracking();
  if (state.view === "orders") renderOrders();
}, 5000);

/* ----- email OTP login ----- */
let loginEmail = "", resendTimerId = null;
const otpInputs = () => [...document.querySelectorAll("#otpBoxes input")];
function prefillCheckoutEmail() {
  const f = $("#addressForm");
  if (f && f.email && state.user && !f.email.value) f.email.value = state.user.email;
  if (f && f.name && state.profile.name && !f.name.value) f.name.value = state.profile.name;
  if (f && f.phone && state.profile.phone && !f.phone.value) f.phone.value = state.profile.phone;
}
function renderAccount() {
  const box = $("#accountLoginCard"); if (!box) return;
  if (state.user) {
    const initial = (state.profile.name || state.user.name || state.user.email).trim().charAt(0).toUpperCase();
    box.innerHTML = `<div class="who">${state.user.picture
        ? `<img class="avatar-img" src="${esc(state.user.picture)}" alt="" width="52" height="52">`
        : `<span class="avatar" aria-hidden="true">${esc(initial)}</span>`}
      <div><strong>${esc(state.profile.name || state.user.name || "Welcome")}</strong>
      <span class="status-pill">${esc(roleOf())}</span><br>
      <span class="muted">${esc(state.user.email)}</span><br>
      <span class="muted small">${state.orders.length} order(s) · ${state.wishlist.length} wishlist item(s) saved for this email on this device</span></div>
      <span style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">
        ${roleOf() === "admin" ? `<button class="btn green" id="acctAdminBtn" type="button">Admin panel</button>` : ""}
        ${roleOf() === "rider" || roleOf() === "admin" ? `<button class="btn outline" id="acctRiderBtn" type="button">Rider dashboard</button>` : ""}
        <button class="btn outline" id="acctOrdersBtn" type="button">My orders</button>
        <button class="btn outline danger" id="logoutBtn" type="button">Logout</button></span></div>`;
    $("#acctOrdersBtn").addEventListener("click", () => showView("orders"));
    const aab = $("#acctAdminBtn"); if (aab) aab.addEventListener("click", () => showView("admin"));
    const arb = $("#acctRiderBtn"); if (arb) arb.addEventListener("click", () => showView("rider"));
    $("#logoutBtn").addEventListener("click", logout);
  } else {
    box.innerHTML = `<div class="who"><span class="avatar" aria-hidden="true">◉</span>
      <div><strong>Login</strong><br>
      <span class="muted">Google or email OTP — accounts are added by admin only. Needed to place an order; browsing and cart are open to guests.</span></div>
      <span style="margin-left:auto"><button class="btn green" id="acctLoginBtn" type="button">Login</button></span></div>`;
    $("#acctLoginBtn").addEventListener("click", () => openLogin());
  }
}
function openLogin(after) {
  state.afterLogin = after || null;
  $("#loginEmailForm").hidden = false; $("#loginOtpForm").hidden = true;
  $("#loginEmailError").textContent = ""; $("#loginOtpError").textContent = "";
  $("#loginDemoNote").hidden = !state.authDemo;
  if (state.user) $("#loginEmail").value = state.user.email;
  $("#loginModal").hidden = false;
  renderGoogleAreas();
  setTimeout(() => $("#loginEmail").focus({ preventScroll: true }), 60);
}
function startResendCooldown(seconds) {
  const btn = $("#resendOtpBtn"), label = $("#resendTimer");
  clearInterval(resendTimerId);
  let left = seconds;
  const tick = () => {
    btn.disabled = left > 0;
    label.textContent = left > 0 ? `in ${left}s` : "";
    if (left <= 0) clearInterval(resendTimerId);
    left -= 1;
  };
  tick(); resendTimerId = setInterval(tick, 1000);
}
async function authFetch(path, body) {
  let res;
  try {
    res = await fetch(path, { method: body ? "POST" : "GET",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined, credentials: "same-origin" });
  } catch { throw new Error("Login service unavailable here. Open the site via the local server (npm start) or the hosted site."); }
  let data = {};
  try { data = await res.json(); } catch { throw new Error("Login service unavailable here. Open the site via the local server (npm start) or the hosted site."); }
  return { status: res.status, data };
}
async function sendOtp() {
  const email = $("#loginEmail").value.trim().toLowerCase();
  $("#loginEmailError").textContent = "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    $("#loginEmailError").textContent = "Enter a valid email address."; return false;
  }
  const btn = $("#sendOtpBtn"); btn.disabled = true; btn.textContent = "Sending…";
  try {
    const { status, data } = await authFetch("/api/auth/request-otp", { email });
    if (status !== 200 || !data.ok) {
      $("#loginEmailError").textContent = data.error || "Could not send the code. Try again.";
      if (data.retryAfter) { loginEmail = email; showOtpStep(data); }
      return false;
    }
    loginEmail = email; showOtpStep(data);
    toast(data.demo ? "Code shown on screen" : "Code sent to " + email);
    return true;
  } catch (e) { $("#loginEmailError").textContent = e.message; return false; }
  finally { btn.disabled = false; btn.textContent = "Send OTP →"; }
}
function showOtpStep(data) {
  $("#loginEmailForm").hidden = true; $("#loginOtpForm").hidden = false;
  $("#loginOtpEmail").textContent = loginEmail;
  $("#loginDemoNote").hidden = !(data.demo || state.authDemo);
  const demoBox = $("#demoOtpBox");
  if (data.demo && data.demoOtp) { demoBox.hidden = false; $("#demoOtpValue").textContent = data.demoOtp; }
  else demoBox.hidden = true;
  otpInputs().forEach(i => { i.value = ""; });
  $("#loginOtpError").textContent = "";
  startResendCooldown(data.resendAfter || data.retryAfter || 30);
  setTimeout(() => otpInputs()[0].focus(), 60);
}
function switchUser(email, { mergeGuest, user } = {}) {
  save(); // save under the old namespace first
  const guest = mergeGuest ? { cart: { ...state.cart }, wishlist: [...state.wishlist],
    orders: state.orders, addresses: state.addresses } : null;
  currentUserEmail = email || "";
  try { localStorage.setItem("d1_userEmail", JSON.stringify(currentUserEmail)); } catch {}
  state.user = email ? { email, role: (user && user.role) || "customer",
    name: (user && user.name) || "", picture: (user && user.picture) || "",
    provider: (user && user.provider) || "otp", rider: (user && user.rider) || null } : null;
  try { localStorage.setItem("d1_userMeta", JSON.stringify(state.user ? {
    role: state.user.role, name: state.user.name, picture: state.user.picture,
    provider: state.user.provider, rider: state.user.rider } : {})); } catch {}
  if (!email) state.riders = [];
  loadUserData();
  if (guest && email) {
    for (const [id, q] of Object.entries(guest.cart))
      if (BY_ID[id]) state.cart[id] = clampQty((state.cart[id] || 0) + q, stockOf(BY_ID[id]));
    state.wishlist = [...new Set([...state.wishlist, ...guest.wishlist])];
    if (!state.orders.length) state.orders = guest.orders;
    if (!state.addresses.length) state.addresses = guest.addresses;
  }
  const form = $("#profileForm");
  form.pname.value = state.profile.name || state.user?.name || "";
  form.pphone.value = state.profile.phone || "";
  if (state.view === "settings") renderSettings();
  save(); renderAccount(); refresh();
  if (state.user && state.user.role === "admin") loadRiders();
}
function afterAuth(user) {
  const wasGuest = !state.user || state.user.email !== user.email;
  switchUser(user.email, { mergeGuest: wasGuest, user });
  closeModals();
  const roleLabel = user.role === "admin" ? "Admin" : user.role === "rider" ? "Rider" : "Customer";
  toast(`Logged in as ${user.email} · ${roleLabel}`);
  if (state.afterLogin === "checkout") { state.afterLogin = null; showView("checkout"); }
  else if (user.role === "admin") showView("admin");
  else if (user.role === "rider") showView("rider");
  else if (state.view === "admin" || state.view === "rider") showView(state.view); // refresh gate/no-access
  else showView("account");
}
async function verifyOtp() {
  const otp = otpInputs().map(i => i.value).join("");
  $("#loginOtpError").textContent = "";
  if (otp.length !== 6) { $("#loginOtpError").textContent = "Enter all 6 digits."; return; }
  const btn = $("#verifyOtpBtn"); btn.disabled = true; btn.textContent = "Verifying…";
  try {
    const { status, data } = await authFetch("/api/auth/verify-otp", { email: loginEmail, otp });
    if (status !== 200 || !data.ok) {
      $("#loginOtpError").textContent = data.error || "Wrong code. Try again.";
      const boxes = $("#otpBoxes"); boxes.classList.remove("shake"); void boxes.offsetWidth; boxes.classList.add("shake");
      otpInputs().forEach(i => { i.value = ""; }); otpInputs()[0].focus();
      return;
    }
    afterAuth(data.user);
  } catch (e) { $("#loginOtpError").textContent = e.message; }
  finally { btn.disabled = false; btn.textContent = "Verify & login"; }
}
async function logout() {
  try { await authFetch("/api/auth/logout", {}); } catch {}
  switchUser("");
  toast("Logged out"); showView("home");
}
$("#loginEmailForm").addEventListener("submit", e => { e.preventDefault(); sendOtp(); });
$("#loginOtpForm").addEventListener("submit", e => { e.preventDefault(); verifyOtp(); });
$("#changeEmailBtn").addEventListener("click", () => {
  $("#loginOtpForm").hidden = true; $("#loginEmailForm").hidden = false;
  clearInterval(resendTimerId); $("#loginEmail").focus();
});
$("#resendOtpBtn").addEventListener("click", async () => {
  $("#loginEmail").value = loginEmail;
  const ok = await sendOtp();
  if (!ok && $("#loginOtpForm").hidden) { $("#loginEmailForm").hidden = true; $("#loginOtpForm").hidden = false; }
});
otpInputs().forEach((input, idx, all) => {
  input.addEventListener("input", () => {
    input.value = input.value.replace(/\D/g, "").slice(-1);
    if (input.value && idx < all.length - 1) all[idx + 1].focus();
    if (all.every(i => i.value)) verifyOtp();
  });
  input.addEventListener("keydown", e => {
    if (e.key === "Backspace" && !input.value && idx > 0) all[idx - 1].focus();
  });
  input.addEventListener("paste", e => {
    e.preventDefault();
    const digits = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 6);
    digits.split("").forEach((d, i) => { if (all[i]) all[i].value = d; });
    if (digits.length === 6) verifyOtp();
    else if (all[digits.length]) all[digits.length].focus();
  });
});
/* ----- Google sign-in (admin + riders; customers may use it too) ----- */
let gisLoading = null;
function googleError(msg) {
  document.querySelectorAll("[data-google-error]").forEach(el => el.textContent = msg || "");
}
async function handleGoogleCredential(response) {
  googleError("");
  try {
    const { status, data } = await authFetch("/api/auth/google",
      { credential: response && response.credential });
    if (status !== 200 || !data.ok) { googleError(data.error || "Google sign-in failed. Try again."); return; }
    afterAuth(data.user);
  } catch (e) { googleError(e.message); }
}
function loadGis() {
  if (window.google && window.google.accounts) return Promise.resolve();
  if (gisLoading) return gisLoading;
  gisLoading = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true; script.defer = true;
    script.onload = resolve;
    script.onerror = () => reject(new Error("Google sign-in script could not load."));
    document.head.appendChild(script);
  });
  return gisLoading;
}
async function renderGoogleButtons() {
  const cfg = state.authConfig;
  const wraps = [...document.querySelectorAll("[data-google-btn]")];
  if (!cfg || !cfg.googleEnabled || !cfg.googleClientId) {
    wraps.forEach(w => w.innerHTML = cfg && cfg.demoGoogle ? "" :
      `<p class="muted small">Google sign-in is not configured on this deployment yet.</p>`);
    return;
  }
  try {
    await loadGis();
    window.google.accounts.id.initialize({ client_id: cfg.googleClientId,
      callback: handleGoogleCredential, auto_select: false });
    wraps.forEach(w => {
      w.innerHTML = "";
      window.google.accounts.id.renderButton(w,
        { type: "standard", theme: "outline", size: "large", text: "continue_with", width: 300 });
    });
  } catch (e) { googleError(e.message); }
}
function demoGoogleHtml() {
  const cfg = state.authConfig;
  if (!cfg || !cfg.demoGoogle) return "";
  const admin = cfg.demoAdminEmail || "";
  const row = (label, email, hint) => `<div class="demo-google-row">
    <label><strong>${label}</strong><small>${hint}</small>
      <input type="email" value="${esc(email)}" data-demo-email="${label}" aria-label="${label} demo email"></label>
    <button class="btn outline" type="button" data-demo-google-btn="${label}">Demo sign in</button></div>`;
  const priv = state.view === "admin" || state.view === "rider";
  return `<div class="demo-google">
    <p class="demo-note"><strong>Demo Google sign-in (local preview only).</strong>
    Real Google needs <code>GOOGLE_CLIENT_ID</code> + authorised origins in Google Cloud Console.</p>
    ${priv ? row("Admin", admin, "The one admin email") + row("Rider", "demo.rider@example.com", "Works after admin adds this email") : ""}
    ${row("Customer", "demo.customer@example.com", "Works after admin adds this email")}
  </div>`;
}
function renderGoogleAreas() {
  document.querySelectorAll("[data-demo-google]").forEach(el => el.innerHTML = demoGoogleHtml());
  renderGoogleButtons();
}
document.addEventListener("click", async e => {
  const btn = e.target.closest("[data-demo-google-btn]");
  if (!btn) return;
  const wrap = btn.closest(".demo-google-row");
  const input = wrap && wrap.querySelector("[data-demo-email]");
  const email = input ? input.value.trim().toLowerCase() : "";
  googleError("");
  btn.disabled = true;
  try {
    const { status, data } = await authFetch("/api/auth/demo-google", { email });
    if (status !== 200 || !data.ok) { googleError(data.error || "Demo sign-in failed."); return; }
    if (btn.dataset.demoGoogleBtn === "Rider" && data.user.role !== "rider")
      toast("No rider access for " + email + " yet — admin must grant it first");
    afterAuth(data.user);
  } catch (err) { googleError(err.message); }
  finally { btn.disabled = false; }
});
async function loadAuthConfig() {
  try {
    const { data } = await authFetch("/api/auth/config");
    if (data && data.ok) {
      state.authConfig = data;
      state.authDemo = Boolean(data.demoOtp);
      renderGoogleAreas();
      if (state.view === "admin") renderAdmin();
      if (state.view === "rider") renderRider();
    }
  } catch { /* static preview without API */ }
}
async function checkSession() {
  loadAuthConfig();
  try {
    const { data } = await authFetch("/api/auth/me");
    state.authDemo = Boolean(data.demo);
    const serverUser = data.user || null;
    if (serverUser && (serverUser.email !== currentUserEmail ||
        serverUser.role !== roleOf() || serverUser.name !== (state.user && state.user.name)))
      switchUser(serverUser.email, { mergeGuest: !currentUserEmail, user: serverUser });
    else if (!serverUser && currentUserEmail) switchUser("");
    else { renderAccount(); renderChrome(); }
    if (state.view === "admin") { renderAdmin(); loadRiders(); }
    if (state.view === "rider") renderRider();
  } catch { /* static preview without API: keep cached user, login shows unavailable */ }
}

/* init */
(function init() {
  const form = $("#profileForm");
  if (state.profile.name) form.pname.value = state.profile.name;
  if (state.profile.phone) form.pphone.value = state.profile.phone;
  /* prune cart entries that are unknown / out of stock */
  Object.keys(state.cart).forEach(id => { if (!BY_ID[id] || stockOf(BY_ID[id]) <= 0) delete state.cart[id];
    else state.cart[id] = clampQty(state.cart[id], stockOf(BY_ID[id])); });
  if (settings.preferredArea) {
    const pref = AREAS.find(a => a.name === settings.preferredArea);
    if (pref) state.area = pref;
  }
  $("#vegOnly").checked = state.vegOnly;
  applySettings();
  save();
  const params = new URLSearchParams(location.search);
  const q = (params.get("q") || "").trim(), cat = params.get("cat") || "";
  if (q) { state.query = q; state.cat = "all"; $("#searchInput").value = q; }
  if (CATEGORIES.some(c => c.id === cat)) state.cat = cat;
  const hashView = (location.hash || "").replace("#", "");
  showView(q || cat ? "catalog" : HASH_VIEWS.includes(hashView) ? hashView : "home");
  window.addEventListener("hashchange", () => {
    const v = (location.hash || "").replace("#", "");
    if (HASH_VIEWS.includes(v) && v !== state.view) showView(v);
    else if (!v && state.view !== "home") showView("home");
  });
  checkSession();
})();
}

/* Scrolling fix: measure how much of the header scrolls away (everything
   above the category tabs) and the tab height, so only the tabs pin. */
(function () {
  if (typeof document === "undefined") return;
  var root = document.documentElement;
  function measure() {
    var head = document.querySelector(".header-in");
    var strip = document.getElementById("catStrip");
    if (head) root.style.setProperty("--header-hide", head.offsetHeight + "px");
    if (strip && strip.offsetHeight) root.style.setProperty("--cat-h", strip.offsetHeight + "px");
  }
  measure();
  window.addEventListener("resize", measure, { passive: true });
  window.addEventListener("orientationchange", function () { setTimeout(measure, 120); }, { passive: true });
  if (typeof ResizeObserver !== "undefined") {
    var ro = new ResizeObserver(measure);
    var h = document.querySelector(".header-in"), c = document.getElementById("catStrip");
    if (h) ro.observe(h); if (c) ro.observe(c);
  }
})();

/* PWA: installable app shell (offline fallback for static assets; API always network). */
if (typeof navigator !== "undefined" && "serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

/* Entry splash: own logo, ~1.2s, tap to skip, once per session, off for reduced motion. */
(function () {
  if (typeof document === "undefined") return; var splash = document.getElementById("splash"); if (!splash) return;
  var reduce = document.documentElement.dataset.reduceMotion === "true";
  var seen = false; try { seen = sessionStorage.getItem("d1_splash") === "1"; } catch (e) {}
  if (reduce || seen) { splash.remove(); return; }
  try { sessionStorage.setItem("d1_splash", "1"); } catch (e) {}
  document.body.classList.add("enter");
  var done = false;
  var hide = function () { if (done) return; done = true; splash.classList.add("hide"); setTimeout(function () { splash.remove(); }, 420); };
  splash.addEventListener("click", function () { try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {} hide(); });
  setTimeout(hide, 1450);
})();

/* ===== ScrollTide-inspired animations (original implementation, preview) ===== */
(function () {
  if (typeof document === "undefined") return;
  var reduce = function () {
    return document.documentElement.dataset.reduceMotion === "true" ||
      (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  };
  var fine = window.matchMedia && matchMedia("(hover:hover) and (pointer:fine)").matches;
  /* ico/esc live inside the browser-app block above; local copies here */
  var ico = function (n, cls) {
    return '<svg class="ico ' + (cls || "") + '" aria-hidden="true" focusable="false"><use href="#i-' + n + '"></use></svg>';
  };
  var esc = function (v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  /* --- offer ticker --- */
  var strip = document.querySelector(".live-strip");
  if (strip && !strip.querySelector(".ticker-track")) {
    var items = ["Cash on Delivery", "FIRST50 · ₹50 off ₹299+", "FREEDEL · Free delivery ₹99+"];
    strip.innerHTML = '<div class="ticker-track ticker-static">' +
      items.map(function (t) { return "<span>" + t + "</span>"; }).join("") + "</div>";
  }

  /* --- scroll reveal stagger --- */
  var io = ("IntersectionObserver" in window) ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }) : null;
  function tagReveal(root) {
    if (reduce() || !io) return;
    var els = (root || document).querySelectorAll(
      ".home-sec,.how,.settings-grid .card-box,.legal-view .card-box");
    var perParent = {};
    els.forEach(function (el) {
      if (el.classList.contains("reveal")) return;
      var key = el.parentElement ? (el.parentElement.id || el.parentElement.className) : "";
      perParent[key] = (perParent[key] || 0) + 1;
      el.style.setProperty("--rd", Math.min(perParent[key] - 1, 2) * 0.04 + "s");
      el.classList.add("reveal");
      var r = el.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) requestAnimationFrame(function () { el.classList.add("in"); });
      else io.observe(el);
    });
  }

  /* --- skeleton shimmer until photo loads --- */
  function tagImages(root) {
    (root || document).querySelectorAll(".p-tile img,.cat-card img,.fest-card img").forEach(function (img) {
      var box = img.closest(".p-tile,.cat-card,.fest-card"); if (!box || box.classList.contains("img-done")) return;
      var done = function () { box.classList.add("img-done"); };
      if (img.complete && img.naturalWidth) done();
      else { img.addEventListener("load", done, { once: true }); img.addEventListener("error", done, { once: true });
        setTimeout(done, 3500); }
    });
  }

  /* --- animated deal counters --- */
  function countUp(el, target, suffix) {
    if (reduce()) { el.textContent = target + suffix; return; }
    var t0 = null;
    function tick(ts) {
      if (!t0) t0 = ts;
      var k = Math.min((ts - t0) / 800, 1), ease = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(target * ease) + suffix;
      if (k < 1) requestAnimationFrame(tick);
      else el.classList.add("counted");
    }
    requestAnimationFrame(tick);
  }
  var counted = new WeakSet();
  function tagCounters(root) { return; /* declutter: % OFF shown instantly, no count-up pop */
    (root || document).querySelectorAll(".fest-off b").forEach(function (b) {
      if (counted.has(b)) return; counted.add(b);
      var m = b.textContent.match(/(\d+)%/); if (!m) return;
      var target = +m[1];
      if (!io || reduce()) return;
      var cio = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { countUp(b, target, "% OFF"); cio.disconnect(); } });
      }, { threshold: 0.4 });
      cio.observe(b);
    });
  }

  /* --- followspot category tabs --- */
  function moveSpot(btn) {
    var stripEl = document.getElementById("catStrip"); if (!stripEl) return;
    var spot = stripEl.querySelector(".cat-spot");
    if (!spot) { spot = document.createElement("span"); spot.className = "cat-spot"; spot.setAttribute("aria-hidden", "true");
      stripEl.prepend(spot); }
    if (!btn) { spot.style.opacity = "0"; return; }
    spot.style.width = btn.offsetWidth + "px";
    spot.style.transform = "translateX(" + btn.offsetLeft + "px)";
    spot.style.opacity = "1";
    /* declutter: spot glides only, no swing */
  }
  function spotToActive() {
    var stripEl = document.getElementById("catStrip"); if (!stripEl) return;
    moveSpot(stripEl.querySelector("button.active") || stripEl.querySelector("button"));
  }
  document.addEventListener("pointerover", function (e) {
    var b = e.target.closest && e.target.closest("#catStrip button");
    if (b && fine) moveSpot(b);
  }, { passive: true });
  document.addEventListener("focusin", function (e) {
    var b = e.target.closest && e.target.closest("#catStrip button"); if (b) moveSpot(b);
  });
  var catStripEl = document.getElementById("catStrip");
  if (catStripEl) catStripEl.addEventListener("pointerleave", spotToActive);

  /* --- magnetic buttons + card tilt (desktop fine pointer) --- */
  if (false && fine && !reduce()) { /* declutter: magnetic/tilt removed for smooth 60fps */
    document.addEventListener("pointermove", function (e) {
      var b = e.target.closest && e.target.closest(".btn,.cart-btn");
      document.querySelectorAll(".btn,.cart-btn").forEach(function (x) {
        if (x !== b) { x.style.removeProperty("--mx"); x.style.removeProperty("--my"); } });
      if (b) { var r = b.getBoundingClientRect();
        b.style.setProperty("--mx", ((e.clientX - r.left) / r.width - .5) * 7 + "px");
        b.style.setProperty("--my", ((e.clientY - r.top) / r.height - .5) * 5 + "px"); }
      var card = e.target.closest && e.target.closest(".fest-card,.hero,.cat-card");
      document.querySelectorAll(".tilting").forEach(function (x) {
        if (x !== card) { x.classList.remove("tilting"); x.style.transform = ""; } });
      if (card && !card.classList.contains("reveal") || card && card.classList.contains("in")) {
        var cr = card.getBoundingClientRect();
        var rx = ((e.clientY - cr.top) / cr.height - .5) * -4;
        var ry = ((e.clientX - cr.left) / cr.width - .5) * 5;
        card.classList.add("tilting");
        card.style.transform = "perspective(700px) rotateX(" + rx + "deg) rotateY(" + ry + "deg) translateY(-3px)";
      }
    }, { passive: true });
  }

  /* --- hero parallax (subtle) --- */
  var ticking = false;
  function parallax() {
    ticking = false;
    if (reduce()) return;
    document.querySelectorAll(".hero-img").forEach(function (img) {
      var r = img.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      var k = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
      img.style.transform = "translateY(" + (k * -14) + "px) scale(1.06)";
    });
  }
  /* declutter: hero parallax removed (scroll jank); refresh() no longer calls it */

  /* --- page transitions --- */
  var lastView = document.body.dataset.view;
  new MutationObserver(function () {
    var v = document.body.dataset.view;
    if (v === lastView) return; lastView = v;
    var el = document.getElementById("view-" + v);
    if (el && !reduce()) { el.classList.remove("view-in"); void el.offsetWidth; el.classList.add("view-in"); }
    refresh();
  }).observe(document.body, { attributes: true, attributeFilter: ["data-view"] });

  /* --- re-tag after re-renders (rails/cart/catalog) --- */
  var queued = false;
  function refresh() {
    if (queued) return; queued = true;
    requestAnimationFrame(function () {
      queued = false; tagReveal(); tagImages(); spotToActive();
    });
  }
  new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) if (muts[i].addedNodes.length) { refresh(); break; }
  }).observe(document.getElementById("main") || document.body, { childList: true, subtree: true });

  window.addEventListener("resize", spotToActive, { passive: true });
  refresh();
  setTimeout(spotToActive, 350);
})();

/* ===== v0.7.21 navigation styles (preview, reel-inspired, original) =====
   Morphing mega menu, Dynamic-Island pill on scroll, scroll-spy tabs,
   morphing dock indicator re-measure. No libraries; existing handlers
   (data-goto-cat / data-nav) do the actual navigation. */
(function () {
  if (typeof document === "undefined") return;
  var menu = document.getElementById("megaMenu");
  var grid = document.getElementById("megaGrid");
  var btns = [document.getElementById("megaBtn"), document.getElementById("islandCatBtn")]
    .filter(Boolean);
  if (!menu || !grid || !btns.length) return;
  var fine = window.matchMedia && matchMedia("(hover:hover) and (pointer:fine)").matches;
  /* ico/esc live inside the browser-app block above; local copies here */
  var ico = function (n, cls) {
    return '<svg class="ico ' + (cls || "") + '" aria-hidden="true" focusable="false"><use href="#i-' + n + '"></use></svg>';
  };
  var esc = function (v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var desktop = function () { return window.innerWidth >= 769; };

  /* mega menu content from the real catalogue */
  var total = (typeof PRODUCTS !== "undefined") ? PRODUCTS.length : 0;
  grid.innerHTML = CATEGORIES.map(function (c) {
    var n = PRODUCTS.filter(function (p) { return p.cat === c.id; }).length;
    return '<button class="mega-card" data-goto-cat="' + c.id + '">' +
      '<span class="mega-ico" aria-hidden="true">' + ico(c.icon, "ico-lg") + "</span>" +
      "<span><strong>" + esc(c.name) + "</strong><small>" + n + " items</small></span></button>";
  }).join("") +
    '<button class="mega-card mega-all" data-goto-cat="all"><span>' +
    "<strong>See everything</strong><small>All " + total + " products</small></span></button>";

  var open = false, closeTimer = null, lastBtn = btns[0];
  function setExpanded(v) {
    btns.forEach(function (b) { b.setAttribute("aria-expanded", v ? "true" : "false"); });
  }
  function openMenu(btn) {
    if (!desktop()) return;
    clearTimeout(closeTimer);
    if (btn) lastBtn = btn;
    if (open) return;
    open = true; setExpanded(true);
    menu.hidden = false;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { if (open) menu.classList.add("open"); });
    });
  }
  function closeMenu() {
    clearTimeout(closeTimer);
    if (!open) return;
    open = false; setExpanded(false);
    menu.classList.remove("open");
    var reduce = document.documentElement.dataset.reduceMotion === "true";
    setTimeout(function () { if (!open) menu.hidden = true; }, reduce ? 0 : 430);
  }
  function scheduleClose() {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(closeMenu, 260);
  }
  btns.forEach(function (b) {
    b.addEventListener("click", function () { open ? closeMenu() : openMenu(b); });
    if (fine) {
      b.addEventListener("pointerenter", function () { openMenu(b); });
      b.addEventListener("pointerleave", scheduleClose);
    }
  });
  if (fine) {
    menu.addEventListener("pointerenter", function () { clearTimeout(closeTimer); });
    menu.addEventListener("pointerleave", scheduleClose);
  }
  document.getElementById("megaClose").addEventListener("click", function () {
    closeMenu(); lastBtn.focus();
  });
  menu.addEventListener("click", function (e) {
    if (e.target.closest("[data-goto-cat]")) closeMenu();
  });
  document.addEventListener("click", function (e) {
    if (open && !menu.contains(e.target) &&
        !btns.some(function (b) { return b.contains(e.target); })) closeMenu();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && open) { closeMenu(); lastBtn.focus(); }
  });
  document.addEventListener("focusout", function (e) {
    if (!open) return;
    var to = e.relatedTarget;
    if (to && (menu.contains(to) || btns.some(function (b) { return b.contains(to); }))) return;
    if (!to) return; /* focus left the page; keep state until next interaction */
    closeMenu();
  });
  window.addEventListener("resize", function () { if (!desktop()) closeMenu(); },
    { passive: true });

  /* Dynamic Island pill: appears after scrolling past the header (desktop) */
  var islandText = document.getElementById("islandCartText");
  var cartText = document.getElementById("cartBtnText");
  function syncIslandCart() {
    if (islandText && cartText) islandText.textContent = cartText.textContent;
  }
  syncIslandCart();
  if (cartText && "MutationObserver" in window)
    new MutationObserver(syncIslandCart).observe(cartText,
      { childList: true, characterData: true, subtree: true });
  var ticking = false;
  function islandScroll() {
    ticking = false;
    var y = window.scrollY || 0;
    if (desktop() && y > 420) document.body.classList.add("island-on");
    else if (y < 340 || !desktop()) document.body.classList.remove("island-on");
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; requestAnimationFrame(islandScroll); }
  }, { passive: true });
  islandScroll();

  /* scroll-spy: highlight the category tab for the home section in view */
  var spyMap = [
    ["#recentSection", "all"], ["#bestHeading", "all"], ["#dealHeading", "all"],
    ["#newHeading", "drinks"], ["#freshHeading", "fruits-veg"],
    ["#snackHeading", "snacks"], ["#drinkHeading", "drinks"],
    ["#dairyHeading", "dairy-bakery"], ["#stapleHeading", "staples"],
    ["#homeBeautyHeading", "household"]
  ];
  var spyCat = null;
  function applySpy() {
    var strip = document.getElementById("catStrip"); if (!strip) return;
    strip.querySelectorAll("button.spy").forEach(function (b) {
      b.classList.remove("spy"); b.removeAttribute("aria-current");
    });
    if (!spyCat || document.body.dataset.view !== "home") return;
    var btn = strip.querySelector('button[data-goto-cat="' + spyCat + '"]');
    if (!btn) return;
    btn.classList.add("spy");
    btn.setAttribute("aria-current", "true");
    var left = btn.offsetLeft, right = left + btn.offsetWidth;
    if (left < strip.scrollLeft + 8 || right > strip.scrollLeft + strip.clientWidth - 8)
      strip.scrollTo({ left: Math.max(0, left - 16), behavior: "auto" });
  }
  /* deterministic scroll-spy: section whose top last passed the tab bar */
  var spySecs = spyMap.map(function (pair) {
    var el = document.querySelector(pair[0]); if (!el) return null;
    var sec = el.closest("section") || el;
    sec.dataset.spyCat = pair[1];
    return sec;
  }).filter(Boolean);
  var spyTick = false;
  function spyScroll() {
    spyTick = false;
    if (document.body.dataset.view !== "home") { if (spyCat) { spyCat = null; applySpy(); } return; }
    var line = window.scrollY + 180, current = null;
    spySecs.forEach(function (sec) { var top = sec.getBoundingClientRect().top + window.scrollY; if (top <= line) current = sec.dataset.spyCat; });
    if (current !== spyCat) { spyCat = current; applySpy(); }
  }
  window.addEventListener("scroll", function () {
    if (!spyTick) { spyTick = true; requestAnimationFrame(spyScroll); }
  }, { passive: true });
  var stripEl2 = document.getElementById("catStrip");
  if (stripEl2) new MutationObserver(function () { applySpy(); })
    .observe(stripEl2, { childList: true });
  new MutationObserver(function () {
    if (document.body.dataset.view !== "home") {
      spyCat = null; applySpy();
      var st = document.getElementById("catStrip"); if (st) st.scrollLeft = 0;
    } else spyScroll();
  }).observe(document.body, { attributes: true, attributeFilter: ["data-view"] });
  spyScroll();

  /* morphing dock: sliding indicator follows the expanding active tab */
  var dock = document.querySelector(".bottom-nav.dock");
  function moveDockIndicator() {
    if (!dock) return;
    var btn = dock.querySelector("button.active");
    dock.classList.toggle("no-active", !btn);
    if (!btn) return;
    dock.style.setProperty("--dock-ind-x", btn.offsetLeft + "px");
    dock.style.setProperty("--dock-ind-w", btn.offsetWidth + "px");
  }
  if (dock) {
    dock.addEventListener("transitionend", function (e) {
      if (e.propertyName === "flex-grow") moveDockIndicator();
    });
    dock.addEventListener("click", function () {
      [120, 300, 460].forEach(function (ms) { setTimeout(moveDockIndicator, ms); });
    });
    window.addEventListener("resize", moveDockIndicator, { passive: true });
  }
})();
