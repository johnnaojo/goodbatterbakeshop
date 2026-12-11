const fallbackImages = [
  { src: "assets/gallery/chocolate-drip-cake.jpg", title: "Chocolate Drip" },
  { src: "assets/gallery/petals.jpg", title: "Petals" },
  { src: "assets/gallery/raspberry.jpg", title: "Sugar Dusted Raspberry" },
  { src: "assets/gallery/maccaroon-cupcakes.jpg", title: "Macaron Cupcakes" },
  { src: "assets/gallery/sweet-cupcake-treat.jpg", title: "Sweet Cupcake Treat" },
  { src: "assets/gallery/paint-splash-cake.jpg", title: "Paint Splash Cake" },
  { src: "assets/gallery/elegant-crystal-cake.jpg", title: "Elegant Crystal Cake" },
  { src: "assets/gallery/candy-land-cake.jpg", title: "Candy Land Cake" },
  { src: "assets/gallery/icecream-delight.jpg", title: "Ice Cream Delight" },
  { src: "assets/gallery/gooey-blondies.jpg", title: "Gooey Blondies" },
];

const galleryRoot = document.querySelector("#gallery-grid");
const galleryStatus = document.querySelector("#gallery-status");
const galleryLoadMore = document.querySelector("#gallery-load-more");
const gallerySlideshowButton = document.querySelector("#gallery-slideshow");
const gallerySentinel = document.querySelector("#gallery-sentinel");
const filterButtons = document.querySelectorAll("[data-category]");

const lightbox = document.querySelector("#gallery-lightbox");
const lightboxStage = document.querySelector("#lightbox-stage");
const lightboxTrack = document.querySelector("#lightbox-track");
const lightboxImage = document.querySelector("#lightbox-image");
const lightboxTitle = document.querySelector("#lightbox-title");
const lightboxCounter = document.querySelector("#lightbox-counter");
const lightboxSlideshowButton = document.querySelector("#lightbox-slideshow");
const lightboxPrev = document.querySelector("#lightbox-prev");
const lightboxNext = document.querySelector("#lightbox-next");
const lightboxClose = document.querySelector("#lightbox-close");

const BATCH_SIZE = 20;
const SWIPE_THRESHOLD = 45;
const SLIDESHOW_INTERVAL_MS = 10000;

let allItems = [];
let activeItems = [];
let renderedCount = 0;
let activeCategory = "all";
let currentColumnCount = 0;
let masonryColumns = [];
let currentLightboxIndex = 0;
let lastFocusedElement = null;
let slideshowTimerId = null;
let loadObserver;

function formatTitle(fileName) {
  return fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function classifyItem(srcOrName) {
  const lower = srcOrName.toLowerCase();
  if (lower.includes("cupcake")) {
    return "cupcakes";
  }
  if (/(cookie|blondie|icecream|poke-balls)/.test(lower)) {
    return "cookies";
  }
  return "cakes";
}

function getColumnCount() {
  if (window.innerWidth <= 680) {
    return 2;
  }
  if (window.innerWidth <= 1024) {
    return 3;
  }
  return 4;
}

function setGalleryStatus(message) {
  if (galleryStatus) {
    galleryStatus.textContent = message;
  }
}

function getFilteredItems() {
  if (activeCategory === "all") {
    return allItems;
  }
  return allItems.filter((item) => item.category === activeCategory);
}

function updateGalleryControls() {
  if (!activeItems.length) {
    setGalleryStatus("No treats found in this category.");
    if (galleryLoadMore) {
      galleryLoadMore.hidden = true;
    }
    if (gallerySlideshowButton) {
      gallerySlideshowButton.disabled = true;
    }
    return;
  }

  const allLoaded = renderedCount >= activeItems.length;
  setGalleryStatus(`Showing ${renderedCount} of ${activeItems.length} treats`);

  if (galleryLoadMore) {
    galleryLoadMore.hidden = allLoaded;
    galleryLoadMore.disabled = allLoaded;
  }
  if (gallerySlideshowButton) {
    gallerySlideshowButton.disabled = activeItems.length < 2;
  }
}

function rebuildColumns() {
  if (!galleryRoot) {
    return;
  }

  currentColumnCount = getColumnCount();
  masonryColumns = [];
  galleryRoot.querySelectorAll(".masonry-column").forEach((col) => col.remove());

  for (let i = 0; i < currentColumnCount; i += 1) {
    const column = document.createElement("div");
    column.className = "masonry-column";
    galleryRoot.insertBefore(column, gallerySentinel);
    masonryColumns.push(column);
  }
}

function createThumbButton(item, index) {
  const button = document.createElement("button");
  const imageLoading = index < 8 ? "eager" : "lazy";

  button.type = "button";
  button.className = "thumb-button";
  button.dataset.index = String(index);
  button.innerHTML = `
    <span class="thumb-card">
      <img src="${item.src}" alt="${item.title}" loading="${imageLoading}" decoding="async">
      <strong>${item.title}</strong>
    </span>
  `;

  button.addEventListener("click", () => openLightbox(index, button));
  return button;
}

function renderNextBatch() {
  if (!galleryRoot || renderedCount >= activeItems.length) {
    updateGalleryControls();
    return;
  }

  if (!masonryColumns.length) {
    rebuildColumns();
  }

  const nextItems = activeItems.slice(renderedCount, renderedCount + BATCH_SIZE);
  nextItems.forEach((item, offset) => {
    const itemIndex = renderedCount + offset;
    const button = createThumbButton(item, itemIndex);
    const targetColumn = masonryColumns[itemIndex % masonryColumns.length];
    targetColumn.appendChild(button);
  });

  renderedCount += nextItems.length;
  updateGalleryControls();
}

function renderGrid() {
  if (!galleryRoot) {
    return;
  }

  activeItems = getFilteredItems();
  renderedCount = 0;
  rebuildColumns();
  renderNextBatch();
}

function redistributeOnResize() {
  const nextCount = getColumnCount();
  if (nextCount === currentColumnCount || !galleryRoot) {
    return;
  }

  const existingButtons = Array.from(galleryRoot.querySelectorAll(".thumb-button"))
    .sort((a, b) => Number(a.dataset.index) - Number(b.dataset.index));

  rebuildColumns();
  existingButtons.forEach((button, index) => {
    masonryColumns[index % masonryColumns.length].appendChild(button);
  });
}

function showLightboxItem(index) {
  if (!activeItems.length || !lightboxImage) {
    return;
  }

  const total = activeItems.length;
  currentLightboxIndex = ((index % total) + total) % total;

  while (renderedCount <= currentLightboxIndex && renderedCount < total) {
    renderNextBatch();
  }

  const item = activeItems[currentLightboxIndex];
  lightboxImage.src = item.src;
  lightboxImage.alt = item.title;
  lightboxTitle.textContent = item.title;
  lightboxCounter.textContent = `${currentLightboxIndex + 1} of ${total}`;
}

function updateSlideshowButton() {
  if (!lightboxSlideshowButton) {
    return;
  }

  const isPlaying = slideshowTimerId !== null;
  lightboxSlideshowButton.classList.toggle("is-playing", isPlaying);
  lightboxSlideshowButton.setAttribute("aria-pressed", String(isPlaying));
  lightboxSlideshowButton.textContent = isPlaying ? "Pause slideshow" : "Play slideshow";
}

function stopSlideshow() {
  if (slideshowTimerId !== null) {
    window.clearInterval(slideshowTimerId);
    slideshowTimerId = null;
  }
  updateSlideshowButton();
}

function scheduleSlideshowTick() {
  if (slideshowTimerId !== null) {
    window.clearInterval(slideshowTimerId);
  }
  slideshowTimerId = window.setInterval(() => {
    showLightboxItem(currentLightboxIndex + 1);
  }, SLIDESHOW_INTERVAL_MS);
}

function startSlideshow(startIndex = 0) {
  if (!activeItems.length) {
    return;
  }

  if (!lightbox || !lightbox.classList.contains("is-open")) {
    openLightbox(startIndex, gallerySlideshowButton);
  }

  scheduleSlideshowTick();
  updateSlideshowButton();
}

function toggleSlideshow() {
  if (slideshowTimerId !== null) {
    stopSlideshow();
  } else {
    startSlideshow(currentLightboxIndex);
  }
}

function openLightbox(index, trigger) {
  if (!lightbox || !activeItems.length) {
    return;
  }

  lastFocusedElement = trigger || document.activeElement;
  lightbox.classList.add("is-open");
  lightbox.setAttribute("aria-hidden", "false");
  document.body.classList.add("lightbox-open");

  showLightboxItem(index);
  updateSlideshowButton();
  if (lightboxClose) {
    lightboxClose.focus();
  }
}

function closeLightbox() {
  if (!lightbox || !lightbox.classList.contains("is-open")) {
    return;
  }

  stopSlideshow();
  lightbox.classList.remove("is-open");
  lightbox.setAttribute("aria-hidden", "true");
  document.body.classList.remove("lightbox-open");

  if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
    lastFocusedElement.focus();
  }
}

function stepLightbox(delta) {
  showLightboxItem(currentLightboxIndex + delta);
  if (slideshowTimerId !== null) {
    scheduleSlideshowTick();
  }
}

function setupControls() {
  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeCategory = button.dataset.category || "all";
      filterButtons.forEach((pill) => {
        const isActive = pill === button;
        pill.classList.toggle("is-active", isActive);
        pill.setAttribute("aria-pressed", String(isActive));
      });
      renderGrid();
    });
  });

  if (galleryLoadMore) {
    galleryLoadMore.addEventListener("click", renderNextBatch);
  }

  if (gallerySlideshowButton) {
    gallerySlideshowButton.addEventListener("click", () => startSlideshow(0));
  }

  window.addEventListener("resize", redistributeOnResize);

  if (gallerySentinel && galleryRoot && typeof IntersectionObserver !== "undefined") {
    loadObserver = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        renderNextBatch();
      }
    }, {
      root: null,
      rootMargin: "260px 0px",
    });
    loadObserver.observe(gallerySentinel);
  }
}

function setupLightboxEvents() {
  if (!lightbox) {
    return;
  }

  let suppressEdgeClick = false;
  let pointerStartX = null;
  let pointerDeltaX = 0;
  let activePointerId = null;

  if (lightboxClose) {
    lightboxClose.addEventListener("click", closeLightbox);
  }

  if (lightboxSlideshowButton) {
    lightboxSlideshowButton.addEventListener("click", toggleSlideshow);
  }

  lightbox.querySelectorAll("[data-lightbox-close]").forEach((el) => {
    el.addEventListener("click", closeLightbox);
  });

  if (lightboxPrev) {
    lightboxPrev.addEventListener("click", () => {
      if (suppressEdgeClick) {
        suppressEdgeClick = false;
        return;
      }
      stepLightbox(-1);
    });
  }

  if (lightboxNext) {
    lightboxNext.addEventListener("click", () => {
      if (suppressEdgeClick) {
        suppressEdgeClick = false;
        return;
      }
      stepLightbox(1);
    });
  }

  if (lightboxStage && lightboxTrack) {
    lightboxStage.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 && event.pointerType === "mouse") {
        return;
      }
      activePointerId = event.pointerId;
      pointerStartX = event.clientX;
      pointerDeltaX = 0;
      lightboxTrack.classList.add("is-dragging");
    });

    lightboxStage.addEventListener("pointermove", (event) => {
      if (activePointerId !== event.pointerId || pointerStartX === null) {
        return;
      }
      pointerDeltaX = event.clientX - pointerStartX;
      if (Math.abs(pointerDeltaX) > 8) {
        lightboxTrack.style.transform = `translateX(${pointerDeltaX * 0.45}px)`;
      }
    });

    const finishSwipe = (event) => {
      if (activePointerId !== event.pointerId || pointerStartX === null) {
        return;
      }

      const delta = pointerDeltaX;
      activePointerId = null;
      pointerStartX = null;
      pointerDeltaX = 0;
      lightboxTrack.classList.remove("is-dragging");
      lightboxTrack.style.transform = "";

      if (Math.abs(delta) >= SWIPE_THRESHOLD) {
        suppressEdgeClick = true;
        window.setTimeout(() => {
          suppressEdgeClick = false;
        }, 80);
        stepLightbox(delta < 0 ? 1 : -1);
      }
    };

    lightboxStage.addEventListener("pointerup", finishSwipe);
    lightboxStage.addEventListener("pointercancel", finishSwipe);
  }

  document.addEventListener("keydown", (event) => {
    if (!lightbox.classList.contains("is-open")) {
      return;
    }

    if (event.key === "Escape") {
      closeLightbox();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepLightbox(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      stepLightbox(1);
    }
  });
}

function normalizeItems(rawItems) {
  return rawItems.map((item) => ({
    src: item.src,
    title: item.title,
    category: item.category || classifyItem(item.src),
  }));
}

async function loadLocalManifest() {
  const response = await fetch("assets/gallery/manifest.json");
  if (!response.ok) {
    throw new Error("Local manifest not found.");
  }

  const files = await response.json();
  if (!Array.isArray(files) || !files.length) {
    throw new Error("Local manifest is empty.");
  }

  return files
    .filter((name) => /\.(png|jpe?g|webp|gif|svg)$/i.test(name))
    .map((name) => ({
      src: `assets/gallery/${name}`,
      title: formatTitle(name),
      category: classifyItem(name),
    }));
}

async function loadRepoGallery() {
  const endpoint = "https://api.github.com/repos/johnnaojo/goodbatterbakeshop.github.io/contents/assets/gallery";
  const response = await fetch(endpoint, {
    headers: {
      Accept: "application/vnd.github+json",
    },
  });

  if (!response.ok) {
    throw new Error("Gallery folder could not be loaded from GitHub.");
  }

  const data = await response.json();
  const images = data
    .filter((item) => item.type === "file" && /\.(png|jpe?g|webp|gif|svg)$/i.test(item.name))
    .map((item) => ({
      src: item.download_url,
      title: formatTitle(item.name),
      category: classifyItem(item.name),
    }));

  if (!images.length) {
    throw new Error("No images returned from GitHub.");
  }

  return images;
}

async function loadGallery() {
  const isLocalHost = ["localhost", "127.0.0.1", ""].includes(window.location.hostname);

  if (isLocalHost) {
    try {
      return await loadLocalManifest();
    } catch {
      // Fall through to remote/fallback.
    }
  }

  try {
    return await loadRepoGallery();
  } catch {
    try {
      return await loadLocalManifest();
    } catch {
      return normalizeItems(fallbackImages);
    }
  }
}

setupControls();
setupLightboxEvents();

loadGallery().then((items) => {
  allItems = normalizeItems(items);
  renderGrid();
});
