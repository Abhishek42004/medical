// Product currently open in the edit modal
let editingProduct = null;

document.addEventListener("DOMContentLoaded", function () {
  setupModal();
  displayProductList();
});

// ---------- Database helpers ----------

function openDB() {
  return new Promise(function (resolve, reject) {
    const request = indexedDB.open("inventory", 1);
    request.onupgradeneeded = function (event) {
      const db = event.target.result;
      if (!db.objectStoreNames.contains("products")) {
        db.createObjectStore("products", { keyPath: "productName" });
      }
    };
    request.onsuccess = function (event) {
      resolve(event.target.result);
    };
    request.onerror = function (event) {
      reject(event.target.error);
    };
  });
}

function toNumber(value) {
  const n = parseFloat(value);
  return isNaN(n) ? 0 : n;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

// Repair records broken by the old edit form:
// - price saved as "tabletSellingPrice" instead of "tabletsellingPrice"
// - numbers saved as text (e.g. tablet "10")
// Returns { product, changed }
function normalizeProduct(p) {
  const fixed = Object.assign({}, p);

  if (fixed.tabletsellingPrice === undefined || fixed.tabletsellingPrice === null) {
    if (fixed.tabletSellingPrice !== undefined) {
      fixed.tabletsellingPrice = fixed.tabletSellingPrice;
    } else if (fixed.mrp && fixed.tabstrip) {
      fixed.tabletsellingPrice = toNumber(fixed.mrp) / toNumber(fixed.tabstrip);
    } else {
      fixed.tabletsellingPrice = 0;
    }
  }
  delete fixed.tabletSellingPrice;

  ["tablet", "costPrice", "mrp", "tabletsellingPrice"].forEach(function (key) {
    fixed[key] = toNumber(fixed[key]);
  });
  ["strip", "tabstrip"].forEach(function (key) {
    if (fixed[key] !== undefined) fixed[key] = toNumber(fixed[key]);
  });
  if (fixed.expiry === undefined || fixed.expiry === null) fixed.expiry = "";

  const changed = JSON.stringify(fixed) !== JSON.stringify(p);
  return { product: fixed, changed: changed };
}

// ---------- List ----------

async function displayProductList() {
  const container = document.getElementById("productList");
  let db;
  try {
    db = await openDB();
  } catch (err) {
    console.error("Error opening database:", err);
    container.textContent = "Could not open the database.";
    return;
  }

  const tx = db.transaction(["products"], "readwrite");
  const store = tx.objectStore("products");
  const getRequest = store.getAll();

  getRequest.onsuccess = function (event) {
    const products = event.target.result.map(function (raw) {
      const result = normalizeProduct(raw);
      if (result.changed) store.put(result.product); // save the repair
      return result.product;
    });

    container.innerHTML = "";

    if (products.length === 0) {
      container.textContent = "No products found";
      return;
    }

    const table = document.createElement("table");
    table.innerHTML = `
      <thead>
        <tr>
          <th>Product Title</th>
          <th>Tab</th>
          <th>Cost Price</th>
          <th>MRP</th>
          <th>Expiry</th>
          <th>Price</th>
          <th>Edit</th>
          <th>Delete</th>
        </tr>
      </thead>
    `;
    const tbody = document.createElement("tbody");
    products.forEach(function (product) {
      tbody.appendChild(createProductRow(product));
    });
    table.appendChild(tbody);
    container.appendChild(table);
  };

  getRequest.onerror = function (event) {
    console.error("Error retrieving products:", event.target.error);
    container.textContent = "Could not load products.";
  };
}

function createProductRow(product) {
  const row = document.createElement("tr");

  function addCell(text) {
    const cell = document.createElement("td");
    cell.textContent = text;
    row.appendChild(cell);
  }

  addCell(product.productName);
  addCell(product.tablet);
  addCell(product.costPrice.toFixed(2));
  addCell(product.mrp.toFixed(2));
  addCell(product.expiry);
  addCell(product.tabletsellingPrice.toFixed(2));

  const editCell = document.createElement("td");
  const editButton = document.createElement("button");
  editButton.textContent = "Edit";
  editButton.addEventListener("click", function () {
    showEditModal(product);
  });
  editCell.appendChild(editButton);
  row.appendChild(editCell);

  const deleteCell = document.createElement("td");
  const deleteButton = document.createElement("button");
  deleteButton.textContent = "Delete";
  deleteButton.addEventListener("click", function () {
    if (confirm('Delete "' + product.productName + '"? This cannot be undone.')) {
      deleteProduct(product.productName);
    }
  });
  deleteCell.appendChild(deleteButton);
  row.appendChild(deleteCell);

  return row;
}

// ---------- Edit ----------

function showEditModal(product) {
  editingProduct = product;

  document.getElementById("productName").value = product.productName;
  document.getElementById("tablet").value = product.tablet;
  document.getElementById("costPrice").value = product.costPrice;
  document.getElementById("mrp").value = product.mrp;
  document.getElementById("expiry").value = product.expiry;
  document.getElementById("tabletSellingPrice").value = round2(
    product.tabletsellingPrice
  );
  document.getElementById("editError").textContent = "";

  document.getElementById("editProductModal").style.display = "block";
}

function closeEditModal() {
  document.getElementById("editProductModal").style.display = "none";
  editingProduct = null;
}

async function saveProductChanges() {
  const errorBox = document.getElementById("editError");
  errorBox.textContent = "";

  if (!editingProduct) return;
  const originalName = editingProduct.productName;

  const productName = document.getElementById("productName").value.trim();
  const tablet = parseInt(document.getElementById("tablet").value, 10);
  const costPrice = parseFloat(document.getElementById("costPrice").value);
  const mrp = parseFloat(document.getElementById("mrp").value);
  const expiry = document.getElementById("expiry").value.trim();
  const tabletsellingPrice = parseFloat(
    document.getElementById("tabletSellingPrice").value
  );

  if (!productName || !expiry) {
    errorBox.textContent = "Product title and expiry are required.";
    return;
  }
  if (isNaN(tablet) || tablet < 0) {
    errorBox.textContent = "Tab must be 0 or more.";
    return;
  }
  if (
    isNaN(costPrice) || costPrice <= 0 ||
    isNaN(mrp) || mrp <= 0 ||
    isNaN(tabletsellingPrice) || tabletsellingPrice <= 0
  ) {
    errorBox.textContent = "Cost price, MRP and selling price must be more than 0.";
    return;
  }

  let db;
  try {
    db = await openDB();
  } catch (err) {
    errorBox.textContent = "Could not open the database.";
    return;
  }

  const renamed = productName !== originalName;
  const tx = db.transaction(["products"], "readwrite");
  const store = tx.objectStore("products");
  let failed = false;

  function writeUpdate(existing) {
    // Keep fields the form doesn't show (strip, tabstrip, ...)
    const updated = Object.assign({}, existing, {
      productName: productName,
      tablet: tablet,
      costPrice: costPrice,
      mrp: mrp,
      expiry: expiry,
      tabletsellingPrice: tabletsellingPrice,
    });
    delete updated.tabletSellingPrice;

    if (renamed) store.delete(originalName);
    store.put(updated);
  }

  const originalRequest = store.get(originalName);
  originalRequest.onsuccess = function () {
    const existing = originalRequest.result || editingProduct;

    if (!renamed) {
      writeUpdate(existing);
      return;
    }

    // Renaming: make sure the new name isn't already used
    const clashRequest = store.get(productName);
    clashRequest.onsuccess = function () {
      if (clashRequest.result) {
        failed = true;
        errorBox.textContent =
          'A product named "' + productName + '" already exists.';
        tx.abort();
        return;
      }
      writeUpdate(existing);
    };
  };

  tx.oncomplete = function () {
    closeEditModal();
    displayProductList();
  };
  tx.onerror = function (event) {
    if (!failed) {
      errorBox.textContent = "Could not save changes. Please try again.";
      console.error("Error updating product:", event.target.error);
    }
  };
}

// ---------- Delete ----------

async function deleteProduct(productName) {
  let db;
  try {
    db = await openDB();
  } catch (err) {
    console.error("Error opening database:", err);
    return;
  }
  const tx = db.transaction(["products"], "readwrite");
  tx.objectStore("products").delete(productName);
  tx.oncomplete = function () {
    displayProductList();
  };
  tx.onerror = function (event) {
    console.error("Error deleting product:", event.target.error);
    alert("Could not delete product.");
  };
}

// ---------- Modal setup (runs once) ----------

function setupModal() {
  const modal = document.getElementById("editProductModal");
  const form = document.getElementById("editProductForm");
  const closeButton = document.querySelector("#editProductModal .close");

  // Attached once, so Save runs once per click
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    saveProductChanges();
  });

  closeButton.addEventListener("click", closeEditModal);

  window.addEventListener("click", function (event) {
    if (event.target === modal) closeEditModal();
  });

  // When MRP changes, suggest a new per-tablet price (MRP / tablets per strip)
  document.getElementById("mrp").addEventListener("input", function () {
    const mrp = parseFloat(this.value);
    if (editingProduct && editingProduct.tabstrip > 0 && mrp > 0) {
      document.getElementById("tabletSellingPrice").value = round2(
        mrp / editingProduct.tabstrip
      );
    }
  });
}
