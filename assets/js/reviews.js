const REVIEWS_CSV_PATH = "assets/reviews.csv";

const fallbackReviews = [
  {
    author: "Danielle R.",
    review: "The cake looked incredible and tasted even better. Everyone at the party asked where it came from.",
    featured: true,
  },
  {
    author: "Melissa T.",
    review: "Our cupcakes were polished, adorable, and perfectly on theme. Ordering was easy from start to finish.",
    featured: true,
  },
  {
    author: "Jordan K.",
    review: "Good Batter nailed the design and the butter pecan flavor was a huge hit.",
    featured: true,
  },
];

function parseCsvRows(rawText) {
  const text = rawText.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field.trim());
      field = "";
    } else if (char === "\r" || char === "\n") {
      if (char === "\r" && text[i + 1] === "\n") {
        i += 1;
      }
      row.push(field.trim());
      if (row.some((cell) => cell !== "")) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell !== "")) {
    rows.push(row);
  }

  return rows;
}

function parseReviewsCsv(rawText) {
  const rows = parseCsvRows(rawText);
  if (rows.length < 2) {
    return [];
  }

  const headers = rows[0].map((header) => header.toLowerCase());
  const authorIndex = headers.findIndex((h) => ["author", "name", "customer"].includes(h));
  const reviewIndex = headers.findIndex((h) => ["review", "quote", "text", "comment", "feedback"].includes(h));
  const featuredIndex = headers.findIndex((h) => ["featured", "home", "highlight"].includes(h));

  if (authorIndex === -1 || reviewIndex === -1) {
    return [];
  }

  return rows
    .slice(1)
    .map((cells) => {
      const author = (cells[authorIndex] || "").trim();
      const review = (cells[reviewIndex] || "").trim();
      const featuredRaw = featuredIndex >= 0 ? (cells[featuredIndex] || "").trim().toLowerCase() : "";
      const featured = ["yes", "true", "1", "y"].includes(featuredRaw);
      return { author, review, featured };
    })
    .filter((entry) => entry.author && entry.review);
}

function selectReviews(reviews, mode, limit) {
  if (mode !== "featured") {
    return reviews;
  }

  const maxCount = Number.isFinite(limit) && limit > 0 ? limit : 3;
  const featured = reviews.filter((item) => item.featured);
  if (featured.length >= maxCount) {
    return featured.slice(0, maxCount);
  }

  const extras = reviews.filter((item) => !item.featured).slice(0, maxCount - featured.length);
  return [...featured, ...extras];
}

function renderReviews(container, reviews) {
  const mode = container.dataset.reviewsMode || "all";
  const limit = Number.parseInt(container.dataset.reviewsLimit || "3", 10);
  const selected = selectReviews(reviews, mode, limit);
  const moreCard = container.querySelector("[data-reviews-more]");

  container.querySelectorAll(".review-card").forEach((card) => card.remove());

  selected.forEach((item) => {
    const article = document.createElement("article");
    article.className = "review-card";

    const quote = document.createElement("p");
    quote.textContent = item.review;

    const author = document.createElement("strong");
    author.textContent = item.author;

    article.append(quote, author);

    if (moreCard) {
      container.insertBefore(article, moreCard);
    } else {
      container.appendChild(article);
    }
  });
}

async function initReviews() {
  const containers = document.querySelectorAll("[data-reviews-grid]");
  if (!containers.length) {
    return;
  }

  let reviews = [];
  try {
    const response = await fetch(REVIEWS_CSV_PATH, { cache: "no-store" });
    if (!response.ok) {
      throw new Error("Could not load reviews CSV.");
    }
    const text = await response.text();
    reviews = parseReviewsCsv(text);
  } catch {
    reviews = fallbackReviews;
  }

  if (!reviews.length) {
    reviews = fallbackReviews;
  }

  containers.forEach((container) => renderReviews(container, reviews));
}

initReviews();
