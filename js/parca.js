(function () {
  "use strict";

  var WA_NUMBER = "905550708034";

  var TXT = {
    searching: { tr: "Aranıyor...", en: "Searching..." },
    typeMore: { tr: "Aramak için en az 2 karakter yazın.", en: "Type at least 2 characters to search." },
    noResults: { tr: "Sonuç bulunamadı. Stok ve fiyat için WhatsApp'tan sorabilirsiniz.", en: "No results found. You can ask on WhatsApp for stock and price." },
    notFound: { tr: "Bu parça numarası kataloğumuzda bulunamadı. Stok ve fiyat için WhatsApp'tan sorabilirsiniz.", en: "This part number was not found in our catalog. You can ask on WhatsApp for stock and price." },
    askWa: { tr: "WhatsApp'tan Sor →", en: "Ask on WhatsApp →" },
    resultsFor: { tr: "sonuç bulundu: ", en: "results found: " },
    oemNo: { tr: "OEM Parça No", en: "OEM Part No" },
    altNo: { tr: "Muadil Numaralar", en: "Cross-Reference Numbers" },
    brand: { tr: "Marka", en: "Brand" },
    model: { tr: "Model", en: "Model" },
    engine: { tr: "Motor Modeli", en: "Engine Model" },
    category: { tr: "Kategori", en: "Category" },
    seriUyum: { tr: "Seri No Uyumu", en: "Serial Number Compatibility" },
    source: { tr: "Veri Kaynağı", en: "Data Source" },
    license: { tr: "Lisans", en: "License" },
    updated: { tr: "Son Güncelleme", en: "Last Updated" },
    verified: { tr: "Doğrulanmış", en: "Verified" },
    unverified: { tr: "Doğrulanmamış — sipariş öncesi uyumluluğu teyit edin", en: "Unverified — confirm fitment before ordering" },
    stockNote: { tr: "Stok ve fiyat için teklif isteyin.", en: "Request a quote for stock and price." },
    btnQuote: { tr: "Fiyat ve Stok Sorgula →", en: "Check Price & Stock →" },
    btnWa: { tr: "WhatsApp ile Teklif Al →", en: "Get a Quote on WhatsApp →" },
    btnHaveIt: { tr: "Bu Parça Elimde Var – İlan Ver →", en: "I Have This Part – List It →" },
    btnWant: { tr: "Bu Parçayı Arıyorum – Alım Talebi Oluştur →", en: "I'm Looking for This Part – Create a Request →" },
    crossRefs: { tr: "Muadil Parçalar", en: "Equivalent Parts" },
    disclaimer: { tr: "Parça uyumlulukları bağlayıcı değildir, sipariş öncesinde makinenizin şasi/seri numarasıyla ayrıca doğrulanmalıdır.", en: "Part compatibility is not binding and must be separately verified against your machine's chassis/serial number before ordering." },
  };

  function getLang() {
    var stored = localStorage.getItem("gnd-site-lang");
    return stored === "tr" || stored === "en" ? stored : "tr";
  }

  function t(key) {
    var lang = getLang();
    return (TXT[key] && TXT[key][lang]) || (TXT[key] && TXT[key].tr) || "";
  }

  function esc(s) {
    var d = document.createElement("div");
    d.textContent = s == null ? "" : String(s);
    return d.innerHTML;
  }

  function normalize(s) {
    return String(s || "").toLocaleLowerCase("tr").replace(/[\s\-_.]/g, "");
  }

  function logSearch(query, found) {
    try {
      window.gndSupabase.from("gnd_part_searches").insert({ query: String(query).slice(0, 200), found: !!found }).then(function () {}, function () {});
    } catch (e) {}
  }

  function waLink(text) {
    return "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(text);
  }

  function partTitle(p) {
    var lang = getLang();
    return (lang === "en" ? (p.ad_en || p.ad_tr) : p.ad_tr) || p.oem_no;
  }

  function renderAltChips(altNo) {
    if (!altNo || !altNo.length) return "";
    return (
      '<div class="parca-row"><b>' + t("crossRefs") + ":</b> " +
      altNo.map(function (n) {
        return '<a class="parca-chip" href="/parca/' + encodeURIComponent(n) + '">' + esc(n) + "</a>";
      }).join(" ") +
      "</div>"
    );
  }

  function renderDetail(p) {
    var root = document.getElementById("parcaRoot");
    var title = partTitle(p);
    document.title = title + " | GND Parts";
    var meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", title + " — " + (p.marka || "") + " " + (p.model || ""));

    var verifBadge = p.dogrulama_durumu === "dogrulanmis"
      ? '<span class="admin-badge live">' + t("verified") + "</span>"
      : '<span class="admin-badge pending">' + t("unverified") + "</span>";

    var waQuoteText = (getLang() === "tr" ? "Merhaba, " + p.oem_no + " numaralı parça için fiyat ve stok bilgisi almak istiyorum." : "Hi, I'd like price and stock info for part number " + p.oem_no + ".");
    var waListText = (getLang() === "tr" ? "Merhaba, " + p.oem_no + " numaralı parça elimde var, satmak istiyorum." : "Hi, I have part number " + p.oem_no + " and would like to sell it.");
    var waWantText = (getLang() === "tr" ? "Merhaba, " + p.oem_no + " numaralı parçayı arıyorum." : "Hi, I'm looking for part number " + p.oem_no + ".");

    root.innerHTML =
      '<div class="admin-card">' +
      '<div class="admin-card-top"><strong>' + esc(title) + "</strong>" + verifBadge + "</div>" +
      '<div class="parca-row"><b>' + t("oemNo") + ":</b> " + esc(p.oem_no) + "</div>" +
      renderAltChips(p.alt_no) +
      (p.marka ? '<div class="parca-row"><b>' + t("brand") + ":</b> " + esc(p.marka) + "</div>" : "") +
      (p.model ? '<div class="parca-row"><b>' + t("model") + ":</b> " + esc(p.model) + "</div>" : "") +
      (p.motor_modeli ? '<div class="parca-row"><b>' + t("engine") + ":</b> " + esc(p.motor_modeli) + "</div>" : "") +
      (p.kategori ? '<div class="parca-row"><b>' + t("category") + ":</b> " + esc(p.kategori) + "</div>" : "") +
      (p.aciklama ? '<div class="parca-row">' + esc(p.aciklama) + "</div>" : "") +
      (p.seri_no_uyum ? '<div class="parca-row"><b>' + t("seriUyum") + ":</b> " + esc(p.seri_no_uyum) + "</div>" : "") +
      '<div class="parca-row" style="color:var(--text-muted,#888)">' +
      (p.kaynak ? t("source") + ": " + esc(p.kaynak) + " · " : "") +
      (p.lisans ? t("license") + ": " + esc(p.lisans) + " · " : "") +
      t("updated") + ": " + esc(new Date(p.son_guncelleme || p.created_at).toLocaleDateString("tr-TR")) +
      "</div>" +
      '<p class="calc-note">' + t("stockNote") + " " + t("disclaimer") + "</p>" +
      '<div class="parca-actions">' +
      '<a class="btn btn-primary" target="_blank" rel="noopener" href="' + waLink(waQuoteText) + '">' + t("btnQuote") + "</a>" +
      '<a class="btn btn-secondary" target="_blank" rel="noopener" href="' + waLink(waQuoteText) + '">' + t("btnWa") + "</a>" +
      '<a class="btn btn-secondary" href="/pazar.html">' + t("btnHaveIt") + "</a>" +
      '<a class="btn btn-secondary" href="/pazar.html">' + t("btnWant") + "</a>" +
      "</div>" +
      "</div>";
  }

  function renderNotFound(query) {
    var root = document.getElementById("parcaRoot");
    document.title = "GND Parts";
    root.innerHTML =
      '<div class="calc-panel">' +
      "<p>" + t("notFound") + "</p>" +
      '<a class="btn btn-primary" target="_blank" rel="noopener" href="' + waLink((getLang() === "tr" ? "Merhaba, " + query + " ile ilgili bir parça arıyorum." : "Hi, I'm looking for a part related to " + query + ".")) + '">' + t("askWa") + "</a>" +
      "</div>";
  }

  function renderResultsList(rows, query) {
    var root = document.getElementById("parcaRoot");
    document.title = "GND Parts";
    if (!rows.length) {
      renderNotFound(query);
      return;
    }
    var cards = rows.map(function (p) {
      var title = partTitle(p);
      return (
        '<div class="admin-card">' +
        '<div class="admin-card-top"><strong><a href="/parca/' + encodeURIComponent(p.oem_no) + '">' + esc(title) + "</a></strong></div>" +
        '<div class="parca-row"><b>' + t("oemNo") + ":</b> " + esc(p.oem_no) + (p.marka ? " · " + esc(p.marka) : "") + (p.model ? " · " + esc(p.model) : "") + "</div>" +
        "</div>"
      );
    }).join("");
    root.innerHTML = '<p class="calc-note">' + rows.length + " " + t("resultsFor") + esc(query) + "</p>" + cards;
  }

  async function searchParts(rawQuery) {
    var q = rawQuery.trim();
    var normQ = normalize(q);
    var orFilter = [
      "oem_no.ilike.%" + q + "%",
      "ad_tr.ilike.%" + q + "%",
      "ad_en.ilike.%" + q + "%",
      "marka.ilike.%" + q + "%",
      "model.ilike.%" + q + "%",
    ].join(",");
    var { data, error } = await window.gndSupabase
      .from("gnd_parts")
      .select("*")
      .eq("aktif", true)
      .or(orFilter)
      .limit(30);
    var rows = error ? [] : (data || []);
    if (!rows.length) {
      // tire/boşluk fark etmeyen OEM/muadil numara eşleşmesi için geniş bir çekim yapıp JS'te süz
      var { data: all } = await window.gndSupabase.from("gnd_parts").select("*").eq("aktif", true).limit(5000);
      rows = (all || []).filter(function (p) {
        if (normalize(p.oem_no) === normQ) return true;
        return (p.alt_no || []).some(function (n) { return normalize(n) === normQ; });
      });
    }
    logSearch(q, rows.length > 0);
    renderResultsList(rows, q);
  }

  async function loadByNo(no) {
    var normQ = normalize(no);
    var { data, error } = await window.gndSupabase.from("gnd_parts").select("*").eq("aktif", true).ilike("oem_no", no).limit(1);
    var row = (!error && data && data[0]) || null;
    if (!row) {
      var { data: all } = await window.gndSupabase.from("gnd_parts").select("*").eq("aktif", true).limit(5000);
      row = (all || []).find(function (p) {
        if (normalize(p.oem_no) === normQ) return true;
        return (p.alt_no || []).some(function (n) { return normalize(n) === normQ; });
      }) || null;
    }
    logSearch(no, !!row);
    if (row) renderDetail(row);
    else renderNotFound(no);
  }

  document.addEventListener("DOMContentLoaded", function () {
    var input = document.getElementById("parcaSearchInput");
    var params = new URLSearchParams(location.search);
    var pathMatch = location.pathname.match(/^\/parca\/([^/]+)\/?$/);
    var no = params.get("no") || (pathMatch ? decodeURIComponent(pathMatch[1]) : null);

    if (no) {
      if (input) input.value = no;
      document.getElementById("parcaRoot").innerHTML = '<p class="calc-note">' + t("searching") + "</p>";
      loadByNo(no);
    }

    if (input) {
      var debounceTimer = null;
      input.addEventListener("input", function () {
        clearTimeout(debounceTimer);
        var val = input.value.trim();
        debounceTimer = setTimeout(function () {
          if (val.length < 2) {
            document.getElementById("parcaRoot").innerHTML = val ? '<p class="calc-note">' + t("typeMore") + "</p>" : "";
            return;
          }
          history.replaceState(null, "", "/parca.html");
          document.getElementById("parcaRoot").innerHTML = '<p class="calc-note">' + t("searching") + "</p>";
          searchParts(val);
        }, 400);
      });
    }
  });
})();
