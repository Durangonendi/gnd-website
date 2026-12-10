// Vercel serverless function - serves pazar.html but with per-listing
// Open Graph / Twitter meta tags injected server-side, so link previews on
// WhatsApp/Facebook/etc and search engine crawlers see the actual listing
// title/description/photo instead of the generic page shell.

import fs from "fs";
import path from "path";

const SUPABASE_URL = "https://ffqjotevmozjidhhjsqy.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmcWpvdGV2bW96amlkaGhqc3F5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI2NzgwMzYsImV4cCI6MjA5ODI1NDAzNn0.tQ1SjyCnmSKqwrpQRQ177DR88XREG7QCwZ74gkAgCXs";

const FALLBACK_IMAGE = "https://gndmachinery.com/assets/logo-header.png";

function escapeAttr(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function cleanDescription(raw) {
  let text = raw || "";
  text = text.replace(/^\[img:[^\]]+\]\s*/, "");
  const langMatch = text.match(/^\[TR\]([\s\S]*?)\[EN\]([\s\S]*)$/);
  if (langMatch) text = langMatch[1];
  text = text.replace(/\n+/g, " · ").trim();
  return text.length > 200 ? text.slice(0, 200).trim() + "…" : text;
}

async function fetchListing(id) {
  const url =
    SUPABASE_URL +
    "/rest/v1/market_requests?id=eq." +
    encodeURIComponent(id) +
    "&onay_durumu=eq.yayinda&select=id,baslik,aciklama,foto_urls,fiyat,durum_bilgisi,kategori,islem_turu,model_yili";
  const res = await fetch(url, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY },
  });
  if (!res.ok) return null;
  const rows = await res.json();
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

export default async function handler(req, res) {
  const id = typeof req.query.id === "string" ? req.query.id : null;
  const filePath = path.join(process.cwd(), "pazar-template.html");
  let html = fs.readFileSync(filePath, "utf8");

  let ogTitle = "İş Makinesi ve Yedek Parça Alım Satım İlanları — GND Makine Pazarı";
  let ogDescription =
    "Satılık sıfır ve ikinci el iş makineleri, ataşman ve yedek parça ilanları. Ücretsiz ilan verin, alım talebi oluşturun — GND Makine Pazarı.";
  let ogImage = FALLBACK_IMAGE;
  const pageUrl = "https://gndmachinery.com/pazar.html" + (id ? "?id=" + encodeURIComponent(id) : "");

  let listingFound = null;
  let lookupOk = false;

  if (id) {
    try {
      const listing = await fetchListing(id);
      lookupOk = true;
      if (listing) {
        listingFound = listing;
        ogTitle = listing.baslik + (listing.islem_turu === "satis" ? " — Satılık" : " — Alım Talebi") + " | GND Makine Pazarı";
        const desc = cleanDescription(listing.aciklama);
        ogDescription = [listing.durum_bilgisi, listing.fiyat, desc].filter(Boolean).join(" · ") || ogDescription;
        if (listing.foto_urls && listing.foto_urls.length) ogImage = listing.foto_urls[0];
      }
    } catch (e) {
      // fall through to generic tags on any error
    }
  }

  // Unknown/unpublished ids must not be indexed; a failed lookup (outage) is left alone.
  let robotsTag = "";
  if (id && lookupOk && !listingFound) robotsTag = '<meta name="robots" content="noindex, follow">\n';

  let jsonLd = "";
  if (listingFound && listingFound.islem_turu === "satis") {
    const ld = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: listingFound.baslik,
      description: ogDescription,
      image: ogImage,
      url: pageUrl,
      category: listingFound.kategori === "parca" ? "Yedek Parça" : listingFound.kategori === "atasman" ? "Ataşman" : "İş Makinesi",
    };
    const durum = (listingFound.durum_bilgisi || "").toLocaleLowerCase("tr");
    let condition = null;
    if (durum.indexOf("sıfır") !== -1) condition = "https://schema.org/NewCondition";
    else if (durum.indexOf("ikinci") !== -1 || durum.indexOf("2.") !== -1 || durum.indexOf("çıkma") !== -1) condition = "https://schema.org/UsedCondition";
    const pm = String(listingFound.fiyat || "").match(/(\d[\d.,\s]*)\s*(TL|₺|USD|\$|EUR|€)/i);
    if (pm) {
      const num = pm[1].replace(/[\s.]/g, "").replace(",", ".");
      const cur = /TL|₺/i.test(pm[2]) ? "TRY" : /USD|\$/i.test(pm[2]) ? "USD" : "EUR";
      if (num && !isNaN(Number(num))) {
        ld.offers = { "@type": "Offer", price: num, priceCurrency: cur, availability: "https://schema.org/InStock", url: pageUrl };
        if (condition) ld.offers.itemCondition = condition;
      }
    }
    jsonLd = '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, "\\u003c") + "</script>\n";
  }

  // Generic FAQ schema for the hub page (not per-listing) targeting international-buyer intent
  if (!id) {
    const faq = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Yurt dışından alım yapabilir miyim?",
          acceptedAnswer: { "@type": "Answer", text: "Evet. GND Makine Pazarı dünyanın her yerinden alıcılarla çalışır. Makine, hedef ülke ve zamanlama bilgisini WhatsApp'tan iletin, tedarik, evrak ve lojistik sürecinde yanınızda olalım." },
        },
        {
          "@type": "Question",
          name: "İhracat ve kargo sürecini GND mi yönetiyor?",
          acceptedAnswer: { "@type": "Answer", text: "Anlaşma sağlandıktan sonra lojistik süreçte (ihracat evrakları, nakliye firmasıyla koordinasyon dahil) GND yanınızda olur. Kargo ve ihracat şartları her işlem için ayrıca belirlenir." },
        },
        {
          "@type": "Question",
          name: "İlan vermek ücretli mi?",
          acceptedAnswer: { "@type": "Answer", text: "Hayır, ilan/talep oluşturmak tamamen ücretsizdir — yerli ya da yabancı fark etmez. Satış gerçekleşirse komisyon, satılan ürüne göre belirlenir ve işlem öncesi taraflara bildirilir." },
        },
      ],
    };
    jsonLd += '<script type="application/ld+json">' + JSON.stringify(faq).replace(/</g, "\\u003c") + "</script>\n";
  }

  const metaTags =
    robotsTag +
    jsonLd +
    '<meta property="og:type" content="website">\n' +
    '<meta property="og:url" content="' + escapeAttr(pageUrl) + '">\n' +
    '<meta property="og:title" content="' + escapeAttr(ogTitle) + '">\n' +
    '<meta property="og:description" content="' + escapeAttr(ogDescription) + '">\n' +
    '<meta property="og:image" content="' + escapeAttr(ogImage) + '">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<meta name="twitter:title" content="' + escapeAttr(ogTitle) + '">\n' +
    '<meta name="twitter:description" content="' + escapeAttr(ogDescription) + '">\n' +
    '<meta name="twitter:image" content="' + escapeAttr(ogImage) + '">\n';

  html = html.replace(
    /<meta name="description"[^>]*>/,
    '<meta name="description" content="' + escapeAttr(ogDescription) + '">\n' + metaTags
  );
  html = html.replace(/<title[^>]*>[^<]*<\/title>/, "<title>" + escapeAttr(ogTitle) + "</title>");
  html = html.replace(/<link rel="canonical"[^>]*>/, '<link rel="canonical" href="' + escapeAttr(pageUrl) + '">');

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
  res.status(200).send(html);
}
