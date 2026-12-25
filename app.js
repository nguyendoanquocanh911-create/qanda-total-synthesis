(() => {
  const STORAGE_KEY_CUSTOM = "tsa_custom_syntheses_v1";
  const STORAGE_KEY_THEME = "tsa_theme_v1";

  const state = {
    search: "",
    classFilter: "all",
    statusFilter: "all",
    tagFilter: "all",
    sortBy: "year-desc",
    reactionSearch: "",
    theme: "light",
    currentRoute: "archive",
    currentDetailId: null,
    editingId: null,
    useCloudDb: false,
    hasDbBinding: false,
    cloudItems: [],
    draftImages: {
      targetImage: "",
      retroImage: "",
      synthesisImage: ""
    }
  };

  // --- Data & Cloud DB helpers ---
  function getCustomSyntheses() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CUSTOM);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveCustomSyntheses(list) {
    try {
      localStorage.setItem(STORAGE_KEY_CUSTOM, JSON.stringify(list));
      return true;
    } catch {
      showToast("Bộ nhớ trình duyệt đã đầy! Hãy bấm 'Xuất JSON' để sao lưu hoặc dùng ảnh nhẹ hơn.");
      return false;
    }
  }

  function updateDbStatusPill() {
    const pill = document.getElementById("db-status-pill");
    if (!pill) return;
    pill.classList.remove("cloud", "warn");
    if (state.useCloudDb) {
      pill.textContent = "● Cloud DB";
      pill.classList.add("cloud");
      pill.title = "Đang kết nối Cloudflare D1 — mọi thay đổi được lưu trực tuyến cho mọi người.";
    } else if (window.location.protocol !== "file:" && !state.hasDbBinding && state.checkedHealth) {
      pill.textContent = "○ Chưa gắn DB";
      pill.classList.add("warn");
      pill.title = "Chưa cấu hình D1 database_id trong wrangler.jsonc — hiện đang lưu tạm trên trình duyệt.";
    } else {
      pill.textContent = "○ Local";
      pill.title = "Chế độ offline — lưu tạm trong trình duyệt (localStorage).";
    }
  }

  async function initDataSource() {
    state.checkedHealth = false;
    if (window.location.protocol === "file:") {
      updateDbStatusPill();
      return;
    }

    try {
      const healthRes = await fetch("/api/health", { cache: "no-store" });
      if (!healthRes.ok) {
        updateDbStatusPill();
        return;
      }
      const health = await healthRes.json();
      state.checkedHealth = true;
      state.hasDbBinding = Boolean(health?.hasDb);

      if (state.hasDbBinding) {
        const listRes = await fetch("/api/syntheses", { cache: "no-store" });
        if (listRes.ok) {
          const data = await listRes.json();
          state.useCloudDb = true;
          state.cloudItems = Array.isArray(data.items) ? data.items : [];
        }
      }
    } catch {
      state.useCloudDb = false;
    }
    updateDbStatusPill();
  }

  function getAllSyntheses() {
    const base = Array.isArray(window.SYNTHESIS_ARCHIVE) ? window.SYNTHESIS_ARCHIVE : [];
    if (state.useCloudDb) {
      const cloudIds = new Set(state.cloudItems.map((x) => x.id));
      const cloudMapped = state.cloudItems.map((item) => ({ ...item, _canEdit: true, _isCloud: true }));
      const staticExtra = base.filter((x) => !cloudIds.has(x.id));
      return [...cloudMapped, ...staticExtra];
    }
    const custom = getCustomSyntheses().map((item) => ({ ...item, _canEdit: true, _isCustom: true }));
    return [...custom, ...base];
  }

  function readAndOptimizeImage(file, maxDim = 1400) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith("image/")) {
        reject(new Error("Not an image"));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Read failed"));
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        if (file.type === "image/svg+xml") {
          resolve(dataUrl);
          return;
        }
        const img = new Image();
        img.onerror = () => resolve(dataUrl);
        img.onload = () => {
          const w = img.naturalWidth || img.width;
          const h = img.naturalHeight || img.height;
          if (w <= maxDim && h <= maxDim && dataUrl.length < 280000) {
            resolve(dataUrl);
            return;
          }
          const scale = Math.min(1, maxDim / Math.max(w, h));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(w * scale));
          canvas.height = Math.max(1, Math.round(h * scale));
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const optimized = canvas.toDataURL("image/webp", 0.85);
          resolve(optimized.startsWith("data:image/webp") ? optimized : canvas.toDataURL("image/jpeg", 0.85));
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  function openLightbox(src) {
    const lb = document.getElementById("image-lightbox");
    const img = document.getElementById("lightbox-img");
    if (!lb || !img || !src) return;
    img.src = src;
    lb.hidden = false;
  }

  function closeLightbox() {
    const lb = document.getElementById("image-lightbox");
    if (lb) lb.hidden = true;
  }

  function getAllSyntheses() {
    const base = Array.isArray(window.SYNTHESIS_ARCHIVE) ? window.SYNTHESIS_ARCHIVE : [];
    const custom = getCustomSyntheses().map((item) => ({ ...item, _isCustom: true }));
    return [...custom, ...base];
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message) {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toast.hidden = true;
    }, 2600);
  }

  // --- SMILES 2D Rendering ---
  function drawSmilesToSvg(svgId, smiles, width = 260, height = 165) {
    const el = document.getElementById(svgId);
    if (!el) return;

    if (!smiles || typeof window.SmilesDrawer === "undefined") {
      renderSmilesFallback(el, smiles);
      return;
    }

    try {
      el.innerHTML = "";
      el.setAttribute("width", String(width));
      el.setAttribute("height", String(height));
      const drawer = new window.SmilesDrawer.SvgDrawer({
        width,
        height,
        bondThickness: 1.4,
        bondLength: 16,
        shortBondLength: 0.85,
        fontSizeLarge: 11,
        fontSizeSmall: 7,
        padding: 14
      });

      window.SmilesDrawer.parse(
        smiles,
        (tree) => {
          drawer.draw(tree, svgId, state.theme === "dark" ? "dark" : "light");
        },
        () => renderSmilesFallback(el, smiles)
      );
    } catch {
      renderSmilesFallback(el, smiles);
    }
  }

  function renderSmilesFallback(svgEl, smiles) {
    const parent = svgEl.parentElement;
    if (!parent) return;
    if (parent.querySelector(".smiles-fallback")) return;
    svgEl.style.display = "none";
    const div = document.createElement("div");
    div.className = "smiles-fallback";
    div.textContent = smiles ? `SMILES: ${smiles}` : "Chưa có chuỗi SMILES";
    parent.appendChild(div);
  }

  // --- Theme ---
  function initTheme() {
    const saved = localStorage.getItem(STORAGE_KEY_THEME);
    state.theme = saved === "dark" ? "dark" : "light";
    applyTheme();
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const icon = document.getElementById("theme-icon");
    if (icon) icon.textContent = state.theme === "dark" ? "☀" : "☾";
  }

  function toggleTheme() {
    state.theme = state.theme === "dark" ? "light" : "dark";
    localStorage.setItem(STORAGE_KEY_THEME, state.theme);
    applyTheme();
    renderCurrentView();
  }

  // --- Routing ---
  function parseHash() {
    const hash = window.location.hash || "#archive";
    if (hash.startsWith("#synthesis/")) {
      const id = decodeURIComponent(hash.slice("#synthesis/".length));
      return { route: "detail", id };
    }
    if (hash === "#reactions") return { route: "reactions", id: null };
    if (hash === "#about") return { route: "about", id: null };
    return { route: "archive", id: null };
  }

  function handleRouteChange() {
    const { route, id } = parseHash();
    state.currentRoute = route;
    state.currentDetailId = id;
    renderCurrentView();
  }

  function renderCurrentView() {
    const views = {
      archive: document.getElementById("view-archive"),
      detail: document.getElementById("view-detail"),
      reactions: document.getElementById("view-reactions"),
      about: document.getElementById("view-about")
    };

    Object.entries(views).forEach(([key, el]) => {
      if (el) el.hidden = key !== state.currentRoute;
    });

    document.querySelectorAll(".nav-link").forEach((link) => {
      const target = link.dataset.route;
      const isActive =
        target === state.currentRoute ||
        (state.currentRoute === "detail" && target === "archive");
      link.classList.toggle("active", isActive);
    });

    if (state.currentRoute === "archive") {
      renderArchiveView();
    } else if (state.currentRoute === "detail") {
      renderDetailView(state.currentDetailId);
    } else if (state.currentRoute === "reactions") {
      renderReactionsView();
    } else if (state.currentRoute === "about") {
      renderAboutView();
    }
  }

  // --- Archive View ---
  function renderArchiveView() {
    const all = getAllSyntheses();
    renderStats(all);
    populateClassFilter(all);
    renderTagBar(all);

    const filtered = all
      .filter((item) => {
        if (state.classFilter !== "all" && item.naturalProductClass !== state.classFilter) {
          return false;
        }
        if (state.statusFilter !== "all" && item.status !== state.statusFilter) {
          return false;
        }
        if (state.tagFilter !== "all" && !(item.tags || []).includes(state.tagFilter)) {
          return false;
        }
        if (state.search.trim()) {
          const q = state.search.trim().toLowerCase();
          const haystack = [
            item.name,
            item.authors,
            item.journal,
            item.naturalProductClass,
            item.highlight,
            item.startingMaterial,
            ...(item.tags || []),
            ...(item.steps || []).map((s) => `${s.title} ${s.reactionType} ${s.reagents}`)
          ]
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (state.sortBy === "year-desc") return (b.year || 0) - (a.year || 0);
        if (state.sortBy === "year-asc") return (a.year || 0) - (b.year || 0);
        if (state.sortBy === "steps-asc") return (a.overallSteps || 999) - (b.overallSteps || 999);
        return String(a.name).localeCompare(String(b.name));
      });

    const grid = document.getElementById("cards-grid");
    if (!all.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <h3>Kho lưu trữ của bạn hiện đang trống</h3>
          <p class="muted">Chưa có phân tử hay quy trình tổng hợp nào được thêm vào.</p>
          <button type="button" class="btn btn-primary" id="btn-empty-add" style="margin-top:0.5rem;">
            + Thêm bài đầu tiên
          </button>
        </div>`;
      document.getElementById("btn-empty-add")?.addEventListener("click", () => openAddModal());
      return;
    }

    if (!filtered.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <strong>Không tìm thấy bài tổng hợp nào khớp bộ lọc.</strong>
          <p class="muted">Thử xóa từ khóa hoặc chọn "Tất cả" ở thanh nhãn phản ứng.</p>
        </div>`;
      return;
    }

    grid.innerHTML = filtered
      .map((item, idx) => {
        const svgId = `card-mol-${idx}-${item.id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
        const statusBadgeClass =
          item.status === "Landmark"
            ? "badge-amber"
            : item.status === "Mastered"
            ? "badge-accent"
            : "badge-indigo";
        const tagsHtml = (item.tags || [])
          .slice(0, 4)
          .map((t) => `<span class="mini-tag">#${escapeHtml(t)}</span>`)
          .join("");

        const visualHtml = item.targetImage
          ? `<img class="mol-card-img" src="${escapeHtml(item.targetImage)}" alt="${escapeHtml(item.name)}" />`
          : item.smiles
          ? `<svg id="${svgId}" width="260" height="160"></svg>`
          : `<div class="mol-placeholder"><span>Chưa có ảnh cấu trúc</span></div>`;

        return `
          <article class="mol-card" data-id="${escapeHtml(item.id)}" tabindex="0" role="button" aria-label="Xem ${escapeHtml(item.name)}">
            <div class="mol-card-visual">
              <div class="mol-badge-row">
                <span class="badge ${statusBadgeClass}">${escapeHtml(item.status || "Archive")}</span>
                <span class="badge">${item._isCloud ? "Cloud DB" : item._isCustom ? "Tự thêm" : escapeHtml(String(item.year || ""))}</span>
              </div>
              ${visualHtml}
            </div>
            <div class="mol-card-body">
              <h3 class="mol-card-title">${escapeHtml(item.name)}</h3>
              <div class="mol-meta">
                ${escapeHtml(item.authors)} (${escapeHtml(String(item.year))}) · ${escapeHtml(item.naturalProductClass)}
              </div>
              <div class="mol-metrics">
                <span class="metric-chip">${escapeHtml(String(item.overallSteps || "?"))} bước</span>
                <span class="metric-chip">Yield: ${escapeHtml(item.overallYield || "N/A")}</span>
                ${item.formula ? `<span class="metric-chip">${escapeHtml(item.formula)}</span>` : ""}
              </div>
              <p class="mol-highlight">${escapeHtml(item.highlight || "")}</p>
              <div class="mol-tags">${tagsHtml}</div>
            </div>
          </article>
        `;
      })
      .join("");

    // Render SMILES SVGs only for entries without an uploaded image
    filtered.forEach((item, idx) => {
      if (!item.targetImage && item.smiles) {
        const svgId = `card-mol-${idx}-${item.id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
        drawSmilesToSvg(svgId, item.smiles, 260, 160);
      }
    });

    grid.querySelectorAll(".mol-card").forEach((card) => {
      const open = () => {
        window.location.hash = `#synthesis/${encodeURIComponent(card.dataset.id)}`;
      };
      card.addEventListener("click", open);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
    });
  }

  function renderStats(all) {
    const totalSteps = all.reduce((acc, item) => acc + (item.steps ? item.steps.length : 0), 0);
    const uniqueReactions = new Set(
      all.flatMap((item) => (item.steps || []).map((s) => s.reactionType).filter(Boolean))
    );
    const landmarkCount = all.filter((i) => i.status === "Landmark" || i.status === "Mastered").length;

    document.getElementById("stats-grid").innerHTML = `
      <div class="stat-box">
        <span class="stat-value">${all.length}</span>
        <span class="stat-label">Phân tử đã lưu</span>
      </div>
      <div class="stat-box">
        <span class="stat-value">${totalSteps}</span>
        <span class="stat-label">Bước phản ứng chi tiết</span>
      </div>
      <div class="stat-box">
        <span class="stat-value">${uniqueReactions.size}</span>
        <span class="stat-label">Loại phản ứng chính</span>
      </div>
      <div class="stat-box">
        <span class="stat-value">${landmarkCount}</span>
        <span class="stat-label">Landmark / Đã học kỹ</span>
      </div>
    `;
  }

  function populateClassFilter(all) {
    const select = document.getElementById("filter-class");
    const classes = [...new Set(all.map((i) => i.naturalProductClass).filter(Boolean))].sort();
    const current = state.classFilter;
    select.innerHTML =
      `<option value="all">Tất cả nhóm chất</option>` +
      classes
        .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
        .join("");
    select.value = classes.includes(current) ? current : "all";
  }

  function renderTagBar(all) {
    const tags = [...new Set(all.flatMap((i) => i.tags || []))].sort();
    const bar = document.getElementById("tag-bar");
    if (!tags.length) {
      bar.innerHTML = "";
      return;
    }
    bar.innerHTML =
      `<button type="button" class="tag-pill ${state.tagFilter === "all" ? "active" : ""}" data-tag="all">Tất cả nhãn</button>` +
      tags
        .map(
          (t) =>
            `<button type="button" class="tag-pill ${state.tagFilter === t ? "active" : ""}" data-tag="${escapeHtml(t)}">#${escapeHtml(t)}</button>`
        )
        .join("");

    bar.querySelectorAll(".tag-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.tagFilter = btn.dataset.tag;
        renderArchiveView();
      });
    });
  }

  // --- Detail View ---
  function renderDetailView(id) {
    const all = getAllSyntheses();
    const item = all.find((x) => x.id === id);
    const container = document.getElementById("detail-container");

    if (!item) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>Không tìm thấy bài tổng hợp này</h3>
          <p><a href="#archive" class="btn btn-primary">← Quay lại kho lưu trữ</a></p>
        </div>`;
      return;
    }

    const svgId = "detail-mol-svg";
    const disconnectionsHtml = (item.retrosynthesis?.disconnections || [])
      .map(
        (d) => `
        <div class="disconnection-card">
          <strong>${escapeHtml(d.bond)}</strong>
          <div class="disconnection-strategy">${escapeHtml(d.strategy)}</div>
          <div class="muted">${escapeHtml(d.fragments)}</div>
        </div>`
      )
      .join("");

    const stepsHtml = (item.steps || [])
      .map(
        (s) => `
        <article class="step-card ${s.isKeyStep ? "key-step" : ""}">
          <div class="step-header">
            <div class="step-title-wrap">
              <span class="step-num">Bước ${escapeHtml(String(s.step))}</span>
              <span class="step-title">${escapeHtml(s.title)}</span>
              ${s.isKeyStep ? `<span class="badge badge-amber">★ Key Step</span>` : ""}
            </div>
            <span class="badge badge-accent">${escapeHtml(s.reactionType || "Transformation")}</span>
          </div>

          <div class="reaction-scheme">
            <div class="scheme-box">
              <span>Chất nền (Substrate)</span>
              ${escapeHtml(s.substrate || "—")}
            </div>
            <div class="scheme-arrow">
              <div class="arrow-above">${escapeHtml(s.reagents || "")}</div>
              <div class="arrow-line" aria-hidden="true"></div>
              <div class="arrow-below">${escapeHtml(s.conditions || "")}</div>
            </div>
            <div class="scheme-box">
              <span>Sản phẩm (Product)</span>
              ${escapeHtml(s.product || "—")}
            </div>
          </div>

          <div class="step-footer">
            <p class="step-note">${escapeHtml(s.note || "")}</p>
            <div class="step-yield-group">
              ${s.yield ? `<span class="metric-chip">Yield: ${escapeHtml(s.yield)}</span>` : ""}
              ${s.selectivity ? `<span class="metric-chip">${escapeHtml(s.selectivity)}</span>` : ""}
            </div>
          </div>
          ${
            s.image
              ? `<figure class="scheme-figure" style="margin-top:0.65rem; margin-bottom:0;"><img class="zoomable-img" src="${escapeHtml(s.image)}" alt="Ảnh bước ${escapeHtml(String(s.step))}" title="Bấm để phóng to" /></figure>`
              : ""
          }
        </article>`
      )
      .join("");

    const notesHtml = (item.personalNotes || [])
      .map((n) => `<li>${escapeHtml(n)}</li>`)
      .join("");

    const refsHtml = (item.references || [])
      .map(
        (r) =>
          `<li><a href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.label)} ↗</a></li>`
      )
      .join("");

    const detailTargetVisualHtml = item.targetImage
      ? `<img class="detail-mol-img zoomable-img" src="${escapeHtml(item.targetImage)}" alt="${escapeHtml(item.name)}" title="Bấm để phóng to" />`
      : item.smiles
      ? `<svg id="${svgId}" width="300" height="210"></svg>`
      : `<div class="mol-placeholder"><span>Chưa có ảnh phân tử</span></div>`;

    const retroImgHtml = item.retrosynthesis?.image
      ? `<figure class="scheme-figure"><img class="zoomable-img" src="${escapeHtml(item.retrosynthesis.image)}" alt="Hướng tổng hợp ${escapeHtml(item.name)}" title="Bấm để phóng to" /><figcaption class="scheme-caption">Bấm vào ảnh để phóng to</figcaption></figure>`
      : "";

    const synthesisImgHtml = item.synthesisImage
      ? `<figure class="scheme-figure"><img class="zoomable-img" src="${escapeHtml(item.synthesisImage)}" alt="Chuỗi tổng hợp ${escapeHtml(item.name)}" title="Bấm để phóng to" /><figcaption class="scheme-caption">Bấm vào ảnh để phóng to</figcaption></figure>`
      : "";

    container.innerHTML = `
      <div class="detail-topbar">
        <a href="#archive" class="btn btn-secondary">← Quay lại kho lưu trữ</a>
        <div class="detail-actions">
          ${item.smiles ? `<button type="button" class="btn btn-secondary" id="btn-copy-smiles">Copy SMILES</button>` : ""}
          <button type="button" class="btn btn-secondary" id="btn-print-detail">In / Lưu PDF</button>
          ${
            item._canEdit
              ? `<button type="button" class="btn btn-secondary" id="btn-edit-custom">Chỉnh sửa</button>
                 <button type="button" class="btn btn-danger-outline" id="btn-delete-custom">Xóa bài này</button>`
              : ""
          }
        </div>
      </div>

      <section class="detail-hero">
        <div class="detail-structure-box">
          ${detailTargetVisualHtml}
          ${
            item.smiles
              ? `<div class="smiles-strip" title="${escapeHtml(item.smiles)}">
                  <span class="smiles-text">${escapeHtml(item.smiles)}</span>
                </div>`
              : ""
          }
        </div>
        <div class="detail-info">
          <div style="display:flex; gap:0.45rem; flex-wrap:wrap; align-items:center;">
            <span class="badge badge-accent">${escapeHtml(item.naturalProductClass)}</span>
            <span class="badge">${escapeHtml(item.status || "Archive")}</span>
          </div>
          <h1>${escapeHtml(item.name)}</h1>
          <div class="mol-meta">
            <strong>${escapeHtml(item.authors)}</strong>
            ${item.affiliation ? ` · ${escapeHtml(item.affiliation)}` : ""} · ${escapeHtml(String(item.year))}
          </div>

          <div class="detail-facts">
            <div class="fact-item">
              <span class="fact-label">Số bước &amp; Hiệu suất</span>
              <span class="fact-value">${escapeHtml(String(item.overallSteps || "?"))} bước · ${escapeHtml(item.overallYield || "N/A")}</span>
            </div>
            <div class="fact-item">
              <span class="fact-label">Nguyên liệu đầu</span>
              <span class="fact-value">${escapeHtml(item.startingMaterial || "—")}</span>
            </div>
            <div class="fact-item">
              <span class="fact-label">Công thức / KLPT</span>
              <span class="fact-value">${escapeHtml(item.formula || "—")} ${item.molecularWeight ? `(${escapeHtml(item.molecularWeight)})` : ""}</span>
            </div>
            <div class="fact-item">
              <span class="fact-label">Nguồn công bố</span>
              <span class="fact-value">${
                item.doi
                  ? `<a href="https://doi.org/${escapeHtml(item.doi)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.journal || item.doi)} ↗</a>`
                  : escapeHtml(item.journal || "Ghi chú cá nhân")
              }</span>
            </div>
          </div>

          <div class="highlight-callout">
            <strong>Điểm nhấn chiến lược:</strong> ${escapeHtml(item.highlight || "Chưa có mô tả.")}
          </div>
        </div>
      </section>

      <section class="detail-section">
        <h2>1. Hướng tổng hợp &amp; Phân tích ngược (Retrosynthesis)</h2>
        ${retroImgHtml}
        ${
          item.retrosynthesis?.summary
            ? `<p>${escapeHtml(item.retrosynthesis.summary)}</p>`
            : !retroImgHtml
            ? `<p class="muted">Chưa cập nhật ảnh hoặc ghi chú hướng tổng hợp.</p>`
            : ""
        }
        ${disconnectionsHtml ? `<div class="disconnections-grid">${disconnectionsHtml}</div>` : ""}
      </section>

      <section class="detail-section">
        <h2>2. Chuỗi tổng hợp toàn phần (Forward Synthesis)</h2>
        ${synthesisImgHtml}
        <div class="steps-timeline">
          ${stepsHtml || (!synthesisImgHtml ? '<p class="muted">Chưa có ảnh chuỗi tổng hợp hay bước phản ứng nào.</p>' : "")}
        </div>
      </section>

      <section class="detail-section">
        <h2>3. Ghi chú cá nhân &amp; Tài liệu tham khảo</h2>
        ${
          notesHtml
            ? `<h3>Bài học &amp; Lưu ý cơ chế</h3><ul class="clean-list">${notesHtml}</ul>`
            : `<p class="muted">Chưa có ghi chú cá nhân.</p>`
        }
        ${
          refsHtml
            ? `<h3 style="margin-top:1rem;">Tài liệu gốc</h3><ul class="clean-list">${refsHtml}</ul>`
            : ""
        }
      </section>
    `;

    if (!item.targetImage && item.smiles) {
      drawSmilesToSvg(svgId, item.smiles, 300, 210);
    }

    container.querySelectorAll(".zoomable-img").forEach((imgEl) => {
      imgEl.addEventListener("click", () => openLightbox(imgEl.src));
    });

    document.getElementById("btn-copy-smiles")?.addEventListener("click", async () => {
      if (!item.smiles) return showToast("Bài này chưa có chuỗi SMILES.");
      try {
        await navigator.clipboard.writeText(item.smiles);
        showToast("Đã copy chuỗi SMILES!");
      } catch {
        showToast("Không thể truy cập clipboard.");
      }
    });

    document.getElementById("btn-print-detail")?.addEventListener("click", () => {
      window.print();
    });

    document.getElementById("btn-edit-custom")?.addEventListener("click", () => {
      openAddModal(item);
    });

    document.getElementById("btn-delete-custom")?.addEventListener("click", async () => {
      if (!window.confirm(`Xóa "${item.name}" khỏi kho lưu trữ?`)) return;
      if (state.useCloudDb) {
        try {
          const res = await fetch(`/api/syntheses/${encodeURIComponent(item.id)}`, { method: "DELETE" });
          const data = await res.json();
          if (!res.ok || !data.ok) throw new Error(data.error || "Xóa thất bại");
          state.cloudItems = state.cloudItems.filter((x) => x.id !== item.id);
          showToast("Đã xóa bài khỏi Cloud DB.");
          window.location.hash = "#archive";
        } catch (err) {
          showToast(err.message || "Không xóa được trên Cloud DB.");
        }
        return;
      }
      const updated = getCustomSyntheses().filter((x) => x.id !== item.id);
      saveCustomSyntheses(updated);
      showToast("Đã xóa bài khỏi bộ nhớ trình duyệt.");
      window.location.hash = "#archive";
    });
  }

  // --- Reactions Index View ---
  function renderReactionsView() {
    const all = getAllSyntheses();
    const groups = new Map();

    all.forEach((mol) => {
      (mol.steps || []).forEach((s) => {
        const type = s.reactionType || "Khác";
        if (!groups.has(type)) groups.set(type, []);
        groups.get(type).push({ mol, step: s });
      });
    });

    const q = state.reactionSearch.trim().toLowerCase();
    const sortedKeys = [...groups.keys()].sort((a, b) => a.localeCompare(b));
    const container = document.getElementById("reactions-container");
    if (!all.length) {
      container.innerHTML = `<div class="empty-state">Chưa có phản ứng nào vì kho lưu trữ đang trống.</div>`;
      return;
    }

    const blocks = sortedKeys
      .map((type) => {
        const entries = groups.get(type).filter(({ mol, step }) => {
          if (!q) return true;
          return `${type} ${mol.name} ${step.title} ${step.reagents} ${step.conditions}`
            .toLowerCase()
            .includes(q);
        });
        if (!entries.length) return "";

        const rows = entries
          .map(
            ({ mol, step }) => `
            <div class="reaction-row">
              <div>
                <a href="#synthesis/${encodeURIComponent(mol.id)}"><strong>${escapeHtml(mol.name)}</strong></a>
                <div class="muted" style="font-size:0.78rem;">Bước ${escapeHtml(String(step.step))}: ${escapeHtml(step.title)}</div>
              </div>
              <div>
                <code>${escapeHtml(step.reagents || "—")}</code>
                <div class="muted" style="font-size:0.78rem; margin-top:0.2rem;">${escapeHtml(step.conditions || "")}</div>
              </div>
              <div style="text-align:right;">
                <span class="metric-chip">${escapeHtml(step.yield || "N/A")}</span>
              </div>
            </div>`
          )
          .join("");

        return `
          <article class="reaction-group">
            <div class="reaction-group-head">
              <h3>${escapeHtml(type)}</h3>
              <span class="badge">${entries.length} ví dụ</span>
            </div>
            ${rows}
          </article>`;
      })
      .filter(Boolean)
      .join("");

    container.innerHTML =
      blocks ||
      `<div class="empty-state">Không tìm thấy phản ứng nào phù hợp với "${escapeHtml(state.reactionSearch)}".</div>`;
  }

  // --- About View ---
  function renderAboutView() {
    const summaryEl = document.getElementById("storage-summary");
    if (!summaryEl) return;
    if (state.useCloudDb) {
      summaryEl.textContent = `Đang kết nối Cloudflare D1 Cloud DB: hiện có ${state.cloudItems.length} bài được lưu trực tuyến cho mọi thiết bị.`;
      return;
    }
    const customCount = getCustomSyntheses().length;
    const baseCount = (window.SYNTHESIS_ARCHIVE || []).length;
    summaryEl.textContent = `Chế độ Local: có ${baseCount} bài trong data/syntheses.js và ${customCount} bài lưu tạm trong trình duyệt.`;
  }

  // --- Dropzone & Add Entry Modal ---
  function setDropzoneImage(dz, dataUrl) {
    if (!dz) return;
    const key = dz.dataset.key;
    state.draftImages[key] = dataUrl || "";
    const emptyEl = dz.querySelector(".dropzone-empty");
    const previewEl = dz.querySelector(".dropzone-preview");
    const imgEl = previewEl?.querySelector("img");
    if (dataUrl) {
      if (imgEl) imgEl.src = dataUrl;
      if (emptyEl) emptyEl.hidden = true;
      if (previewEl) previewEl.hidden = false;
    } else {
      if (imgEl) imgEl.removeAttribute("src");
      if (emptyEl) emptyEl.hidden = false;
      if (previewEl) previewEl.hidden = true;
    }
  }

  function setupDropzone(dz, maxDim = 1400) {
    if (!dz) return;
    const fileInput = dz.querySelector('input[type="file"]');
    const clearBtn = dz.querySelector(".dz-clear");

    const handleFile = async (file) => {
      if (!file) return;
      try {
        const optimized = await readAndOptimizeImage(file, maxDim);
        setDropzoneImage(dz, optimized);
      } catch {
        showToast("Vui lòng chọn đúng định dạng file ảnh.");
      }
    };

    dz.addEventListener("click", (e) => {
      if (e.target === clearBtn) return;
      fileInput?.click();
    });

    fileInput?.addEventListener("change", (e) => {
      handleFile(e.target.files?.[0]);
      e.target.value = "";
    });

    clearBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      setDropzoneImage(dz, "");
    });

    dz.addEventListener("dragover", (e) => {
      e.preventDefault();
      dz.classList.add("drag-over");
    });

    dz.addEventListener("dragleave", () => {
      dz.classList.remove("drag-over");
    });

    dz.addEventListener("drop", (e) => {
      e.preventDefault();
      dz.classList.remove("drag-over");
      handleFile(e.dataTransfer?.files?.[0]);
    });

    dz.addEventListener("paste", (e) => {
      const items = e.clipboardData?.items || [];
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          e.preventDefault();
          handleFile(item.getAsFile());
          break;
        }
      }
    });
  }

  function createStepInputRow(defaults = {}) {
    const row = document.createElement("div");
    row.className = "step-input-row";
    row.dataset.stepImage = defaults.image || "";
    row.innerHTML = `
      <input type="text" class="st-title" placeholder="Tên bước (VD: Diels–Alder)" value="${escapeHtml(defaults.title || "")}" />
      <input type="text" class="st-type" placeholder="Loại phản ứng" value="${escapeHtml(defaults.reactionType || "")}" />
      <input type="text" class="st-reagents" placeholder="Tác nhân / Điều kiện" value="${escapeHtml(defaults.reagents || "")}" />
      <input type="text" class="st-yield" placeholder="Yield (VD: 85%)" value="${escapeHtml(defaults.yield || "")}" />
      <label class="btn btn-icon st-img-btn" title="${defaults.image ? "Đã có ảnh bước (bấm để đổi)" : "Gắn ảnh cho bước này"}">
        <span class="st-img-icon">${defaults.image ? "✓" : "📷"}</span>
        <input type="file" class="st-img-input" accept="image/*" hidden />
      </label>
      <button type="button" class="btn btn-icon btn-remove-step" title="Xóa bước">✕</button>
    `;

    const imgBtn = row.querySelector(".st-img-btn");
    const imgIcon = row.querySelector(".st-img-icon");
    const imgInput = row.querySelector(".st-img-input");
    imgInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        row.dataset.stepImage = await readAndOptimizeImage(file, 1200);
        if (imgIcon) imgIcon.textContent = "✓";
        imgBtn.title = "Đã có ảnh bước (bấm để đổi)";
        showToast("Đã gắn ảnh cho bước phản ứng.");
      } catch {
        showToast("Không đọc được file ảnh.");
      } finally {
        e.target.value = "";
      }
    });

    row.querySelector(".btn-remove-step").addEventListener("click", () => row.remove());
    return row;
  }

  function buildEntryFromForm() {
    const name = document.getElementById("f-name").value.trim();
    const year = Number(document.getElementById("f-year").value) || new Date().getFullYear();
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const id = state.editingId || `${slug || "synthesis"}-${year}-${Date.now().toString().slice(-4)}`;

    const stepRows = [...document.querySelectorAll("#step-rows-container .step-input-row")];
    const steps = stepRows
      .map((row, index) => ({
        step: index + 1,
        title: row.querySelector(".st-title").value.trim() || `Bước ${index + 1}`,
        reactionType: row.querySelector(".st-type").value.trim() || "Transformation",
        isKeyStep: index === 0,
        substrate: "Tiền chất",
        product: "Sản phẩm trung gian",
        reagents: row.querySelector(".st-reagents").value.trim(),
        conditions: "",
        yield: row.querySelector(".st-yield").value.trim(),
        selectivity: "",
        note: "",
        image: row.dataset.stepImage || ""
      }))
      .filter((s) => s.title || s.reagents || s.image);

    const tags = document
      .getElementById("f-tags")
      .value.split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const notes = document
      .getElementById("f-notes")
      .value.split("\n")
      .map((n) => n.trim())
      .filter(Boolean);

    const doi = document.getElementById("f-doi").value.trim();

    return {
      id,
      name,
      formula: document.getElementById("f-formula").value.trim(),
      molecularWeight: "",
      naturalProductClass: document.getElementById("f-class").value.trim() || "Organic Molecule",
      authors: document.getElementById("f-authors").value.trim() || "Personal Archive",
      affiliation: "",
      year,
      journal: document.getElementById("f-journal").value.trim(),
      doi,
      targetImage: state.draftImages.targetImage,
      synthesisImage: state.draftImages.synthesisImage,
      smiles: document.getElementById("f-smiles").value.trim(),
      overallSteps: Number(document.getElementById("f-steps").value) || steps.length || 1,
      overallYield: document.getElementById("f-yield").value.trim() || "N/A",
      startingMaterial: "Commercial material",
      status: document.getElementById("f-status").value,
      highlight: document.getElementById("f-highlight").value.trim(),
      tags,
      retrosynthesis: {
        image: state.draftImages.retroImage,
        summary: document.getElementById("f-retro").value.trim(),
        disconnections: []
      },
      steps,
      personalNotes: notes,
      references: doi ? [{ label: `DOI: ${doi}`, url: `https://doi.org/${doi}` }] : []
    };
  }

  function openAddModal(entryToEdit = null) {
    const modal = document.getElementById("add-modal");
    const form = document.getElementById("add-synthesis-form");
    const stepBox = document.getElementById("step-rows-container");
    const modalTitle = document.getElementById("modal-title");

    form.reset();
    stepBox.innerHTML = "";

    if (entryToEdit && entryToEdit.id) {
      state.editingId = entryToEdit.id;
      modalTitle.textContent = `Chỉnh sửa: ${entryToEdit.name}`;
      document.getElementById("f-name").value = entryToEdit.name || "";
      document.getElementById("f-class").value = entryToEdit.naturalProductClass || "";
      document.getElementById("f-authors").value = entryToEdit.authors || "";
      document.getElementById("f-year").value = entryToEdit.year || new Date().getFullYear();
      document.getElementById("f-journal").value = entryToEdit.journal || "";
      document.getElementById("f-doi").value = entryToEdit.doi || "";
      document.getElementById("f-formula").value = entryToEdit.formula || "";
      document.getElementById("f-status").value = entryToEdit.status || "Studying";
      document.getElementById("f-steps").value = entryToEdit.overallSteps || "";
      document.getElementById("f-yield").value = entryToEdit.overallYield || "";
      document.getElementById("f-smiles").value = entryToEdit.smiles || "";
      document.getElementById("f-tags").value = (entryToEdit.tags || []).join(", ");
      document.getElementById("f-highlight").value = entryToEdit.highlight || "";
      document.getElementById("f-retro").value = entryToEdit.retrosynthesis?.summary || "";
      document.getElementById("f-notes").value = (entryToEdit.personalNotes || []).join("\n");

      setDropzoneImage(document.getElementById("dz-target"), entryToEdit.targetImage || "");
      setDropzoneImage(document.getElementById("dz-retro"), entryToEdit.retrosynthesis?.image || "");
      setDropzoneImage(document.getElementById("dz-synthesis"), entryToEdit.synthesisImage || "");

      (entryToEdit.steps || []).forEach((s) => stepBox.appendChild(createStepInputRow(s)));
    } else {
      state.editingId = null;
      modalTitle.textContent = "Thêm bài Total Synthesis mới";
      setDropzoneImage(document.getElementById("dz-target"), "");
      setDropzoneImage(document.getElementById("dz-retro"), "");
      setDropzoneImage(document.getElementById("dz-synthesis"), "");
    }

    modal.hidden = false;
  }

  function closeAddModal() {
    state.editingId = null;
    document.getElementById("add-modal").hidden = true;
  }

  // --- Init Events ---
  function bindEvents() {
    document.getElementById("btn-theme-toggle")?.addEventListener("click", toggleTheme);

    document.getElementById("search-input")?.addEventListener("input", (e) => {
      state.search = e.target.value;
      renderArchiveView();
    });

    document.getElementById("filter-class")?.addEventListener("change", (e) => {
      state.classFilter = e.target.value;
      renderArchiveView();
    });

    document.getElementById("filter-status")?.addEventListener("change", (e) => {
      state.statusFilter = e.target.value;
      renderArchiveView();
    });

    document.getElementById("sort-by")?.addEventListener("change", (e) => {
      state.sortBy = e.target.value;
      renderArchiveView();
    });

    document.getElementById("reaction-search-input")?.addEventListener("input", (e) => {
      state.reactionSearch = e.target.value;
      renderReactionsView();
    });

    // Modal & Dropzone controls
    setupDropzone(document.getElementById("dz-target"), 750);
    setupDropzone(document.getElementById("dz-retro"), 1250);
    setupDropzone(document.getElementById("dz-synthesis"), 1350);

    document.getElementById("btn-open-add")?.addEventListener("click", () => openAddModal());
    document.getElementById("btn-close-modal")?.addEventListener("click", closeAddModal);
    document.getElementById("add-modal")?.addEventListener("click", (e) => {
      if (e.target.id === "add-modal") closeAddModal();
    });

    document.getElementById("btn-close-lightbox")?.addEventListener("click", closeLightbox);
    document.getElementById("image-lightbox")?.addEventListener("click", (e) => {
      if (e.target.id === "image-lightbox") closeLightbox();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeLightbox();
    });

    document.getElementById("btn-add-step-row")?.addEventListener("click", () => {
      document.getElementById("step-rows-container").appendChild(createStepInputRow());
    });

    document.getElementById("f-smiles")?.addEventListener("input", (e) => {
      const previewSvg = document.getElementById("f-smiles-preview");
      if (previewSvg) {
        previewSvg.style.display = "block";
        previewSvg.parentElement.querySelector(".smiles-fallback")?.remove();
      }
      drawSmilesToSvg("f-smiles-preview", e.target.value.trim(), 120, 90);
    });

    document.getElementById("btn-copy-js-snippet")?.addEventListener("click", async () => {
      const form = document.getElementById("add-synthesis-form");
      if (!form.reportValidity()) return;
      const entry = buildEntryFromForm();
      try {
        await navigator.clipboard.writeText(JSON.stringify(entry, null, 2));
        showToast("Đã copy object JSON/JS! Dán vào data/syntheses.js để lưu vĩnh viễn.");
      } catch {
        showToast("Không thể copy tự động vào clipboard.");
      }
    });

    document.getElementById("add-synthesis-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const entry = buildEntryFromForm();
      const isEditing = Boolean(state.editingId);
      const submitBtn = document.getElementById("btn-submit-entry");

      if (state.useCloudDb) {
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Đang lưu...";
        }
        try {
          const endpoint = isEditing
            ? `/api/syntheses/${encodeURIComponent(entry.id)}`
            : "/api/syntheses";
          const res = await fetch(endpoint, {
            method: isEditing ? "PUT" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(entry)
          });
          const data = await res.json();
          if (!res.ok || !data.ok) throw new Error(data.error || "Lưu lên Cloud DB thất bại.");

          const savedItem = data.item;
          const idx = state.cloudItems.findIndex((x) => x.id === savedItem.id);
          if (idx >= 0) {
            state.cloudItems[idx] = savedItem;
          } else {
            state.cloudItems.unshift(savedItem);
          }

          e.target.reset();
          document.getElementById("step-rows-container").innerHTML = "";
          closeAddModal();
          showToast(`Đã lưu "${savedItem.name}" lên Cloud DB!`);
          if (window.location.hash === `#synthesis/${encodeURIComponent(savedItem.id)}`) {
            renderCurrentView();
          } else {
            window.location.hash = `#synthesis/${encodeURIComponent(savedItem.id)}`;
          }
        } catch (err) {
          showToast(err.message || "Lỗi khi lưu lên Cloud DB.");
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Lưu bài";
          }
        }
        return;
      }

      const current = getCustomSyntheses();
      const existingIdx = current.findIndex((x) => x.id === entry.id);
      if (existingIdx >= 0) {
        current[existingIdx] = entry;
      } else {
        current.unshift(entry);
      }
      if (!saveCustomSyntheses(current)) return;
      e.target.reset();
      document.getElementById("step-rows-container").innerHTML = "";
      closeAddModal();
      showToast(`Đã lưu "${entry.name}" vào trình duyệt!`);
      if (window.location.hash === `#synthesis/${encodeURIComponent(entry.id)}`) {
        renderCurrentView();
      } else {
        window.location.hash = `#synthesis/${encodeURIComponent(entry.id)}`;
      }
    });

    // Export / Import / Reset
    document.getElementById("btn-export-json")?.addEventListener("click", () => {
      const all = getAllSyntheses().map(({ _isCustom, _isCloud, _canEdit, ...rest }) => rest);
      const blob = new Blob([JSON.stringify(all, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `qanda-total-synthesis-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Đã tải xuống file JSON sao lưu.");
    });

    document.getElementById("input-import-json")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (!Array.isArray(data)) throw new Error("Invalid format");

        if (state.useCloudDb) {
          const res = await fetch("/api/syntheses/import", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items: data })
          });
          const result = await res.json();
          if (!res.ok || !result.ok) throw new Error(result.error || "Import thất bại");
          const listRes = await fetch("/api/syntheses", { cache: "no-store" });
          const listData = await listRes.json();
          state.cloudItems = Array.isArray(listData.items) ? listData.items : [];
          showToast(`Đã nhập ${result.count} bài lên Cloud DB.`);
          renderCurrentView();
          return;
        }

        const baseIds = new Set((window.SYNTHESIS_ARCHIVE || []).map((x) => x.id));
        const customOnly = data.filter((x) => x && x.id && !baseIds.has(x.id));
        saveCustomSyntheses(customOnly);
        showToast(`Đã nhập ${customOnly.length} bài mới từ file JSON.`);
        renderCurrentView();
      } catch (err) {
        showToast(err?.message || "File JSON không đúng định dạng mảng dữ liệu.");
      } finally {
        e.target.value = "";
      }
    });

    document.getElementById("btn-reset-local")?.addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEY_CUSTOM);
      showToast("Đã xóa các bản nháp lưu trong trình duyệt.");
      renderCurrentView();
    });

    window.addEventListener("hashchange", handleRouteChange);
  }

  document.addEventListener("DOMContentLoaded", async () => {
    initTheme();
    bindEvents();
    await initDataSource();
    handleRouteChange();
  });
})();
