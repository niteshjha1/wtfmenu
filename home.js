import { db } from "./js/firebase-config.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const VALUE_ICONS = [
  '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>',
  '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
  '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
  '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>'
];

async function loadRemoteSiteConfig(defaultConfig) {
  try {
    const docSnap = await getDoc(doc(db, "settings", "site_settings"));
    if (docSnap.exists()) {
      return { ...defaultConfig, ...docSnap.data() };
    }
  } catch (error) {
    console.warn("// Home Page: Unable to fetch dynamic site settings", error);
  }
  return defaultConfig;
}

async function syncMenuPreviewFan() {
  const fanContainer = document.getElementById("homeMenuPreview");
  if (!fanContainer) return;

  try {
    const menuSnap = await getDoc(doc(db, "menu", "dynamic_cards"));
    if (menuSnap.exists() && Array.isArray(menuSnap.data()?.pages)) {
      const pages = [...menuSnap.data().pages]
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .filter((p) => p.url && p.url.trim() !== "")
        .slice(0, 3);

      if (pages.length >= 2) {
        const imgs = fanContainer.querySelectorAll("img");
        pages.forEach((page, i) => {
          if (imgs[i]) {
            const preload = new Image();
            preload.onload = () => {
              imgs[i].src = page.url;
              imgs[i].alt = page.title || `Wht D Fork menu page ${i + 1}`;
            };
            preload.src = page.url;
          }
        });
      }
    }
  } catch (error) {
    console.warn("// Home Page: Keeping default menu fan preview.", error);
  }
}

function initScrollReveal() {
  const reveals = document.querySelectorAll(".reveal");
  if (!reveals.length || !("IntersectionObserver" in window)) {
    reveals.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );

  reveals.forEach((el) => observer.observe(el));
}

function initGalleryLightbox() {
  const modal = document.getElementById("homeGalleryModal");
  const modalImg = document.getElementById("homeGalleryImg");
  const modalCaption = document.getElementById("homeGalleryCaption");
  const closeBtn = document.getElementById("homeGalleryClose");
  if (!modal || !modalImg) return;

  const close = () => {
    modal.hidden = true;
    document.body.style.overflow = "";
  };

  closeBtn?.addEventListener("click", close);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) close();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.hidden) close();
  });

  document.getElementById("galleryGrid")?.addEventListener("click", (e) => {
    const figure = e.target.closest(".gallery-item");
    if (!figure) return;
    const img = figure.querySelector("img");
    const caption = figure.querySelector("span")?.textContent || img?.alt || "";
    if (!img) return;
    modalImg.src = img.src;
    modalImg.alt = caption;
    if (modalCaption) modalCaption.textContent = caption;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
  });
}

function renderHome(config) {
  const setText = (selector, value) =>
    document.querySelectorAll(selector).forEach((el) => (el.textContent = value));

  setText('[data-site="name"]', config.name);
  setText('[data-site="shortDescription"]', config.shortDescription);
  setText('[data-site="heroEyebrow"]', config.heroEyebrow);
  setText('[data-site="heroTitle"]', config.heroTitle);
  setText('[data-site="heroText"]', config.heroText);
  setText('[data-site="aboutText"]', config.aboutText);
  setText('[data-site="address"]', config.address);
  document.title = `${config.name} | ${config.shortDescription}`;

  const announcementEl = document.querySelector("#announcement");
  if (announcementEl) announcementEl.textContent = config.announcement || "";

  const ratingEl = document.querySelector("#ratingText");
  if (ratingEl) ratingEl.textContent = config.rating;

  const yearEl = document.querySelector("#year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const phoneHref = `tel:${(config.phone || "").replace(/\s/g, "")}`;
  const whatsappHref = `https://wa.me/${config.whatsappNumber}`;

  ["#heroMap", "#directionsLink", "#homeMap"].forEach((id) => {
    const anchor = document.querySelector(id);
    if (anchor && config.mapUrl) anchor.href = config.mapUrl;
  });

  const callLink = document.querySelector("#callLink");
  if (callLink) callLink.href = phoneHref;

  const footerWhatsapp = document.querySelector("#footerWhatsapp");
  if (footerWhatsapp) footerWhatsapp.href = whatsappHref;

  const homeWhatsapp = document.querySelector("#homeWhatsapp");
  if (homeWhatsapp) homeWhatsapp.href = whatsappHref;

  const footerEmail = document.querySelector("#footerEmail");
  if (footerEmail) {
    footerEmail.href = `mailto:${config.email}`;
    footerEmail.textContent = config.email;
  }

  const whatsappFloat = document.querySelector("#whatsappFloat");
  if (whatsappFloat) whatsappFloat.href = whatsappHref;

  const valuesEl = document.querySelector("#values");
  if (valuesEl && Array.isArray(config.values)) {
    valuesEl.innerHTML = config.values
      .map(
        ([, title, text], idx) => `
          <article class="value-card">
            <div class="value-icon">${VALUE_ICONS[idx % VALUE_ICONS.length]}</div>
            <h3>${title}</h3>
            <p>${text}</p>
          </article>
        `
      )
      .join("");
  }

  const favouriteGrid = document.querySelector("#favouriteGrid");
  if (favouriteGrid && Array.isArray(config.favourites)) {
    favouriteGrid.innerHTML = config.favourites
      .map(
        (item) => `
          <article class="food-card">
            <div class="food-media">
              <img src="${item.image}" alt="${item.name}" loading="lazy">
            </div>
            <div class="food-content">
              <div class="food-meta">
                <h3>${item.name}</h3>
                <span class="price">${item.price}</span>
              </div>
              <p>${item.description}</p>
            </div>
          </article>
        `
      )
      .join("");
  }

  const galleryGrid = document.querySelector("#galleryGrid");
  if (galleryGrid && Array.isArray(config.gallery)) {
    galleryGrid.innerHTML = config.gallery
      .map(
        ([image, caption]) => `
          <figure class="gallery-item">
            <img src="${image}" alt="${caption}" loading="lazy">
            <span>${caption}</span>
          </figure>
        `
      )
      .join("");
  }

  const hoursEl = document.querySelector("#hours");
  if (hoursEl && Array.isArray(config.hours)) {
    hoursEl.innerHTML = config.hours
      .map(([days, times]) => `<div><span>${days}</span><span>${times}</span></div>`)
      .join("");
  }

  const socialIcons = {
    Instagram:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"></rect><circle cx="12" cy="12" r="4"></circle><circle cx="17.4" cy="6.6" r="1"></circle></svg>',
    Facebook:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h3V4h-3c-3.1 0-5 1.9-5 5v3H6v4h3v5h4v-5h3l1-4h-4V9c0-.7.3-1 1-1Z"></path></svg>',
    YouTube:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.2 7.2a2.7 2.7 0 0 0-1.9-1.9C17.7 5 12 5 12 5s-5.7 0-7.3.3A2.7 2.7 0 0 0 2.8 7.2 28 28 0 0 0 2.5 12c0 1.6.1 3.2.3 4.8a2.7 2.7 0 0 0 1.9 1.9C6.3 19 12 19 12 19s5.7 0 7.3-.3a2.7 2.7 0 0 0 1.9-1.9c.2-1.6.3-3.2.3-4.8 0-1.6-.1-3.2-.3-4.8ZM10 15.5v-7l6 3.5-6 3.5Z"></path></svg>'
  };

  const socialLinks = Object.entries(config.socials || {})
    .filter(([, url]) => Boolean(url))
    .map(
      ([name, url]) =>
        `<a href="${url}" target="_blank" rel="noopener" aria-label="Visit our ${name}">${socialIcons[name] || ""}<span>${name}</span></a>`
    )
    .join("");

  const socialsEl = document.querySelector("#socials");
  if (socialsEl) socialsEl.innerHTML = socialLinks;

  const homeInstagram = document.querySelector("#homeInstagram");
  if (homeInstagram && config.socials?.Instagram) {
    homeInstagram.href = config.socials.Instagram;
    homeInstagram.innerHTML = `${socialIcons.Instagram}<span>Instagram</span>`;
  }
  const homeFacebook = document.querySelector("#homeFacebook");
  if (homeFacebook && config.socials?.Facebook) {
    homeFacebook.href = config.socials.Facebook;
    homeFacebook.innerHTML = `${socialIcons.Facebook}<span>Facebook</span>`;
  }
  const homeYoutube = document.querySelector("#homeYoutube");
  if (homeYoutube && config.socials?.YouTube) {
    homeYoutube.href = config.socials.YouTube;
    homeYoutube.innerHTML = `${socialIcons.YouTube}<span>YouTube</span>`;
  }

  const nav = document.querySelector(".mobile-nav");
  const scrim = document.querySelector(".nav-scrim");
  const toggle = document.querySelector(".menu-toggle");
  if (nav && scrim && toggle && !toggle.dataset.bound) {
    toggle.dataset.bound = "true";
    const close = () => {
      nav.classList.remove("open");
      scrim.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
      document.body.style.overflow = "";
    };
    toggle.addEventListener("click", () => {
      nav.classList.add("open");
      scrim.classList.add("open");
      toggle.setAttribute("aria-expanded", "true");
      document.body.style.overflow = "hidden";
    });
    const closeBtn = document.querySelector(".close-nav");
    if (closeBtn) closeBtn.addEventListener("click", close);
    scrim.addEventListener("click", close);
    nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", close));
  }
}

(async () => {
  const defaultConfig = window.SITE_CONFIG;
  if (!defaultConfig) return;
  renderHome(defaultConfig);
  initScrollReveal();
  initGalleryLightbox();

  const remoteConfig = await loadRemoteSiteConfig(defaultConfig);
  if (remoteConfig !== defaultConfig) {
    renderHome(remoteConfig);
  }
  syncMenuPreviewFan();
})();
