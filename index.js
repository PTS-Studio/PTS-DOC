// GITHUB ===================================================================================================
const REPO_OWNER = "PTS-Studio";
const REPO_NAME  = "PTS-DOC";
const REPO_BRANCH = "main";
const REPO_BASE_URL = `https://raw.githubusercontent.com/${REPO_OWNER}/${REPO_NAME}/${REPO_BRANCH}/`;
const API_TREE_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/git/trees/${REPO_BRANCH}?recursive=1`;

// Корень, внутри которого лежат проекты
const DOCS_ROOT = "documentation";

// =========================================================================================================
// ЗАГРУЗКА СТРУКТУРЫ РЕПОЗИТОРИЯ
// =========================================================================================================
async function fetchRepoTree() {
    const res = await fetch(API_TREE_URL);
    if (!res.ok) throw new Error(`GitHub API: HTTP ${res.status}`);
    const data = await res.json();
    return data.tree
        .filter(item => item.type === "blob" && item.path.endsWith(".md"))
        .map(item => item.path);
}

// =========================================================================================================
// ПОСТРОЕНИЕ ДЕРЕВА ПО ПРОЕКТАМ
// =========================================================================================================
function buildDocsTree(mdPaths) {
    // Группируем: projects[projectName] = [относительные пути]
    const projects = {};

    mdPaths.forEach(fullPath => {
        // Ожидаем: documentation/<project>/<...>.md
        if (!fullPath.startsWith(DOCS_ROOT + "/")) return;
        const rel = fullPath.slice(DOCS_ROOT.length + 1);
        const slash = rel.indexOf("/");
        if (slash === -1) return; // md прямо в documentation/ — игнорируем
        const project = rel.slice(0, slash);
        const inner   = rel.slice(slash + 1);

        if (!projects[project]) projects[project] = [];
        projects[project].push(inner);
    });

    // Превращаем плоские списки во вложенные узлы
    const tree = [];

    Object.keys(projects).sort().forEach(projectName => {
        const files = projects[projectName].sort();
        const rootNode = {
            title: projectName,
            children: buildNestedChildren(files, `${DOCS_ROOT}/${projectName}/`)
        };
        tree.push(rootNode);
    });

    return tree;
}

function buildNestedChildren(files, basePath) {
    // files — список относительных путей внутри проекта
    // Возвращает массив узлов (файлы + подпапки), рекурсивно
    const folderMap = {}; // folder -> files[]
    const rootFiles = [];

    files.forEach(f => {
        const slash = f.indexOf("/");
        if (slash === -1) {
            rootFiles.push(f);
        } else {
            const folder = f.slice(0, slash);
            const rest   = f.slice(slash + 1);
            if (!folderMap[folder]) folderMap[folder] = [];
            folderMap[folder].push(rest);
        }
    });

    const result = [];

    // Файлы текущего уровня
    rootFiles.sort().forEach(f => {
        result.push({
            title: prettifyName(f.replace(/\.md$/, "")),
            path: basePath + f
        });
    });

    // Подпапки
    Object.keys(folderMap).sort().forEach(folder => {
        result.push({
            title: prettifyName(folder),
            children: buildNestedChildren(folderMap[folder], basePath + folder + "/")
        });
    });

    return result;
}

function prettifyName(name) {
    // "1_intro" -> "1. Intro", "2_customize" -> "2. Customize"
    return name
        .replace(/_/g, " ")
        .replace(/^(\d+)\s+/, "$1. ");
}

// =========================================================================================================
// ВЫГРУЗКА ДАННЫХ
// =========================================================================================================
async function loadDocument(relativePath) {
    const contentContainer = document.getElementById("content");
    const cleanPath = relativePath.replace(/^\/+/, "");
    const fullUrl = REPO_BASE_URL + cleanPath;

    try {
        const response = await fetch(fullUrl);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        let markdownText = await response.text();

        // Абсолютные URL для images/ (глобальные картинки репозитория)
        markdownText = markdownText.replace(/\((\.?\/)?images\//g, `(${REPO_BASE_URL}images/`);
        markdownText = markdownText.replace(/src=["'](\.?\/)?images\//g, `src="${REPO_BASE_URL}images/`);

        // Картинки относительно текущего .md (например ./img/foo.png)
        const docDir = cleanPath.slice(0, cleanPath.lastIndexOf("/") + 1);
        markdownText = markdownText.replace(/\((\.\/)?(?!https?:|data:)([^)]+\.(png|jpe?g|gif|svg|webp))/gi,
            (m, _dot, p) => `(${REPO_BASE_URL}${docDir}${p}`);
        markdownText = markdownText.replace(/src=["'](\.\/)?(?!https?:|data:)([^"']+\.(png|jpe?g|gif|svg|webp))/gi,
            (m, _dot, p) => `src="${REPO_BASE_URL}${docDir}${p}"`);

        if (typeof marked !== "undefined") {
            contentContainer.innerHTML = marked.parse(markdownText);
        } else {
            contentContainer.innerHTML = `<pre>${escapeHtml(markdownText)}</pre>`;
        }
        buildTableOfContents(contentContainer);
        updateActiveNode(cleanPath);
    } catch (error) {
        contentContainer.innerHTML =
        `<div class="error">
            <b>Не удалось загрузить «${cleanPath}»:</b> ${error.message}<br>
            <small>Адрес запроса: <a href="${fullUrl}" target="_blank">${fullUrl}</a></small>
        </div>`;
    }
}

// =========================================================================================================
// ГЕНЕРАЦИЯ ДЕРЕВА МЕНЮ
// =========================================================================================================
function renderTree(items, parentUl) {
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
            renderTree(item.children, subUl);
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

async function buildSidebarTree() {
    const treeContainer = document.getElementById("tree");
    if (!treeContainer) return;

    treeContainer.innerHTML = `<li class="loading">Загрузка структуры…</li>`;

    try {
        const mdPaths = await fetchRepoTree();
        const tree = buildDocsTree(mdPaths);
        treeContainer.innerHTML = "";
        renderTree(tree, treeContainer);
    } catch (e) {
        treeContainer.innerHTML =
            `<li class="error">Не удалось получить структуру: ${escapeHtml(e.message)}</li>`;
    }
}

// =========================================================================================================
// ВЫБОР ЭЛЕМЕНТА В ЛЕВОМ МЕНЮ
// =========================================================================================================
function updateActiveNode(activePath) {
    document.querySelectorAll(".tree .node").forEach(node => {
        node.classList.toggle("active", node.dataset.path === activePath);
    });
}

// =========================================================================================================
// ГЕНЕРАЦИЯ ПРАВОГО МЕНЮ
// =========================================================================================================
function buildTableOfContents(contentContainer) {
    const tocList = document.getElementById("toc");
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

// =========================================================================================================
// СТАРТ
// =========================================================================================================
document.addEventListener("DOMContentLoaded", async () => {
    await buildSidebarTree();
    // Открываем первый файл первого проекта (если есть)
    const firstLeaf = document.querySelector(".tree .node.leaf[data-path]");
    if (firstLeaf) loadDocument(firstLeaf.dataset.path);
});