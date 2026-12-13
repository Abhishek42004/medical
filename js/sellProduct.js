document.addEventListener("DOMContentLoaded", function () {
  const productNameInput = document.getElementById("productName");
  const quantityInput = document.getElementById("quantity");
  const sellingPriceInput = document.getElementById("sellingPrice");
  const totalAmountInput = document.getElementById("totalAmount");
  const errorMessage = document.getElementById("errorMessage");

  const suggestionsContainer = document.getElementById("suggestions");

  function displayProductList() {
    // Open a connection to IndexedDB
    const request = indexedDB.open("inventory", 1);

    request.onerror = function (event) {
      console.error("Error opening database:", event.target.error);
    };

    request.onsuccess = function (event) {
      const db = event.target.result;
      // Open a transaction on the 'products' object store with readonly access
      const transaction = db.transaction(["products"], "readonly");
      const objectStore = transaction.objectStore("products");
      // Get all products from the object store
      const getRequest = objectStore.getAll();
      getRequest.onsuccess = function (event) {
        const products = event.target.result;
        return products;
      };
      getRequest.onerror = function (event) {
        console.error("Error retrieving products:", event.target.error);
      };
    };

    request.onupgradeneeded = function (event) {
      // Create 'products' object store if it doesn't exist
      const db = event.target.result;
      const objectStore = db.createObjectStore("products", {
        keyPath: "productName",
      });
      objectStore.createIndex("name", "name", { unique: true });
    };
  }

  quantityInput.addEventListener("input", updateTotalAmount);
  sellingPriceInput.addEventListener("input", updateTotalAmount);

  document
    .getElementById("sellProductForm")
    .addEventListener("submit", function (event) {
      event.preventDefault(); // Prevent default form submission

      // Validate form inputs
      if (
        !productNameInput.value ||
        !quantityInput.value ||
        !sellingPriceInput.value
      ) {
        errorMessage.textContent = "All fields are required";
        return;
      }

      const quantity = parseInt(quantityInput.value);
      const sellingPrice = parseFloat(sellingPriceInput.value);

      // Validate numeric inputs
      if (
        isNaN(quantity) ||
        isNaN(sellingPrice) ||
        quantity <= 0 ||
        sellingPrice <= 0
      ) {
        errorMessage.textContent =
          "Invalid input. Quantity and selling price must be positive numbers";
        return;
      }

      // Calculate total amount
      const totalAmount = quantity * sellingPrice;
      totalAmountInput.value = totalAmount.toFixed(2);

      // Retrieve product from IndexedDB and deduct stock
      const productName = productNameInput.value;
      const soldQuantity = parseInt(quantityInput.value);
      console.log(productName, soldQuantity);
      updateInventory(productName, soldQuantity);

      // Clear form fields
      productNameInput.value = "";
      quantityInput.value = "";
      sellingPriceInput.value = "";
      document.getElementById("costPrice").value = "";
      document.getElementById("expiry").value = "";

      errorMessage.textContent = ""; // Clear error message
      alert("Product sold successfully!");
    });
});

function updateTotalAmount() {
  const quantity = parseInt(document.getElementById("quantity").value);
  const sellingPrice = parseFloat(
    document.getElementById("sellingPrice").value
  );

  if (
    !isNaN(quantity) &&
    !isNaN(sellingPrice) &&
    quantity > 0 &&
    sellingPrice > 0
  ) {
    const totalAmount = quantity * sellingPrice;
    document.getElementById("totalAmount").value = totalAmount.toFixed(2);
  } else {
    document.getElementById("totalAmount").value = "";
  }
}

function updateInventory(productName, soldQuantity) {
  // Open a connection to IndexedDB
  const request = indexedDB.open("inventory", 1);

  request.onerror = function (event) {
    console.error("Error opening database:", event.target.error);
  };

  request.onsuccess = function (event) {
    const db = event.target.result;

    // Create a transaction on the 'products' object store with readwrite access
    const transaction = db.transaction(["products"], "readwrite");
    const objectStore = transaction.objectStore("products");
    console.log(productName);
    // Retrieve the product by productName
    const getRequest = objectStore.get(productName);

    getRequest.onsuccess = function (event) {
      // Update product quantity
      const product = event.target.result;
      if (product) {
        product.tablet -= soldQuantity;
        // Update the product in the database
        const updateRequest = objectStore.put(product);
        updateRequest.onsuccess = function (event) {
          console.log("Product updated successfully:", product);
        };
        updateRequest.onerror = function (event) {
          console.error("Error updating product:", event.target.error);
        };
      } else {
        console.error("Product not found:", productName);
      }
    };

    getRequest.onerror = function (event) {
      console.error("Error retrieving product:", event.target.error);
    };
  };

  request.onupgradeneeded = function (event) {
    // Create 'products' object store if it doesn't exist
    const db = event.target.result;
    const objectStore = db.createObjectStore("products", {
      keyPath: "productName",
    });
    objectStore.createIndex("name", "name", { unique: true });
  };
}
let products;
function displayProductList() {
  // Open a connection to IndexedDB
  const request = indexedDB.open("inventory", 1);

  request.onerror = function (event) {
    console.error("Error opening database:", event.target.error);
  };

  request.onsuccess = function (event) {
    const db = event.target.result;

    // Open a transaction on the 'products' object store with readonly access
    const transaction = db.transaction(["products"], "readonly");
    const objectStore = transaction.objectStore("products");

    // Get all products from the object store
    const getRequest = objectStore.getAll();

    getRequest.onsuccess = function (event) {
      products = event.target.result;
      console.log(products);
    };

    getRequest.onerror = function (event) {
      console.error("Error retrieving products:", event.target.error);
    };
  };

  request.onupgradeneeded = function (event) {
    // Create 'products' object store if it doesn't exist
    const db = event.target.result;
    const objectStore = db.createObjectStore("products", {
      keyPath: "productName",
    });
    objectStore.createIndex("name", "name", { unique: true });
  };
}

const productNameInput = document.getElementById("productName");
const sellingPriceInput = document.getElementById("sellingPrice");
const costPriceInput = document.getElementById("costPrice");
const expiryInput = document.getElementById("expiry");

// Function to find a product by name
function findProductByName(name) {
  if (!products) return undefined; // DB not loaded yet
  return products.find(
    (product) => product.productName.toLowerCase() === name.toLowerCase()
  );
}

// Fill selling price, cost price and expiry based on product name
function updateSellingPrice() {
  const productName = productNameInput.value.trim();
  const product = findProductByName(productName);
  if (product) {
    // Older edited records stored the price as "tabletSellingPrice"
    const price = Number(
      product.tabletsellingPrice ?? product.tabletSellingPrice ?? 0
    );
    sellingPriceInput.value = price ? Math.round(price * 100) / 100 : "";
    costPriceInput.value =
      typeof product.costPrice === "number"
        ? product.costPrice.toFixed(2)
        : product.costPrice ?? "";
    expiryInput.value = product.expiry ?? "";
  } else {
    // Clear auto-filled fields if product not found
    sellingPriceInput.value = "";
    costPriceInput.value = "";
    expiryInput.value = "";
  }
  updateTotalAmount();
}

// Event listener for product name input
productNameInput.addEventListener("input", updateSellingPrice);
displayProductList()