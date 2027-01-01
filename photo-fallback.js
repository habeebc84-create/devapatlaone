// Photo fallback: local assets/ photos are preferred. If a local photo file is
// missing (e.g. GitHub text-only snapshot, binaries pending manual upload),
// fall back to the same Pexels sample photo on the Pexels CDN (IDs from
// docs/IMAGE-CREDITS.md), then to an icon tile. No error loops.
"use strict";
const PHOTO_FALLBACK = {
 "assets/categories/breakfast.jpg": "https://images.pexels.com/photos/7935284/pexels-photo-7935284.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/categories/dairy-bakery.jpg": "https://images.pexels.com/photos/37377279/pexels-photo-37377279.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/categories/drinks.jpg": "https://images.pexels.com/photos/31823001/pexels-photo-31823001.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/categories/fruits-veg.jpg": "https://images.pexels.com/photos/36836682/pexels-photo-36836682.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/categories/hero-fruit.jpg": "https://images.pexels.com/photos/6707510/pexels-photo-6707510.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/categories/hero-grocery.jpg": "https://images.pexels.com/photos/6591162/pexels-photo-6591162.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/categories/hero-veg.jpg": "https://images.pexels.com/photos/7879978/pexels-photo-7879978.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/categories/household.jpg": "https://images.pexels.com/photos/10566509/pexels-photo-10566509.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/categories/personal-care.jpg": "https://images.pexels.com/photos/7173554/pexels-photo-7173554.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/categories/snacks.jpg": "https://images.pexels.com/photos/9069287/pexels-photo-9069287.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/categories/staples.jpg": "https://images.pexels.com/photos/1686423/pexels-photo-1686423.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/banana-chips.jpg": "https://images.pexels.com/photos/9832651/pexels-photo-9832651.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/body-lotion.jpg": "https://images.pexels.com/photos/11159164/pexels-photo-11159164.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/brown-eggs-farm.jpg": "https://images.pexels.com/photos/5952093/pexels-photo-5952093.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/coconut-cookies.jpg": "https://images.pexels.com/photos/11154963/pexels-photo-11154963.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/cold-coffee-bottle.jpg": "https://images.pexels.com/photos/27548785/pexels-photo-27548785.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/cornflakes-honey.jpg": "https://images.pexels.com/photos/17997905/pexels-photo-17997905.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/cotton-pads.jpg": "https://images.pexels.com/photos/6690191/pexels-photo-6690191.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/crisp-onion.jpg": "https://images.pexels.com/photos/35699716/pexels-photo-35699716.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/dark-chocolate-bar.jpg": "https://images.pexels.com/photos/7538069/pexels-photo-7538069.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/dishwash-gel.jpg": "https://images.pexels.com/photos/10573233/pexels-photo-10573233.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/farm-fresh-tomato.jpg": "https://images.pexels.com/photos/5692411/pexels-photo-5692411.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/farm-paneer.jpg": "https://images.pexels.com/photos/30858402/pexels-photo-30858402.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/farm-potato.jpg": "https://images.pexels.com/photos/17406378/pexels-photo-17406378.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/filter-coffee-powder.jpg": "https://images.pexels.com/photos/8951596/pexels-photo-8951596.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/floor-cleaner.jpg": "https://images.pexels.com/photos/6196567/pexels-photo-6196567.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/fresh-coriander-bunch.jpg": "https://images.pexels.com/photos/10434722/pexels-photo-10434722.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/frozen-green-peas.jpg": "https://images.pexels.com/photos/14077880/pexels-photo-14077880.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/garbage-bags-medium.jpg": "https://images.pexels.com/photos/7475735/pexels-photo-7475735.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/green-chilli.jpg": "https://images.pexels.com/photos/35660514/pexels-photo-35660514.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/groundnut-oil.jpg": "https://images.pexels.com/photos/9005933/pexels-photo-9005933.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/hand-wash-refill.jpg": "https://images.pexels.com/photos/4008464/pexels-photo-4008464.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/herbal-shampoo.jpg": "https://images.pexels.com/photos/5241032/pexels-photo-5241032.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/idli-rice-batter.jpg": "https://images.pexels.com/photos/4331489/pexels-photo-4331489.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/instant-noodle-cup.jpg": "https://images.pexels.com/photos/30506291/pexels-photo-30506291.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/instant-poha-mix.jpg": "https://images.pexels.com/photos/36715858/pexels-photo-36715858.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/instant-upma-mix.jpg": "https://images.pexels.com/photos/19827436/pexels-photo-19827436.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/kitchen-tissue-roll.jpg": "https://images.pexels.com/photos/3958212/pexels-photo-3958212.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/ladies-finger.jpg": "https://images.pexels.com/photos/33778446/pexels-photo-33778446.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/laundry-detergent.jpg": "https://images.pexels.com/photos/5591576/pexels-photo-5591576.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/mango-juice.jpg": "https://images.pexels.com/photos/16724961/pexels-photo-16724961.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/masala-potato-chips.jpg": "https://images.pexels.com/photos/36673642/pexels-photo-36673642.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/masala-tea-leaves.jpg": "https://images.pexels.com/photos/18785044/pexels-photo-18785044.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/matchbox-pack.jpg": "https://images.pexels.com/photos/16658520/pexels-photo-16658520.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/milk-rusk-pack.jpg": "https://images.pexels.com/photos/16942968/pexels-photo-16942968.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/mineral-water.jpg": "https://images.pexels.com/photos/7880128/pexels-photo-7880128.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/mixed-fruit-jam.jpg": "https://images.pexels.com/photos/26727860/pexels-photo-26727860.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/mosquito-coil-pack.jpg": "https://images.pexels.com/photos/35523934/pexels-photo-35523934.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/mozzarella-cheese-slice.jpg": "https://images.pexels.com/photos/6660052/pexels-photo-6660052.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/neem-face-wash.jpg": "https://images.pexels.com/photos/5240358/pexels-photo-5240358.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/orange-juice.jpg": "https://images.pexels.com/photos/6414117/pexels-photo-6414117.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/peanut-butter-crunchy.jpg": "https://images.pexels.com/photos/5149346/pexels-photo-5149346.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/peanut-chikki.jpg": "https://images.pexels.com/photos/3752065/pexels-photo-3752065.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/raw-peanuts.jpg": "https://images.pexels.com/photos/38221859/pexels-photo-38221859.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/red-chilli-powder.jpg": "https://images.pexels.com/photos/33440714/pexels-photo-33440714.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/roasted-makhana.jpg": "https://images.pexels.com/photos/40143319/pexels-photo-40143319.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/rock-salt.jpg": "https://images.pexels.com/photos/4475232/pexels-photo-4475232.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/rolled-oats.jpg": "https://images.pexels.com/photos/7167853/pexels-photo-7167853.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/salted-butter.jpg": "https://images.pexels.com/photos/4975471/pexels-photo-4975471.png?auto=compress&cs=tinysrgb&w=800",
 "assets/products/salted-cashews.jpg": "https://images.pexels.com/photos/5472144/pexels-photo-5472144.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/sandal-soap-bar.jpg": "https://images.pexels.com/photos/6187540/pexels-photo-6187540.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/scrub-pad-combo.jpg": "https://images.pexels.com/photos/4440528/pexels-photo-4440528.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/sona-masoori-rice.jpg": "https://images.pexels.com/photos/31555432/pexels-photo-31555432.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/sparkling-lemon-soda.jpg": "https://images.pexels.com/photos/10066728/pexels-photo-10066728.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/spicy-mixture.jpg": "https://images.pexels.com/photos/29884690/pexels-photo-29884690.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/sunscreen-spf-50.jpg": "https://images.pexels.com/photos/5202458/pexels-photo-5202458.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/sweet-lassi-bottle.jpg": "https://images.pexels.com/photos/4475024/pexels-photo-4475024.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/sweet-mango-seasonal.jpg": "https://images.pexels.com/photos/32486623/pexels-photo-32486623.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/tender-coconut-water.jpg": "https://images.pexels.com/photos/16077079/pexels-photo-16077079.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/tender-coconut.jpg": "https://images.pexels.com/photos/35296318/pexels-photo-35296318.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/thick-curd-cup.jpg": "https://images.pexels.com/photos/6823370/pexels-photo-6823370.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/toilet-cleaner.jpg": "https://images.pexels.com/photos/4239040/pexels-photo-4239040.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/toor-dal.jpg": "https://images.pexels.com/photos/17200447/pexels-photo-17200447.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/toothpaste-mint.jpg": "https://images.pexels.com/photos/27176876/pexels-photo-27176876.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/turmeric-powder.jpg": "https://images.pexels.com/photos/15623115/pexels-photo-15623115.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/village-banana-robusta.jpg": "https://images.pexels.com/photos/20795972/pexels-photo-20795972.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/village-fresh-milk.jpg": "https://images.pexels.com/photos/5946724/pexels-photo-5946724.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/whole-wheat-atta.jpg": "https://images.pexels.com/photos/12861581/pexels-photo-12861581.jpeg?auto=compress&cs=tinysrgb&w=800",
 "assets/products/whole-wheat-bread.jpg": "https://images.pexels.com/photos/30665938/pexels-photo-30665938.jpeg?auto=compress&cs=tinysrgb&w=800"
};
/* Live host: binary photos are not in the GitHub snapshot yet, so the
   Pexels CDN copy is PRIMARY there (no local 404 flash). Local dev keeps
   local files first. Sized params keep live images fast. */
const PHOTO_LIVE_HOST = typeof location !== "undefined" &&
  !["localhost", "127.0.0.1", ""].includes(location.hostname);
function photoSrc(path) {
  const fb = PHOTO_FALLBACK[path];
  if (!fb || !PHOTO_LIVE_HOST) return path;
  return path.includes("hero-") ? fb : fb.replace("w=800", "w=600");
}
function photoFallback(img) {
  if (!img || img.dataset.fbStage === "done") return;
  const key = (img.getAttribute("src") || "").replace(/^\.?\//, "").split("?")[0];
  const fb = PHOTO_FALLBACK[key];
  if (fb && img.dataset.fbStage !== "cdn") { img.dataset.fbStage = "cdn"; img.src = fb; return; }
  img.dataset.fbStage = "done";
  const icon = img.dataset.icon;
  if (icon) { const s = document.createElement("span"); s.className = img.className + " img-fallback"; s.setAttribute("aria-hidden","true"); if (/^[a-z-]+$/.test(icon)) { s.innerHTML = '<svg class="ico ico-xl" aria-hidden="true"><use href="#i-' + icon + '"></use></svg>'; } else s.textContent = icon; img.replaceWith(s); }
  else img.style.display = "none";
}
if (typeof window !== "undefined") window.photoFallback = photoFallback;
if (typeof document !== "undefined") document.addEventListener("error", (e) => { if (e.target && e.target.tagName === "IMG") photoFallback(e.target); }, true);
if (typeof document !== "undefined" && PHOTO_LIVE_HOST) {
  const swap = root => root.querySelectorAll && root.querySelectorAll("img[src^='assets/']").forEach(img => {
    const key = img.getAttribute("src").split("?")[0];
    if (PHOTO_FALLBACK[key]) img.src = photoSrc(key);
  });
  const obs = new MutationObserver(muts => muts.forEach(m =>
    m.addedNodes.forEach(n => { if (n.nodeType === 1) swap(n.parentNode || n); })));
  obs.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", () => { swap(document); obs.disconnect(); });
}
if (typeof module !== "undefined") module.exports = { PHOTO_FALLBACK, photoSrc };
