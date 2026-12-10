/* =========================================================
   НАСТРОЙКИ
   ========================================================= */
const BASE_PATH = "documentation/helpdesc/";

/* =========================================================
   ДЕРЕВО ДОКУМЕНТАЦИИ
   file   — путь к .md (без BASE_PATH)
   anchor — id заголовка внутри файла (#about и т.п.), опционально
   ========================================================= */
const TREE = [
  {
    title: "О системе",
    children: [
      { title: "О программе",              file: "1_intro.md",     anchor: "about" },
      { title: "Назначение и возможности", file: "1_intro.md",     anchor: "features" },
      { title: "Целевая аудитория",        file: "1_intro.md",     anchor: "audience" },
      { title: "Глоссарий",                file: "1_intro.md",     anchor: "glossary" },
      { title: "Системные требования",     file: "1_intro.md",     anchor: "requirements" }
    ]
  },
  {
    title: "Настройка системы",
    children: [
      { title: "Установка системы", file: "2_customize.md", anchor: "install" },
      { title: "Настройка системы", file: "2_customize.md", anchor: "configure" }
    ]
  },
  {
    title: "Начало работы",
    children: [
      { title: "Работа с пользователями", file: "3_startwork/users.md" },
      { title: "Работа с аналитикой",     file: "3_startwork/analytics.md" },
      { title: "Работа с заявками",       file: "3_startwork/requests.md" }
    ]
  },
  {
    title: "Поддержка и обновления",
    children: [
      { title: "Обновления",              file: "4_support.md", anchor: "updates" },
      { title: "Будущие обновления",      file: "4_support.md", anchor: "roadmap" },
      { title: "Частые ошибки и решения", file: "4_support.md", anchor: "troubleshooting" }
    ]
  }
];

/* =========================================================
   DOM-элементы
   ========================================================= */
const treeEl = document.getElementById("tree");
const contentEl = document.getElementById("content");
const tocEl = document.getElementById("toc");

/* =========================================================
   ПОСТРОЕНИЕ ДЕРЕВА
   ========================================================= */
function buildTree(items, parentUl) {
  items.forEach(item => {
    const li = document.createElement("li");
    const hasChildren = item.children && item.children.length > 0;
    if (!hasChildren) li.classList.add("leaf");

    const node = document.createElement("div");
    node.className = "node";

    const toggle = document.createElement("span");
    toggle.className = "toggle";
    toggle.textContent = "▶";

    const label = document.createElement("span");
    label.textContent = item.title;

    node.append(toggle, label);
    li.appendChild(node);

    if (hasChildren) {
      const subUl = document.createElement("ul");
      buildTree(item.children, subUl);
      li.appendChild(subUl);

      toggle.addEventListener("click", (e) => {
        e.stopPropagation();
        const collapsed = subUl.classList.toggle("collapsed");
        toggle.classList.toggle("open", !collapsed);
      });
    }

    if (item.file) {
      node.addEventListener("click", () => {
        document.querySelectorAll(".node.active")
                .forEach(n => n.classList.remove("active"));
        node.classList.add("active");
        loadPage(item);
      });
    }

    parentUl.appendChild(li);
  });
}

/* =========================================================
   ЗАГРУЗКА СТРАНИЦЫ
   ========================================================= */
async function loadPage(item) {
  contentEl.innerHTML = "<p>Загрузка…</p>";
  tocEl.innerHTML = "";

  try {
    const url = BASE_PATH + item.file;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} ${res.statusText} — ${url}`);
    const md = await res.text();

    // Рендер Markdown
    contentEl.innerHTML = marked.parse(md);
    contentEl.scrollTop = 0;

    // Проставляем id заголовкам, если их нет
    contentEl.querySelectorAll("h1, h2, h3").forEach(h => {
      if (!h.id) h.id = slugify(h.textContent);
    });

    // Строим правый TOC
    const headings = contentEl.querySelectorAll("h1, h2, h3");
    buildToc(headings);

    // Scrollspy
    initScrollSpy(headings);

    // Прокрутка к нужному якорю (если задан)
    if (item.anchor) {
      const target = document.getElementById(item.anchor);
      if (target) {
        // небольшая задержка, чтобы DOM успел отрисоваться
        setTimeout(() => {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 50);
      }
    }
  } catch (e) {
    contentEl.innerHTML =
      `<p class="error">Не удалось загрузить «${item.file}»: ${e.message}</p>`;
  }
}

/* =========================================================
   СЛАГ ДЛЯ ID
   ========================================================= */
function slugify(text) {
  return text.toString().toLowerCase()
    .replace(/[^\wа-яё\s-]/gi, "")
    .trim()
    .replace(/\s+/g, "-");
}

/* =========================================================
   ПРАВЫЙ TOC
   ========================================================= */
function buildToc(headings) {
  tocEl.innerHTML = "";
  headings.forEach(h => {
    if (h.tagName === "H1") return; // H1 — заголовок страницы

    const li = document.createElement("li");
    const a  = document.createElement("a");
    a.href = "#" + h.id;
    a.textContent = h.textContent;
    if (h.tagName === "H3") a.classList.add("level-3");

    a.addEventListener("click", (e) => {
      e.preventDefault();
      h.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    li.appendChild(a);
    tocEl.appendChild(li);
  });
}

/* =========================================================
   SCROLLSPY — подсветка текущего заголовка
   ========================================================= */
let spyObserver = null;

function initScrollSpy(headings) {
  if (spyObserver) spyObserver.disconnect();

  const tocLinks = tocEl.querySelectorAll("a");

  spyObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const id = entry.target.id;
        tocLinks.forEach(a => a.classList.remove("active"));
        const active = tocEl.querySelector(`a[href="#${CSS.escape(id)}"]`);
        if (active) {
          active.classList.add("active");
          active.scrollIntoView({ block: "nearest" });
        }
      }
    });
  }, {
    root: contentEl,
    rootMargin: "0px 0px -70% 0px",
    threshold: 0
  });

  headings.forEach(h => {
    if (h.tagName !== "H1") spyObserver.observe(h);
  });
}

/* =========================================================
   СТАРТ
   ========================================================= */
buildTree(TREE, treeEl);