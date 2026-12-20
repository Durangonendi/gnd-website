// Vercel serverless function - serves parca.html but with per-part Open Graph /
// Twitter meta tags + JSON-LD injected server-side, so search engine crawlers
// and link previews see the actual part title/description instead of the
// generic page shell. Mirrors api/pazar-meta.js.

import fs from "fs";
import path from "path";

const SUPABASE_URL = "https://ffqjotevmozjidhhjsqy.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmcWpvdGV2bW96amlkaGhqc3F5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI2NzgwMzYsImV4cCI6MjA5ODI1NDAzNn0.tQ1SjyCnmSKqwrpQRQ177DR88XREG7QCwZ74gkAgCXs";

const FALLBACK_IMAGE = "https://gndmachinery.com/assets/logo-header.png";

function escapeAttr(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function fetchPart(no) {
  const url =
    SUPABASE_URL +
    "/rest/v1/gnd_parts?oem_no=ilike." +
    encodeURIComponent(no) +
    "&aktif=eq.true&select=oem_no,alt_no,ad_tr,ad_en,marka,model,motor_modeli,kategori,aciklama,gorsel_url,son_guncelleme,dogrulama_durumu&limit=1";
  const res = await fetch(url, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY },
  });
  if (!res.ok) return null;
  const rows = await res.json();
  if (Array.isArray(rows) && rows.length) return rows[0];

  // birebir eşleşme yoksa alt_no (muadil numara) dizisinde ara
  const url2 =
    SUPABASE_URL +
    "/rest/v1/gnd_parts?alt_no=cs.%7B" +
    encodeURIComponent(no) +
    "%7D&aktif=eq.true&select=oem_no,alt_no,ad_tr,ad_en,marka,model,motor_modeli,kategori,aciklama,gorsel_url,son_guncelleme,dogrulama_durumu&limit=1";
  const res2 = await fetch(url2, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY },
  });
  if (!res2.ok) return null;
  const rows2 = await res2.json();
  return Array.isArray(rows2) && rows2.length ? rows2[0] : null;
}

export default async function handler(req, res) {
  const no = typeof req.query.no === "string" ? req.query.no : null;
  const filePath = path.join(process.cwd(), "parca-template.html");
  let html = fs.readFileSync(filePath, "utf8");

  let ogTitle = "Yedek Parça Sorgulama — GND Parts";
  let ogDescription = "OEM veya muadil parça numarası, marka, model ya da parça adıyla iş makinesi yedek parça sorgulayın. Ücretsiz, üyeliksiz.";
  let ogImage = FALLBACK_IMAGE;
  let pageUrl = "https://gndmachinery.com/parca.html";

  let partFound = null;
  let lookupOk = false;

  if (no) {
    try {
      const part = await fetchPart(no);
      lookupOk = true;
      if (part) {
        partFound = part;
        pageUrl = "https://gndmachinery.com/parca/" + encodeURIComponent(part.oem_no);
        const title = part.ad_tr || part.ad_en || part.oem_no;
        ogTitle = title + " — " + part.oem_no + " | GND Parts";
        ogDescription = [part.marka, part.model, part.motor_modeli, "OEM: " + part.oem_no].filter(Boolean).join(" · ");
        if (part.gorsel_url) ogImage = part.gorsel_url;
      }
    } catch (e) {
      // outage: generic tags
    }
  }

  let robotsTag = "";
  if (no && lookupOk && !partFound) robotsTag = '<meta name="robots" content="noindex, follow">\n';

  let jsonLd = "";
  if (partFound) {
    const ld = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: partFound.ad_tr || partFound.ad_en || partFound.oem_no,
      description: ogDescription,
      image: ogImage,
      url: pageUrl,
      sku: partFound.oem_no,
      brand: partFound.marka ? { "@type": "Brand", name: partFound.marka } : undefined,
    };
    jsonLd = '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, "\\u003c") + "</script>\n";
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
