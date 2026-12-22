import { auth, db, storage } from "../firebase-config.js";
import { doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";

const MAX_PAGES = 10;
let menuPages = [];
const selectedFiles = {};

function autoIndexPages(pages) {
    return pages.map((page, index) => ({
        ...page,
        order: index
    }));
}

async function safeDeleteStorageFile(storagePath) {
    if (!storagePath) return;
    try {
        const storageRef = ref(storage, storagePath);
        await deleteObject(storageRef);
        console.log(`// Firebase Storage: Successfully deleted [${storagePath}]`);
    } catch (error) {
        console.warn(`// Firebase Storage Cleanup Warning: ${error.message}`);
    }
}

async function savePagesToFirestore() {
    try {
        window.showAdminLoader("Saving menu pages...");
        const menuDocRef = doc(db, "menu", "dynamic_cards");
        const pagesToSave = autoIndexPages(menuPages).map(page => ({
            id: page.id,
            order: page.order,
            title: page.title || "",
            url: page.url || "",
            storagePath: page.storagePath || "",
            uploadedBy: page.uploadedBy || "",
            uploadedAt: page.uploadedAt || ""
        }));

        await setDoc(menuDocRef, { pages: pagesToSave }, { merge: true });
        console.log(`// Dynamic menu saved with ${pagesToSave.length} pages.`);
    } catch (error) {
        console.error("// Error saving dynamic menu to Firestore:", error);
    } finally {
        window.hideAdminLoader();
    }
}

window.savePagesToFirestore = savePagesToFirestore;

export async function loadDynamicMenu() {
    try {
        const menuDocRef = doc(db, "menu", "dynamic_cards");
        const docSnap = await getDoc(menuDocRef);

        if (docSnap.exists() && Array.isArray(docSnap.data().pages) && docSnap.data().pages.length > 0) {
            const rawPages = docSnap.data().pages;
            const normalizedPages = rawPages.map((page) => ({
                id: page.id || `page_${Date.now()}`,
                order: typeof page.order === "number" ? page.order : 0,
                title: page.title || "",
                url: page.url || "",
                storagePath: page.storagePath || "",
                uploadedBy: page.uploadedBy || "",
                uploadedAt: page.uploadedAt || ""
            }));

            normalizedPages.sort((a, b) => a.order - b.order);
            menuPages = autoIndexPages(normalizedPages);
            console.log(`// Dynamic menu loaded with ${menuPages.length} pages.`);
        } else {
            menuPages = [
                { id: "page_1", order: 0, title: "", url: "", storagePath: "", uploadedBy: "", uploadedAt: "" }
            ];
            console.log("// No dynamic cards document found in Firestore. Created default cover card.");
            await savePagesToFirestore();
        }

        renderMenuGrid();
    } catch (error) {
        console.error("// Error fetching dynamic menu data:", error);
    }
}

function escapeAttr(val) {
    return String(val || "")
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function renderMenuGrid() {
    const gridContainer = document.getElementById("menuGridContainer");
    if (!gridContainer) return;

    menuPages = autoIndexPages(menuPages);

    gridContainer.innerHTML = menuPages.map((page, index) => `
        <article class="menu-card" id="card-${page.id}"
            ondragover="window.handleCardDragOver(event, '${page.id}')"
            ondragleave="window.handleCardDragLeave(event, '${page.id}')"
            ondrop="window.handleCardDrop(event, '${page.id}')">

            <div class="menu-card-top">
                <div class="menu-slot-controls">
                    <span class="slot-badge">Page ${index + 1}</span>
                    <button type="button" class="slot-move-btn" title="Move earlier" ${index === 0 ? "disabled" : ""} onclick="window.movePage('${page.id}', ${index - 1})">↑</button>
                    <button type="button" class="slot-move-btn" title="Move later" ${index === menuPages.length - 1 ? "disabled" : ""} onclick="window.movePage('${page.id}', ${index + 1})">↓</button>
                    <select class="slot-order-select" aria-label="Change page position" onchange="window.movePage('${page.id}', parseInt(this.value, 10))">
                        ${menuPages.map((_, targetIndex) => `
                            <option value="${targetIndex}" ${targetIndex === index ? "selected" : ""}>
                                Pos ${targetIndex + 1}
                            </option>
                        `).join('')}
                    </select>
                </div>

                ${menuPages.length > 1 ? `<button type="button" class="slot-delete-btn" onclick="window.deletePage('${page.id}')">Delete</button>` : ''}
            </div>

            <input
                type="text"
                class="menu-title-input"
                id="title-${page.id}"
                value="${escapeAttr(page.title)}"
                placeholder="Optional label (e.g. Pizzas, Momos, Drinks)"
                onchange="window.updatePageTitle('${page.id}', this.value)"
            />

            <div class="image-preview" onclick="${page.url ? `window.openImageModal('${page.url}')` : `document.getElementById('file-${page.id}').click()`}">
                ${page.url
                    ? `<img src="${page.url}" alt="${escapeAttr(page.title || `Menu Page ${index + 1}`)}" title="Click to preview full screen" />`
                    : `<div class="drop-hint"><strong>Drop menu image here</strong>or click to browse</div>`}
            </div>

            <div class="card-meta">
                ${page.uploadedBy
                    ? `Uploaded by ${escapeAttr(page.uploadedBy)}<br>${escapeAttr(page.uploadedAt)}`
                    : `Empty slot — drop or pick a menu image to publish`}
            </div>

            <div class="card-actions">
                <input type="file" id="file-${page.id}" accept="image/*" class="file-input" onchange="window.handleFileSelect('${page.id}', event)" />
                <button type="button" class="upload-btn" onclick="document.getElementById('file-${page.id}').click()">Choose Image</button>
                <button type="button" class="save-btn" id="btn-${page.id}" disabled onclick="window.uploadPageImage('${page.id}')">Save &amp; Publish</button>
            </div>
            <div class="status-msg" id="status-${page.id}"></div>
        </article>
    `).join("");

    const addBtn = document.getElementById("addPageBtn");
    if (addBtn) {
        addBtn.disabled = menuPages.length >= MAX_PAGES;
        addBtn.textContent = menuPages.length >= MAX_PAGES
            ? `Max Limit Reached (${MAX_PAGES}/${MAX_PAGES})`
            : `+ Add New Page (${menuPages.length}/${MAX_PAGES})`;
        addBtn.style.opacity = menuPages.length >= MAX_PAGES ? "0.6" : "1";
        addBtn.style.cursor = menuPages.length >= MAX_PAGES ? "not-allowed" : "pointer";
    }
}

function previewSelectedFile(pageId, file) {
    if (!file || !file.type.startsWith("image/")) return;

    selectedFiles[pageId] = file;
    const saveBtn = document.getElementById(`btn-${pageId}`);
    const statusMsg = document.getElementById(`status-${pageId}`);
    if (saveBtn) saveBtn.disabled = false;
    if (statusMsg) {
        statusMsg.classList.remove("error");
        statusMsg.textContent = "Image ready — click Save & Publish";
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        const cardElement = document.getElementById(`card-${pageId}`);
        if (cardElement) {
            const previewContainer = cardElement.querySelector(".image-preview");
            if (previewContainer) {
                previewContainer.innerHTML = `<img src="${e.target.result}" title="Click to preview full screen" />`;
                previewContainer.onclick = () => window.openImageModal(e.target.result);
            }
        }
    };
    reader.readAsDataURL(file);
}

// Global Window Handlers
window.addPage = async function() {
    if (menuPages.length >= MAX_PAGES) return;

    const newPage = {
        id: `page_${Date.now()}`,
        order: menuPages.length,
        title: "",
        url: "",
        storagePath: "",
        uploadedBy: "",
        uploadedAt: ""
    };

    menuPages.push(newPage);
    if (typeof window.savePagesToFirestore === "function") {
        await window.savePagesToFirestore();
    }
    renderMenuGrid();
};

window.updatePageTitle = async function(pageId, newTitle) {
    const page = menuPages.find(p => p.id === pageId);
    if (!page) return;
    page.title = (newTitle || "").trim();
    if (typeof window.savePagesToFirestore === "function") {
        await window.savePagesToFirestore();
    }
    const statusMsg = document.getElementById(`status-${pageId}`);
    if (statusMsg) {
        statusMsg.classList.remove("error");
        statusMsg.textContent = "Label saved!";
    }
};

window.movePage = async function(pageId, newIndex) {
    const currentIndex = menuPages.findIndex(p => p.id === pageId);
    if (currentIndex === -1 || newIndex < 0 || newIndex >= menuPages.length || newIndex === currentIndex) return;

    const [movedPage] = menuPages.splice(currentIndex, 1);
    menuPages.splice(newIndex, 0, movedPage);

    if (typeof window.savePagesToFirestore === "function") {
        await window.savePagesToFirestore();
    }
    renderMenuGrid();
};

window.deletePage = async function(pageId) {
    if (!confirm("Are you sure you want to delete this menu page?")) return;

    const pageToDelete = menuPages.find(p => p.id === pageId);
    if (pageToDelete && pageToDelete.storagePath) {
        await safeDeleteStorageFile(pageToDelete.storagePath);
    }

    menuPages = menuPages.filter(p => p.id !== pageId);
    delete selectedFiles[pageId];

    if (typeof window.savePagesToFirestore === "function") {
        await window.savePagesToFirestore();
    }
    renderMenuGrid();
};

window.handleCardDragOver = function(event, pageId) {
    event.preventDefault();
    const card = document.getElementById(`card-${pageId}`);
    if (card) card.classList.add("is-dragover");
};

window.handleCardDragLeave = function(event, pageId) {
    const card = document.getElementById(`card-${pageId}`);
    if (card) card.classList.remove("is-dragover");
};

window.handleCardDrop = function(event, pageId) {
    event.preventDefault();
    const card = document.getElementById(`card-${pageId}`);
    if (card) card.classList.remove("is-dragover");
    const file = event.dataTransfer?.files?.[0];
    if (file) previewSelectedFile(pageId, file);
};

window.handleFileSelect = function(pageId, event) {
    const file = event.target.files[0];
    if (file) previewSelectedFile(pageId, file);
};

window.uploadPageImage = async function(pageId) {
    const file = selectedFiles[pageId];
    const user = auth.currentUser;
    if (!file || !user) return;

    const saveBtn = document.getElementById(`btn-${pageId}`);
    const statusMsg = document.getElementById(`status-${pageId}`);
    if (saveBtn) saveBtn.disabled = true;
    if (statusMsg) {
        statusMsg.classList.remove("error");
        statusMsg.textContent = "Uploading...";
    }

    const page = menuPages.find(p => p.id === pageId);
    if (!page) {
        console.error("// Error: page not found for upload", pageId);
        if (statusMsg) {
            statusMsg.classList.add("error");
            statusMsg.textContent = "Upload failed.";
        }
        if (saveBtn) saveBtn.disabled = false;
        return;
    }

    const titleInput = document.getElementById(`title-${pageId}`);
    if (titleInput) {
        page.title = titleInput.value.trim();
    }

    if (page.storagePath) {
        await safeDeleteStorageFile(page.storagePath);
    }

    const timestamp = Date.now();
    const extension = file.name.split('.').pop().toLowerCase() || 'img';
    const storagePath = `menu/${pageId}_${timestamp}.${extension}`;
    const storageRef = ref(storage, storagePath);

    try {
        const snapshot = await uploadBytes(storageRef, file);
        const downloadURL = await getDownloadURL(snapshot.ref);

        page.url = downloadURL;
        page.uploadedBy = user.email;
        page.uploadedAt = new Date().toLocaleString();
        page.storagePath = storagePath;

        await savePagesToFirestore();

        if (statusMsg) statusMsg.textContent = "Saved & published!";
        selectedFiles[pageId] = null;
        renderMenuGrid();
    } catch (error) {
        console.error("// Error uploading image:", error);
        if (statusMsg) {
            statusMsg.classList.add("error");
            statusMsg.textContent = "Upload failed.";
        }
    } finally {
        if (saveBtn) saveBtn.disabled = false;
    }
};