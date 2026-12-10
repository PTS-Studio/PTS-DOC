// GITHUB ===================================================================================================
const REPO_BASE_URL = [
    "https://raw",".githubusercontent.com","/PTS-Studio/PTS-DOC/main/"
].join("");

// JSON =====================================================================================================
const DOCS_TREE = [
    { title: "1. О системе", path: "documentation/PTS-HELP/1_intro.md" },
    { title: "2. Настройка", path: "documentation/PTS-HELP/2_customize.md" },
    {
        title: "3. Начало работы",
        children: [
            { title: "Аналитика", path: "documentation/PTS-HELP/3_startwork/analytics.md" },
            { title: "Заявки", path: "documentation/PTS-HELP/3_startwork/requests.md" }
        ]
    },
    { title: "4. Поддержка", path: "documentation/PTS-HELP/4_support.md" }
];

// ВЫГРУЗКА ДАННЫХ ==========================================================================================
async function loadDocument(relativePath) {
    const contentContainer = document.querySelector(".content") || document.getElementById("content");
    const cleanPath = relativePath.replace(/^\/+/, "");
    const fullUrl = REPO_BASE_URL + cleanPath;

    try {
        const response = await fetch(fullUrl);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        let markdownText = await response.text();

        // ПОЛНЫЙ URL РЕПОЗИТОРИЯ images/
        markdownText = markdownText.replace(/\((\.?\/)?images\//g, `(${REPO_BASE_URL}images/`);
        markdownText = markdownText.replace(/src=["'](\.?\/)?images\//g, `src="${REPO_BASE_URL}images/`);

        // ОТРИСОВКА .MD
        if (typeof marked !== "undefined") {
            contentContainer.innerHTML = 
            marked.parse(markdownText);
        } else {
            contentContainer.innerHTML = 
            `<pre>${escapeHtml(markdownText)}</pre>`;
        }
        buildTableOfContents(contentContainer);
        updateActiveNode(cleanPath);

    // ОШИБКА ЗАГРУЗКИ
    } catch (error) {
        contentContainer.innerHTML = 
        `<div class="error">
            <b>Не удалось загрузить «${cleanPath}»:</b> ${error.message}<br>
            <small>Адрес запроса: <a href="${fullUrl}" target="_blank">${fullUrl}</a></small>
        </div>`;
    }
}

// ГЕНЕРАЦИЯ ДЕРЕВА МЕНЮ ====================================================================================
function buildSidebarTree() {
    const treeContainer = document.querySelector(".tree") || document.getElementById("menu");
    if (!treeContainer) return;

    treeContainer.innerHTML = "";
    function renderItems(items, parentUl) {
        items.forEach(item => {
            const li = document.createElement("li");
            const nodeDiv = document.createElement("div");
            nodeDiv.className = item.children ? "node" : "node leaf";

            const toggle = document.createElement("span");
            toggle.className = "toggle open";
            toggle.textContent = "▶";
            nodeDiv.appendChild(toggle);

            const label = document.createElement("span");
            label.textContent = item.title;
            nodeDiv.appendChild(label);

            li.appendChild(nodeDiv);

            if (item.children) {
                const subUl = document.createElement("ul");
                renderItems(item.children, subUl);
                li.appendChild(subUl);

                nodeDiv.addEventListener("click", () => {
                    toggle.classList.toggle("open");
                    subUl.classList.toggle("collapsed");
                });
            } else if (item.path) {
                nodeDiv.dataset.path = item.path;
                nodeDiv.addEventListener("click", () => loadDocument(item.path));
            }
            parentUl.appendChild(li);
        });
    }
    renderItems(DOCS_TREE, treeContainer);
}

// ВЫБОР ЭЛЕМЕНТА В ЛЕВОМ МЕНЮ ==============================================================================
function updateActiveNode(activePath) {
    document.querySelectorAll(".tree .node").forEach(node => {
        node.classList.toggle("active", node.dataset.path === activePath);
    });
}

// ГЕНЕРАЦИЯ ПРАВОГО МЕНЮ ===================================================================================
function buildTableOfContents(contentContainer) {
    const tocList = document.querySelector(".toc ul");
    if (!tocList) return;
    tocList.innerHTML = "";
    const headings = contentContainer.querySelectorAll("h2, h3");

    headings.forEach((h, index) => {
        if (!h.id) h.id = `section-${index}`;
        const li = document.createElement("li");
        const a = document.createElement("a");

        a.href = `#${h.id}`;
        a.textContent = h.textContent.replace(/\{#.*?\}/g, "").trim();

        if (h.tagName === "H3") a.className = "level-3";
        a.addEventListener("click", (e) => {
            e.preventDefault();
            h.scrollIntoView({ behavior: "smooth" });
        });
        li.appendChild(a);
        tocList.appendChild(li);
    });
}

function escapeHtml(text) {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

document.addEventListener("DOMContentLoaded", () => {
    buildSidebarTree();
    loadDocument("documentation/PTS-HELP/1_intro.md");
});
