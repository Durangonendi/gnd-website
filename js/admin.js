(function () {
  "use strict";

  var ADMIN_EMAILS = ["kuralsz_drn3444@hotmail.com"];

  function esc(s) {
    var d = document.createElement("div");
    d.textContent = s == null ? "" : String(s);
    return d.innerHTML;
  }

  function fmtDate(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString("tr-TR") + " " + d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  }

  var KATEGORI_LABEL = { makine: "Makine", atasman: "Ataşman", parca: "Yedek Parça" };

  function displayAciklama(raw) {
    var aciklama = raw || "";
    var imgMatch = aciklama.match(/^\[img:([^\]]+)\]\s*/);
    if (imgMatch) aciklama = aciklama.slice(imgMatch[0].length);
    var langMatch = aciklama.match(/^\[TR\]([\s\S]*?)\[EN\]([\s\S]*)$/);
    if (langMatch) return langMatch[1].trim();
    return aciklama;
  }

  function badgeFor(status) {
    if (status === "yayinda") return '<span class="admin-badge live">Yayında</span>';
    if (status === "reddedildi") return '<span class="admin-badge rejected">Reddedildi</span>';
    return '<span class="admin-badge pending">Bekliyor</span>';
  }

  var pazarData = [];
  var pazarFilter = "bekleyen";

  function renderPazar() {
    var listEl = document.getElementById("pazarList");
    var filtered = pazarData.filter(function (r) {
      if (pazarFilter === "all") return true;
      if (pazarFilter === "yayinda") return r.onay_durumu === "yayinda";
      return r.onay_durumu !== "yayinda" && r.onay_durumu !== "reddedildi";
    });
    if (filtered.length === 0) {
      listEl.innerHTML = "<p>Bu filtrede talep yok.</p>";
      return;
    }
    listEl.innerHTML = filtered.map(function (r) {
      var typeLabel = r.islem_turu === "satis" ? "Satış" : "Alım Talebi";
      var isPending = r.onay_durumu !== "yayinda" && r.onay_durumu !== "reddedildi";
      var actions = "";
      if (isPending) {
        actions =
          '<div class="admin-actions">' +
          '<button class="admin-btn-approve" data-action="approve" data-id="' + r.id + '">Onayla</button>' +
          '<button class="admin-btn-reject" data-action="reject" data-id="' + r.id + '">Reddet</button>' +
          "</div>";
      } else {
        actions =
          '<div class="admin-actions">' +
          (r.onay_durumu === "yayinda" ? '<button class="admin-btn-approve" data-action="confirm" data-id="' + r.id + '">Hâlâ Güncel (Teyit Et)</button>' : "") +
          '<button class="admin-btn-undo" data-action="pending" data-id="' + r.id + '">Bekleyene Al</button>' +
          "</div>";
      }
      var photos = r.foto_urls && r.foto_urls.length ? r.foto_urls : [];
      var photoHtml = photos.length
        ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">' +
          photos.map(function (p) { return '<img src="' + esc(p) + '" style="width:64px;height:64px;object-fit:cover;border-radius:8px">'; }).join("") +
          "</div>"
        : "";
      var kategoriSelect =
        '<select class="admin-kategori-select" data-id="' + r.id + '" style="margin-left:8px">' +
        '<option value="">Kategori seç</option>' +
        '<option value="makine"' + (r.kategori === "makine" ? " selected" : "") + '>Makine</option>' +
        '<option value="atasman"' + (r.kategori === "atasman" ? " selected" : "") + '>Ataşman</option>' +
        '<option value="parca"' + (r.kategori === "parca" ? " selected" : "") + '>Yedek Parça</option>' +
        "</select>";
      return (
        '<div class="admin-card">' +
        '<div class="admin-card-top"><strong>' + esc(r.baslik) + "</strong>" + badgeFor(r.onay_durumu) + "</div>" +
        '<div class="admin-row">' + typeLabel + (r.durum_bilgisi ? " · " + esc(r.durum_bilgisi) : "") + (r.fiyat ? " · " + esc(r.fiyat) : "") + (r.kdv_durumu ? " · " + esc(r.kdv_durumu) : "") + (r.alt_kategori ? " · " + esc(r.alt_kategori) : "") + kategoriSelect + "</div>" +
        '<div class="admin-row"><b>Kişi:</b> ' + esc(r.ad_soyad) + " · <b>Tel:</b> " + esc(r.telefon) + (r.il ? " · <b>İl:</b> " + esc(r.il) : "") + "</div>" +
        (r.aciklama ? '<div class="admin-row">' + esc(displayAciklama(r.aciklama)) + "</div>" : "") +
        photoHtml +
        '<div class="admin-row" style="color:var(--text-muted,#888)">' + fmtDate(r.created_at) + (r.son_teyit_tarihi ? " · Son teyit: " + fmtDate(r.son_teyit_tarihi) : "") + "</div>" +
        actions +
        "</div>"
      );
    }).join("");
  }

  async function loadPazar() {
    var { data, error } = await window.gndSupabase
      .from("market_requests")
      .select("*")
      .order("created_at", { ascending: false });
    var listEl = document.getElementById("pazarList");
    if (error) {
      listEl.innerHTML = "<p>Yüklenemedi: " + esc(error.message) + "</p>";
      return;
    }
    pazarData = data || [];
    renderPazar();
  }

  async function setStatus(id, status) {
    var { error } = await window.gndSupabase.from("market_requests").update({ onay_durumu: status }).eq("id", id);
    if (error) {
      alert("Hata: " + error.message);
      return;
    }
    loadPazar();
  }

  async function confirmStillValid(id) {
    var { error } = await window.gndSupabase.from("market_requests").update({ son_teyit_tarihi: new Date().toISOString() }).eq("id", id);
    if (error) { alert("Hata: " + error.message); return; }
    loadPazar();
  }

  async function setKategori(id, kategori) {
    var row = pazarData.find(function (r) { return String(r.id) === String(id); });
    if (row) row.kategori = kategori || null;
    var { error } = await window.gndSupabase.from("market_requests").update({ kategori: kategori || null }).eq("id", id);
    if (error) alert("Hata: " + error.message);
  }

  async function loadTeklif() {
    var listEl = document.getElementById("teklifList");
    var { data, error } = await window.gndSupabase
      .from("website_quote_requests")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      listEl.innerHTML = "<p>Yüklenemedi: " + esc(error.message) + "</p>";
      return;
    }
    if (!data || data.length === 0) {
      listEl.innerHTML = "<p>Henüz teklif talebi yok.</p>";
      return;
    }
    listEl.innerHTML = data.map(function (r) {
      return (
        '<div class="admin-card">' +
        '<div class="admin-card-top"><strong>' + esc(r.kategori || "-") + "</strong></div>" +
        '<div class="admin-row"><b>Kişi:</b> ' + esc(r.ad_soyad) + (r.firma ? " (" + esc(r.firma) + ")" : "") + "</div>" +
        '<div class="admin-row"><b>İletişim:</b> ' + esc(r.iletisim) + "</div>" +
        '<div class="admin-row"><b>Adet:</b> ' + esc(r.adet || 1) + "</div>" +
        (r.notlar ? '<div class="admin-row">' + esc(r.notlar) + "</div>" : "") +
        '<div class="admin-row" style="color:var(--text-muted,#888)">' + fmtDate(r.created_at) + "</div>" +
        "</div>"
      );
    }).join("");
  }

  // --- Yedek Parça (gnd_parts) yönetimi ---
  var partsData = [];
  var editingPartId = null;
  var csvRows = [];
  var csvHeaders = [];

  var PART_FIELDS = [
    ["oem_no", "OEM Parça No"], ["alt_no", "Muadil Numaralar"], ["ad_tr", "Ad (TR)"], ["ad_en", "Ad (EN)"],
    ["marka", "Marka"], ["model", "Model"], ["motor_modeli", "Motor Modeli"], ["kategori", "Kategori"],
    ["aciklama", "Açıklama"], ["seri_no_uyum", "Seri No Uyumu"], ["gorsel_url", "Görsel URL"],
    ["kaynak", "Kaynak"], ["lisans", "Lisans"],
  ];

  function partFormToObject() {
    var altRaw = document.getElementById("pfAltNo").value.trim();
    return {
      oem_no: document.getElementById("pfOemNo").value.trim(),
      alt_no: altRaw ? altRaw.split(/[,;]/).map(function (s) { return s.trim(); }).filter(Boolean) : [],
      ad_tr: document.getElementById("pfAdTr").value.trim(),
      ad_en: document.getElementById("pfAdEn").value.trim() || null,
      marka: document.getElementById("pfMarka").value.trim() || null,
      model: document.getElementById("pfModel").value.trim() || null,
      motor_modeli: document.getElementById("pfMotor").value.trim() || null,
      kategori: document.getElementById("pfKategori").value.trim() || null,
      aciklama: document.getElementById("pfAciklama").value.trim() || null,
      seri_no_uyum: document.getElementById("pfSeriUyum").value.trim() || null,
      gorsel_url: document.getElementById("pfGorsel").value.trim() || null,
      kaynak: document.getElementById("pfKaynak").value.trim() || null,
      lisans: document.getElementById("pfLisans").value.trim() || null,
      dogrulama_durumu: document.getElementById("pfDogrulama").value,
      aktif: document.getElementById("pfAktif").value === "true",
      son_guncelleme: new Date().toISOString(),
    };
  }

  function clearPartForm() {
    editingPartId = null;
    ["pfOemNo", "pfAltNo", "pfAdTr", "pfAdEn", "pfMarka", "pfModel", "pfMotor", "pfKategori", "pfSeriUyum", "pfGorsel", "pfKaynak", "pfLisans", "pfAciklama"].forEach(function (id) {
      document.getElementById(id).value = "";
    });
    document.getElementById("pfDogrulama").value = "dogrulanmamis";
    document.getElementById("pfAktif").value = "true";
    document.getElementById("parcaFormTitle").textContent = "Yeni Parça Ekle";
    document.getElementById("pfCancelBtn").style.display = "none";
  }

  function fillPartForm(p) {
    editingPartId = p.id;
    document.getElementById("pfOemNo").value = p.oem_no || "";
    document.getElementById("pfAltNo").value = (p.alt_no || []).join(", ");
    document.getElementById("pfAdTr").value = p.ad_tr || "";
    document.getElementById("pfAdEn").value = p.ad_en || "";
    document.getElementById("pfMarka").value = p.marka || "";
    document.getElementById("pfModel").value = p.model || "";
    document.getElementById("pfMotor").value = p.motor_modeli || "";
    document.getElementById("pfKategori").value = p.kategori || "";
    document.getElementById("pfSeriUyum").value = p.seri_no_uyum || "";
    document.getElementById("pfGorsel").value = p.gorsel_url || "";
    document.getElementById("pfKaynak").value = p.kaynak || "";
    document.getElementById("pfLisans").value = p.lisans || "";
    document.getElementById("pfAciklama").value = p.aciklama || "";
    document.getElementById("pfDogrulama").value = p.dogrulama_durumu || "dogrulanmamis";
    document.getElementById("pfAktif").value = p.aktif ? "true" : "false";
    document.getElementById("parcaFormTitle").textContent = "Parçayı Düzenle: " + p.oem_no;
    document.getElementById("pfCancelBtn").style.display = "";
    window.scrollTo({ top: document.getElementById("tabParca").offsetTop - 80, behavior: "smooth" });
  }

  async function savePart() {
    var obj = partFormToObject();
    if (!obj.oem_no || !obj.ad_tr) { alert("OEM Parça No ve Ad (TR) zorunludur."); return; }
    var q;
    if (editingPartId) {
      q = await window.gndSupabase.from("gnd_parts").update(obj).eq("id", editingPartId);
    } else {
      q = await window.gndSupabase.from("gnd_parts").upsert(obj, { onConflict: "oem_no" });
    }
    if (q.error) { alert("Hata: " + q.error.message); return; }
    clearPartForm();
    loadParts();
  }

  async function deletePart(id) {
    if (!confirm("Bu parçayı silmek istediğinize emin misiniz?")) return;
    var { error } = await window.gndSupabase.from("gnd_parts").delete().eq("id", id);
    if (error) { alert("Hata: " + error.message); return; }
    loadParts();
  }

  function renderParts(filterText) {
    var listEl = document.getElementById("parcaList");
    var term = (filterText || "").toLocaleLowerCase("tr");
    var filtered = !term ? partsData : partsData.filter(function (p) {
      return [p.oem_no, p.ad_tr, p.marka, p.model].some(function (v) { return v && v.toLocaleLowerCase("tr").indexOf(term) !== -1; });
    });
    if (!filtered.length) { listEl.innerHTML = "<p>Kayıt yok.</p>"; return; }
    listEl.innerHTML = filtered.slice(0, 200).map(function (p) {
      return (
        '<div class="admin-card">' +
        '<div class="admin-card-top"><strong>' + esc(p.ad_tr) + "</strong>" +
        (p.aktif ? '<span class="admin-badge live">Yayında</span>' : '<span class="admin-badge rejected">Gizli</span>') +
        (p.dogrulama_durumu === "dogrulanmis" ? '<span class="admin-badge live">Doğrulanmış</span>' : '<span class="admin-badge pending">Doğrulanmamış</span>') +
        "</div>" +
        '<div class="admin-row"><b>OEM:</b> ' + esc(p.oem_no) + (p.marka ? " · " + esc(p.marka) : "") + (p.model ? " · " + esc(p.model) : "") + "</div>" +
        '<div class="admin-actions">' +
        '<button class="admin-btn-undo" data-part-action="edit" data-id="' + p.id + '">Düzenle</button>' +
        '<button class="admin-btn-reject" data-part-action="delete" data-id="' + p.id + '">Sil</button>' +
        "</div></div>"
      );
    }).join("") + (filtered.length > 200 ? "<p class=\"calc-note\">+" + (filtered.length - 200) + " kayıt daha var, arama ile daraltın.</p>" : "");
  }

  async function loadParts() {
    var { data, error } = await window.gndSupabase.from("gnd_parts").select("*").order("created_at", { ascending: false }).limit(5000);
    if (error) { document.getElementById("parcaList").innerHTML = "<p>Yüklenemedi: " + esc(error.message) + "</p>"; return; }
    partsData = data || [];
    renderParts(document.getElementById("pfSearchInput").value);
  }

  // --- CSV içe aktarma ---
  function parseCsv(text) {
    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (inQuotes) {
        if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
        else if (c === '"') { inQuotes = false; }
        else { field += c; }
      } else {
        if (c === '"') inQuotes = true;
        else if (c === ",") { row.push(field); field = ""; }
        else if (c === "\n" || c === "\r") {
          if (c === "\r" && text[i + 1] === "\n") i++;
          row.push(field); field = "";
          if (row.length > 1 || row[0] !== "") rows.push(row);
          row = [];
        } else { field += c; }
      }
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  function renderImportMap() {
    var mapEl = document.getElementById("pfImportMap");
    mapEl.innerHTML = PART_FIELDS.map(function (f) {
      var options = ['<option value="">— eşleştirme yok —</option>'].concat(
        csvHeaders.map(function (h, idx) {
          var guess = h.toLocaleLowerCase("tr").replace(/[^a-z0-9]/g, "");
          var auto = guess.indexOf(f[0].replace("_", "")) !== -1 || (f[0] === "oem_no" && (guess.indexOf("partnumber") !== -1 || guess === "partnumber")) || (f[0] === "ad_tr" && guess.indexOf("producttitle") !== -1) || (f[0] === "alt_no" && guess.indexOf("crossreference") !== -1) || (f[0] === "marka" && guess.indexOf("models") !== -1);
          return '<option value="' + idx + '"' + (auto ? " selected" : "") + ">" + esc(h) + "</option>";
        })
      ).join("");
      return '<label>' + f[1] + '<select class="pf-map-select" data-field="' + f[0] + '">' + options + "</select></label>";
    }).join("");
    renderImportPreview();
  }

  function renderImportPreview() {
    var mapping = {};
    document.querySelectorAll(".pf-map-select").forEach(function (sel) {
      if (sel.value !== "") mapping[sel.dataset.field] = parseInt(sel.value, 10);
    });
    var previewEl = document.getElementById("pfImportPreview");
    var sampleRows = csvRows.slice(0, 5);
    var fieldsUsed = PART_FIELDS.filter(function (f) { return mapping[f[0]] !== undefined; });
    var head = "<tr>" + fieldsUsed.map(function (f) { return "<th>" + f[1] + "</th>"; }).join("") + "</tr>";
    var body = sampleRows.map(function (r) {
      return "<tr>" + fieldsUsed.map(function (f) { return "<td>" + esc(r[mapping[f[0]]] || "") + "</td>"; }).join("") + "</tr>";
    }).join("");
    previewEl.innerHTML = "<table>" + head + body + "</table><p class=\"calc-note\">" + csvRows.length + " satır bulundu, ilk 5 tanesi gösteriliyor.</p>";
  }

  async function runImport() {
    var mapping = {};
    document.querySelectorAll(".pf-map-select").forEach(function (sel) {
      if (sel.value !== "") mapping[sel.dataset.field] = parseInt(sel.value, 10);
    });
    if (mapping.oem_no === undefined || mapping.ad_tr === undefined) {
      alert("OEM Parça No ve Ad (TR) alanlarını eşleştirmeniz gerekiyor.");
      return;
    }
    var seen = {};
    var records = [];
    csvRows.forEach(function (r) {
      var oem = (r[mapping.oem_no] || "").trim();
      if (!oem || seen[oem.toLocaleLowerCase("tr")]) return;
      seen[oem.toLocaleLowerCase("tr")] = true;
      var obj = { oem_no: oem, ad_tr: (r[mapping.ad_tr] || oem).trim(), aktif: true, dogrulama_durumu: "dogrulanmamis", son_guncelleme: new Date().toISOString() };
      if (mapping.alt_no !== undefined) obj.alt_no = (r[mapping.alt_no] || "").split(/[,;]/).map(function (s) { return s.trim(); }).filter(function (s) { return s && s.toLocaleLowerCase("tr") !== oem.toLocaleLowerCase("tr"); });
      ["ad_en", "marka", "model", "motor_modeli", "kategori", "aciklama", "seri_no_uyum", "gorsel_url", "kaynak", "lisans"].forEach(function (f) {
        if (mapping[f] !== undefined) obj[f] = (r[mapping[f]] || "").trim() || null;
      });
      records.push(obj);
    });
    var resultEl = document.getElementById("pfImportResult");
    resultEl.textContent = "İçe aktarılıyor... (" + records.length + " kayıt)";
    var CHUNK = 500;
    var okCount = 0;
    var errMsg = "";
    for (var i = 0; i < records.length; i += CHUNK) {
      var chunk = records.slice(i, i + CHUNK);
      var { error } = await window.gndSupabase.from("gnd_parts").upsert(chunk, { onConflict: "oem_no" });
      if (error) { errMsg = error.message; break; }
      okCount += chunk.length;
      resultEl.textContent = okCount + " / " + records.length + " kayıt işlendi...";
    }
    resultEl.textContent = errMsg ? "Hata (" + okCount + " kayıt işlendikten sonra): " + errMsg : okCount + " kayıt içe aktarıldı.";
    loadParts();
  }

  document.addEventListener("DOMContentLoaded", async function () {
    var user = await window.gndAuth.getUser();
    var who = document.getElementById("adminWho");
    var gate = document.getElementById("adminGate");
    var content = document.getElementById("adminContent");

    if (!user || ADMIN_EMAILS.indexOf((user.email || "").toLowerCase()) === -1) {
      who.textContent = user ? "Bu hesabın yönetici yetkisi yok." : "Giriş yapmanız gerekiyor.";
      gate.style.display = "";
      return;
    }

    who.textContent = user.email;
    content.style.display = "";
    loadPazar();
    loadTeklif();
    loadParts();

    document.getElementById("pfSaveBtn").addEventListener("click", savePart);
    document.getElementById("pfCancelBtn").addEventListener("click", clearPartForm);
    document.getElementById("pfSearchInput").addEventListener("input", function (e) { renderParts(e.target.value); });
    document.getElementById("parcaList").addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-part-action]");
      if (!btn) return;
      var p = partsData.find(function (x) { return String(x.id) === String(btn.dataset.id); });
      if (btn.dataset.partAction === "edit" && p) fillPartForm(p);
      else if (btn.dataset.partAction === "delete") deletePart(btn.dataset.id);
    });
    document.getElementById("pfCsvFile").addEventListener("change", function (e) {
      var file = e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var allRows = parseCsv(String(reader.result));
        csvHeaders = allRows[0] || [];
        csvRows = allRows.slice(1);
        document.getElementById("pfImportMapWrap").style.display = "";
        document.getElementById("pfImportResult").textContent = "";
        renderImportMap();
      };
      reader.readAsText(file, "UTF-8");
    });
    document.getElementById("pfImportMapWrap").addEventListener("change", function (e) {
      if (e.target.classList.contains("pf-map-select")) renderImportPreview();
    });
    document.getElementById("pfImportBtn").addEventListener("click", runImport);

    document.querySelectorAll(".admin-tabs")[0].addEventListener("click", function (e) {
      var btn = e.target.closest(".admin-tab-btn[data-tab]");
      if (!btn) return;
      document.querySelectorAll(".admin-tabs")[0].querySelectorAll(".admin-tab-btn").forEach(function (b) { b.classList.remove("active"); });
      btn.classList.add("active");
      var tab = btn.dataset.tab;
      document.getElementById("tabPazar").style.display = tab === "pazar" ? "" : "none";
      document.getElementById("tabTeklif").style.display = tab === "teklif" ? "" : "none";
      document.getElementById("tabParca").style.display = tab === "parca" ? "" : "none";
    });

    document.querySelectorAll(".admin-tabs")[1].addEventListener("click", function (e) {
      var btn = e.target.closest(".admin-tab-btn[data-filter]");
      if (!btn) return;
      document.querySelectorAll(".admin-tabs")[1].querySelectorAll(".admin-tab-btn").forEach(function (b) { b.classList.remove("active"); });
      btn.classList.add("active");
      pazarFilter = btn.dataset.filter;
      renderPazar();
    });

    document.getElementById("pazarList").addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-action]");
      if (!btn) return;
      var id = btn.dataset.id;
      var action = btn.dataset.action;
      if (action === "approve") setStatus(id, "yayinda");
      else if (action === "reject") setStatus(id, "reddedildi");
      else if (action === "pending") setStatus(id, "beklemede");
      else if (action === "confirm") confirmStillValid(id);
    });

    document.getElementById("pazarList").addEventListener("change", function (e) {
      var sel = e.target.closest(".admin-kategori-select");
      if (!sel) return;
      setKategori(sel.dataset.id, sel.value);
    });
  });
})();
