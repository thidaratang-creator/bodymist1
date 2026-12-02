/* ==========================================================
   Body Scent — script.js (ใช้ร่วมกันทุกหน้า)
   - product.html : #filter-bar, #product-list
   - order.html   : #orderForm, #customerName, #contact, #items, #total, #note
   - admin.html   : #ordersTable tbody
   แต่ละส่วนจะทำงานเฉพาะเมื่อหน้านั้นมี element ที่เกี่ยวข้อง
   ========================================================== */

const ORDER_ENDPOINT =
  "https://script.google.com/macros/s/AKfycbzONJ05pHe7t1ewomC2rZxjUO9Bjd2-D3gXQFFt00FYHP_kslZPeNN1ioNSvAbmt2Ynog/exec";

const ORDERS_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vTuCWIhMIWaEAYEV9zDQbzbVjSl8jf47Xy_6fx-kKVYUYuKFNP-RVD8UPST-fIanR1sc2vv14I9wKiG/pub?gid=0&single=true&output=csv";

const MOODS = [
  { key: "all", label: "ทั้งหมด" },
  { key: "fresh", label: "Fresh" },
  { key: "sweet", label: "Sweet" },
  { key: "confident", label: "Confident" },
  { key: "romance", label: "Romance" },
];

const MOOD_LABEL = {
  fresh: "Fresh",
  sweet: "Sweet",
  confident: "Confident",
  romance: "Romance",
};

const TYPE_LABEL = {
  spray: "น้ำหอมฉีดตัว",
  rollon: "โรลออน",
};

/* ---------- Helpers ---------- */
function formatPrice(n) {
  return Number(n).toLocaleString("th-TH");
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/* ==========================================================
   1) หน้า product.html
   ========================================================== */
function initProductPage() {
  const filterBar = document.getElementById("filter-bar");
  const list = document.getElementById("product-list");
  if (!filterBar || !list) return;

  let products = [];
  let currentMood = "all";

  function buildFilterBar() {
    filterBar.innerHTML = "";
    MOODS.forEach((m) => {
      const btn = el("button", "filter-btn", m.label);
      btn.type = "button";
      btn.dataset.mood = m.key;
      btn.addEventListener("click", () => setMood(m.key));
      filterBar.appendChild(btn);
    });
  }

  function setMood(mood) {
    currentMood = mood;
    filterBar.querySelectorAll(".filter-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.mood === mood);
    });
    render();
  }

  function buildCard(p) {
    const card = el("article", "product-card mood-" + p.mood);

    const thumb = el("div", "thumb");
    const img = document.createElement("img");
    img.src = p.image;
    img.alt = p.name;
    img.loading = "lazy";
    img.addEventListener("error", () => {
      img.style.display = "none";
    });
    thumb.appendChild(img);
    card.appendChild(thumb);

    // mood + ประเภท (มีจุดสี mood เล็กๆ)
    const meta = el("div", "meta");
    const dot = el("span", "mood-dot " + p.mood);
    meta.appendChild(dot);
    meta.appendChild(
      document.createTextNode(
        (MOOD_LABEL[p.mood] || p.mood) + " · " + (TYPE_LABEL[p.type] || p.type)
      )
    );
    card.appendChild(meta);

    card.appendChild(el("h3", "", p.name));
    if (p.size) card.appendChild(el("div", "meta", p.size));
    card.appendChild(el("div", "price", formatPrice(p.price) + " บาท"));

    // ชื่อสินค้าที่ส่งไปหน้า order: ชื่อ + ไซส์
    const itemName = (p.name + " " + (p.size || "")).trim();
    const params = new URLSearchParams({ item: itemName, price: p.price });
    const buy = el("a", "btn btn-accent", "สั่งซื้อ");
    buy.href = "order.html?" + params.toString();
    card.appendChild(buy);

    return card;
  }

  function render() {
    list.innerHTML = "";
    const shown =
      currentMood === "all"
        ? products
        : products.filter((p) => p.mood === currentMood);

    if (shown.length === 0) {
      list.appendChild(el("p", "text-center", "ไม่พบสินค้าในหมวดนี้"));
      return;
    }
    shown.forEach((p) => list.appendChild(buildCard(p)));
  }

  buildFilterBar();

  fetch("products.json")
    .then((res) => {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then((data) => {
      products = data;
      // กรองอัตโนมัติจาก ?mood=xxx
      const q = (new URLSearchParams(location.search).get("mood") || "")
        .trim()
        .toLowerCase();
      const valid = MOODS.some((m) => m.key === q);
      setMood(valid ? q : "all");
    })
    .catch((err) => {
      console.error(err);
      list.innerHTML = "";
      list.appendChild(
        el("p", "text-center", "โหลดรายการสินค้าไม่สำเร็จ กรุณาลองใหม่อีกครั้ง")
      );
    });
}

/* ==========================================================
   2) หน้า order.html
   ========================================================== */
function initOrderPage() {
  const form = document.getElementById("orderForm");
  if (!form) return;

  // เติม items และ total จาก URL parameter ทันทีที่โหลดหน้า
  const params = new URLSearchParams(location.search);
  const item = params.get("item");
  const price = params.get("price");

  const itemsField = document.getElementById("items");
  const totalField = document.getElementById("total");

  if (itemsField && item) itemsField.value = item;
  if (totalField && price) totalField.value = price;

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const payload = {
      customerName: document.getElementById("customerName").value.trim(),
      contact: document.getElementById("contact").value.trim(),
      items: document.getElementById("items").value.trim(),
      total: document.getElementById("total").value.trim(),
      note: document.getElementById("note").value.trim(),
    };

    const submitBtn = form.querySelector('[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    fetch(ORDER_ENDPOINT, {
      method: "POST",
      body: JSON.stringify(payload),
    })
      .then(() => {
        window.location.href = "thankyou.html";
      })
      .catch((error) => {
        console.error(error);
        alert("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
        if (submitBtn) submitBtn.disabled = false;
      });
  });
}

/* ==========================================================
   3) หน้า admin.html
   ========================================================== */

// parse CSV เอง: รองรับ "..." , "" (escape), คอมมาและขึ้นบรรทัดใหม่ในช่อง, CRLF
function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // ตัด BOM

  for (let i = 0; i < text.length; i++) {
    const c = text[i];

    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }

  // แถวสุดท้ายที่ไม่มี newline ปิดท้าย
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // ตัดแถวว่างทิ้ง
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

function initAdminPage() {
  const tbody = document.querySelector("#ordersTable tbody");
  if (!tbody) return;

  const COLS = 6; // วันเวลา, ชื่อ, เบอร์/Line, รายการ, ยอดรวม, หมายเหตุ

  function showMessage(msg) {
    tbody.innerHTML = "";
    const tr = document.createElement("tr");
    const td = el("td", "text-center", msg);
    td.colSpan = COLS;
    tr.appendChild(td);
    tbody.appendChild(tr);
  }

  showMessage("กำลังโหลดข้อมูล...");

  // เติม timestamp กัน browser/CDN แคชข้อมูลเก่า
  const url = ORDERS_CSV_URL + "&t=" + Date.now();

  fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.text();
    })
    .then((text) => {
      const rows = parseCSV(text);
      const data = rows.slice(1); // ข้ามแถวหัวตาราง

      if (data.length === 0) {
        showMessage("ยังไม่มีรายการสั่งซื้อ");
        return;
      }

      data.reverse(); // ล่าสุดขึ้นก่อน

      tbody.innerHTML = "";
      data.forEach((r) => {
        const tr = document.createElement("tr");
        for (let i = 0; i < COLS; i++) {
          const raw = r[i] !== undefined ? r[i] : "";
          // textContent ป้องกันการแทรก HTML จากข้อมูลที่ลูกค้ากรอก
          tr.appendChild(el("td", "", raw));
        }
        tbody.appendChild(tr);
      });
    })
    .catch((err) => {
      console.error(err);
      showMessage("โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    });
}

/* ---------- Start ---------- */
document.addEventListener("DOMContentLoaded", () => {
  initProductPage();
  initOrderPage();
  initAdminPage();
});
