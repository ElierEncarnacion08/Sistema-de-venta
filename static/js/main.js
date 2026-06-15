// ==========================================
// ELIER MORETA - FRONTEND ENGINE (SPA)
// ==========================================

// Global state variables
let cart = [];
let productsList = []; // Cache of products for local lookups
let charts = {
    dashboardRecent: null,
    reportsTopProducts: null,
    reportsCategories: null
};

// Initialize app on DOM Load
document.addEventListener("DOMContentLoaded", () => {
    // Load theme preference
    const savedTheme = localStorage.getItem("theme") || "dark";
    if (savedTheme === "light") {
        document.body.classList.remove("dark-theme");
        document.body.classList.add("light-theme");
        updateThemeToggleUI("light");
    }

    // Load initial data for current section (Dashboard)
    loadDashboardData();
    initDashboardChart();
    
    // Load category lists for selectors
    refreshCategoryDropdowns();
});

// --- THEME MANAGEMENT ---
function toggleTheme() {
    if (document.body.classList.contains("dark-theme")) {
        document.body.classList.remove("dark-theme");
        document.body.classList.add("light-theme");
        localStorage.setItem("theme", "light");
        updateThemeToggleUI("light");
    } else {
        document.body.classList.remove("light-theme");
        document.body.classList.add("dark-theme");
        localStorage.setItem("theme", "dark");
        updateThemeToggleUI("dark");
    }
    
    // Redraw charts if theme changes (for text colors to adapt)
    if (document.getElementById("section-dashboard").classList.contains("active")) {
        initDashboardChart();
    } else if (document.getElementById("section-reportes").classList.contains("active")) {
        loadReportsData();
    }
}

function updateThemeToggleUI(theme) {
    const iconLight = document.getElementById("theme-icon-light");
    const iconDark = document.getElementById("theme-icon-dark");
    const text = document.getElementById("theme-text");
    
    if (theme === "light") {
        iconLight.classList.add("active");
        iconDark.classList.remove("active");
        text.innerText = "Modo Claro";
    } else {
        iconLight.classList.remove("active");
        iconDark.classList.add("active");
        text.innerText = "Modo Oscuro";
    }
}

// Helper to get Chart.js text/border color based on theme
function getThemeChartColor() {
    const isDark = document.body.classList.contains("dark-theme");
    return {
        text: isDark ? "#9ca3af" : "#4b5563",
        grid: isDark ? "rgba(255, 255, 255, 0.07)" : "rgba(0, 0, 0, 0.05)",
        tooltipBg: isDark ? "#111827" : "#ffffff",
        tooltipText: isDark ? "#f9fafb" : "#111827"
    };
}

// --- SPA ROUTING ---
function switchSection(sectionId, filter = null) {
    // Hide all sections
    document.querySelectorAll(".content-section").forEach(sec => sec.classList.remove("active"));
    document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
    
    // Show target section
    document.getElementById(`section-${sectionId}`).classList.add("active");
    
    // Activate sidebar button
    const activeNavItem = Array.from(document.querySelectorAll(".nav-menu .nav-item")).find(item => item.getAttribute("href") === `#${sectionId}`);
    if (activeNavItem) activeNavItem.classList.add("active");
    
    // Update Header Text
    const title = document.getElementById("section-title");
    const subtitle = document.getElementById("section-subtitle");
    
    switch (sectionId) {
        case 'dashboard':
            title.innerText = "Dashboard";
            subtitle.innerText = "Vista general de tu negocio en tiempo real";
            loadDashboardData();
            initDashboardChart();
            break;
        case 'inventario':
            title.innerText = "Inventario de Productos";
            subtitle.innerText = "Administra tus existencias, precios y alertas";
            
            // Handle filters passed from dashboard (e.g. low stock)
            if (filter === 'low_stock') {
                document.getElementById("inv-low-stock-filter").checked = true;
            } else {
                document.getElementById("inv-low-stock-filter").checked = false;
            }
            loadInventoryData();
            break;
        case 'pos':
            title.innerText = "Punto de Venta (POS)";
            subtitle.innerText = "Registra ventas de forma rápida y sencilla";
            loadPOSProducts();
            renderCart();
            break;
        case 'reportes':
            title.innerText = "Reportes y Rendimiento";
            subtitle.innerText = "Analiza tus ganancias y estadísticas de ventas";
            loadReportsData();
            break;
    }
}

// --- UTILS: TOAST NOTIFICATIONS ---
function showToast(message, type = 'success') {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    
    let icon = "fa-circle-check";
    if (type === "error") icon = "fa-triangle-exclamation";
    if (type === "info") icon = "fa-circle-info";
    
    toast.innerHTML = `
        <i class="fa-solid ${icon}"></i>
        <span>${message}</span>
    `;
    
    container.appendChild(toast);
    
    // Auto remove toast
    setTimeout(() => {
        toast.classList.add("fade-out");
        toast.addEventListener("animationend", () => {
            toast.remove();
        });
    }, 3500);
}

// --- UTILS: CATEGORIES FEED ---
function refreshCategoryDropdowns() {
    fetch('/api/productos')
        .then(res => res.json())
        .then(products => {
            const categories = [...new Set(products.map(p => p.categoria))].sort();
            
            // Populate Inventory filter
            const invFilter = document.getElementById("inv-category-filter");
            const currentInvVal = invFilter.value;
            invFilter.innerHTML = '<option value="">Todas las categorías</option>';
            categories.forEach(cat => {
                invFilter.innerHTML += `<option value="${cat}">${cat}</option>`;
            });
            invFilter.value = currentInvVal;
            
            // Populate POS filter
            const posFilter = document.getElementById("pos-category-filter");
            const currentPosVal = posFilter.value;
            posFilter.innerHTML = '<option value="">Todas las categorías</option>';
            categories.forEach(cat => {
                posFilter.innerHTML += `<option value="${cat}">${cat}</option>`;
            });
            posFilter.value = currentPosVal;
            
            // Populate modal datalist
            const datalist = document.getElementById("categorias-list");
            datalist.innerHTML = '';
            categories.forEach(cat => {
                datalist.innerHTML += `<option value="${cat}">`;
            });
        })
        .catch(err => console.error("Error cargando categorías:", err));
}

// --- BUSINESS PRESETS ---
function applyBusinessPreset() {
    const preset = document.getElementById("business-preset").value;
    const invFilter = document.getElementById("inv-category-filter");
    const posFilter = document.getElementById("pos-category-filter");
    
    let targetCategory = "";
    let message = "Mostrando todos los productos";
    
    if (preset === 'colmado') {
        targetCategory = "Colmado / Abarrotes";
        message = "Plantilla de Colmado aplicada";
    } else if (preset === 'ferreteria') {
        targetCategory = "Ferretería";
        message = "Plantilla de Ferretería aplicada";
    } else if (preset === 'ropa') {
        targetCategory = "Tienda de Ropa";
        message = "Plantilla de Tienda de Ropa aplicada";
    }
    
    invFilter.value = targetCategory;
    posFilter.value = targetCategory;
    
    showToast(message, 'info');
    
    // Refresh active section data
    if (document.getElementById("section-inventario").classList.contains("active")) {
        loadInventoryData();
    } else if (document.getElementById("section-pos").classList.contains("active")) {
        loadPOSProducts();
    } else {
        // If on dashboard, just alert that preset is set
        // and switch to POS or Inventory so they see it
        switchSection('pos');
    }
}

// --- SECTION 1: DASHBOARD LOGIC ---
function loadDashboardData() {
    fetch('/api/dashboard')
        .then(res => res.json())
        .then(stats => {
            // Update stats widgets
            document.getElementById("stat-ventas-hoy").innerText = `$${stats.ventas_hoy.toFixed(2)}`;
            document.getElementById("stat-valor-inv").innerText = `$${stats.valor_inventario_venta.toFixed(2)}`;
            document.getElementById("stat-valor-compra").innerText = `Costo: $${stats.valor_inventario_compra.toFixed(2)}`;
            document.getElementById("stat-total-prod").innerText = stats.total_productos;
            document.getElementById("stat-stock-bajo").innerText = stats.stock_bajo;
            
            // Handle alert badge text
            const stockBajoCard = document.querySelector(".metric-card.alert-trigger");
            if (stats.stock_bajo > 0) {
                stockBajoCard.classList.add("pulse-alert");
                document.getElementById("stat-stock-bajo").classList.add("text-danger");
                
                // Show banner alert
                renderAlertBanner(stats.stock_bajo);
            } else {
                stockBajoCard.classList.remove("pulse-alert");
                document.getElementById("stat-stock-bajo").classList.remove("text-danger");
                document.getElementById("alerts-container").innerHTML = "";
            }
        })
        .catch(err => {
            console.error("Error al cargar estadísticas de dashboard:", err);
            showToast("Error al conectar con la base de datos.", "error");
        });
        
    // Load critical products table
    fetch('/api/productos?stock_bajo=true')
        .then(res => res.json())
        .then(products => {
            const tbody = document.getElementById("dashboard-critical-products");
            tbody.innerHTML = '';
            
            if (products.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="4" class="text-center text-muted">
                            <i class="fa-solid fa-circle-check text-success"></i> ¡Todo el stock está al día!
                        </td>
                    </tr>
                `;
                return;
            }
            
            products.slice(0, 5).forEach(p => {
                const badgeClass = p.stock === 0 ? 'badge-danger' : 'badge-warning';
                const badgeText = p.stock === 0 ? 'Agotado' : 'Bajo Stock';
                
                tbody.innerHTML += `
                    <tr>
                        <td class="product-row-name">${p.nombre}</td>
                        <td class="font-bold">${p.stock}</td>
                        <td class="text-muted">${p.stock_minimo}</td>
                        <td><span class="badge ${badgeClass}">${badgeText}</span></td>
                    </tr>
                `;
            });
        });
}

function renderAlertBanner(count) {
    const container = document.getElementById("alerts-container");
    container.innerHTML = `
        <div class="alert-banner">
            <div class="alert-content">
                <i class="fa-solid fa-circle-exclamation"></i>
                <span>Atención: Hay <strong>${count}</strong> producto(s) con stock crítico o agotado. Revisa tu inventario.</span>
            </div>
            <button class="alert-close" onclick="this.parentElement.remove()"><i class="fa-solid fa-xmark"></i></button>
        </div>
    `;
}

function initDashboardChart() {
    fetch('/api/reportes')
        .then(res => res.json())
        .then(data => {
            const ctx = document.getElementById('chart-ventas-recientes').getContext('2d');
            const themeColors = getThemeChartColor();
            
            // Format labels and data from sales_by_day
            const dias = data.ventas_por_dia.map(d => {
                const dateParts = d.dia.split('-');
                return `${dateParts[2]}/${dateParts[1]}`; // DD/MM format
            });
            const totales = data.ventas_por_dia.map(d => d.total);
            const ganancias = data.ventas_por_dia.map(d => d.ganancia);
            
            if (charts.dashboardRecent) {
                charts.dashboardRecent.destroy();
            }
            
            charts.dashboardRecent = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: dias.length ? dias : ['Sin ventas'],
                    datasets: [
                        {
                            label: 'Ventas ($)',
                            data: totales.length ? totales : [0],
                            borderColor: '#6366f1',
                            backgroundColor: 'rgba(99, 102, 241, 0.15)',
                            fill: true,
                            tension: 0.3,
                            borderWidth: 3
                        },
                        {
                            label: 'Ganancia ($)',
                            data: ganancias.length ? ganancias : [0],
                            borderColor: '#10b981',
                            backgroundColor: 'rgba(16, 185, 129, 0.05)',
                            fill: false,
                            tension: 0.3,
                            borderWidth: 2,
                            borderDash: [5, 5]
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            labels: { color: themeColors.text, font: { family: 'Inter' } }
                        },
                        tooltip: {
                            backgroundColor: themeColors.tooltipBg,
                            titleColor: themeColors.tooltipText,
                            bodyColor: themeColors.tooltipText
                        }
                    },
                    scales: {
                        y: {
                            grid: { color: themeColors.grid },
                            ticks: { color: themeColors.text, font: { family: 'Inter' } }
                        },
                        x: {
                            grid: { display: false },
                            ticks: { color: themeColors.text, font: { family: 'Inter' } }
                        }
                    }
                }
            });
        });
}

// --- SECTION 2: INVENTORY LOGIC ---
function loadInventoryData() {
    const buscar = document.getElementById("inv-search").value;
    const categoria = document.getElementById("inv-category-filter").value;
    const stockBajo = document.getElementById("inv-low-stock-filter").checked;
    
    fetch(`/api/productos?buscar=${encodeURIComponent(buscar)}&categoria=${encodeURIComponent(categoria)}&stock_bajo=${stockBajo}`)
        .then(res => res.json())
        .then(products => {
            productsList = products; // Save to local cache
            const tbody = document.getElementById("inventory-table-body");
            tbody.innerHTML = '';
            
            if (products.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="8" class="text-center text-muted">No se encontraron productos en el inventario.</td>
                    </tr>
                `;
                return;
            }
            
            products.forEach(p => {
                const subtotal_margin = p.precio_venta - p.precio_compra;
                const margin_percent = p.precio_compra > 0 ? ((subtotal_margin / p.precio_compra) * 100).toFixed(0) : '100';
                
                let stockBadgeClass = 'badge-success';
                if (p.stock === 0) stockBadgeClass = 'badge-danger';
                else if (p.stock <= p.stock_minimo) stockBadgeClass = 'badge-warning';
                
                tbody.innerHTML += `
                    <tr>
                        <td><strong>#${p.id}</strong></td>
                        <td>
                            <div class="product-row-name">${p.nombre}</div>
                            <div class="product-row-category">${p.categoria}</div>
                        </td>
                        <td>$${p.precio_compra.toFixed(2)}</td>
                        <td class="color-primary font-bold">$${p.precio_venta.toFixed(2)}</td>
                        <td>
                            <span class="text-success font-bold">+${margin_percent}%</span>
                            <div class="text-muted" style="font-size: 11px;">$${subtotal_margin.toFixed(2)}</div>
                        </td>
                        <td>
                            <span class="badge ${stockBadgeClass}">${p.stock} u.</span>
                        </td>
                        <td class="text-muted">${p.stock_minimo} u.</td>
                        <td>
                            <div class="table-actions">
                                <button class="btn-icon btn-icon-success" onclick="openStockModal(${p.id}, '${escapeHtml(p.nombre)}', ${p.stock})" title="Ajustar Stock">
                                    <i class="fa-solid fa-boxes-packing"></i>
                                </button>
                                <button class="btn-icon btn-icon-primary" onclick="openProductModal('edit', ${p.id})" title="Editar Producto">
                                    <i class="fa-solid fa-pen"></i>
                                </button>
                                <button class="btn-icon btn-icon-danger" onclick="deleteProduct(${p.id}, '${escapeHtml(p.nombre)}')" title="Eliminar Producto">
                                    <i class="fa-solid fa-trash"></i>
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            });
        });
}

// Modal open/close helpers
function openProductModal(mode, productId = null) {
    const modal = document.getElementById("product-modal");
    const form = document.getElementById("product-form");
    const title = document.getElementById("product-modal-title");
    
    form.reset();
    document.getElementById("form-product-id").value = "";
    document.getElementById("form-margin-percent").innerText = "0% ($0.00)";
    
    // Refresh modal datalist options
    refreshCategoryDropdowns();
    
    if (mode === 'add') {
        title.innerText = "Agregar Nuevo Producto";
        document.getElementById("form-stock").disabled = false;
        modal.classList.add("active");
    } else {
        title.innerText = "Editar Producto";
        document.getElementById("form-stock").disabled = true; // Stock adjustment is done via stock adjustment dialog
        
        // Fetch details from local cache or API
        const prod = productsList.find(p => p.id === productId);
        if (prod) {
            document.getElementById("form-product-id").value = prod.id;
            document.getElementById("form-nombre").value = prod.nombre;
            document.getElementById("form-descripcion").value = prod.descripcion || '';
            document.getElementById("form-categoria").value = prod.categoria;
            document.getElementById("form-stock").value = prod.stock;
            document.getElementById("form-precio-compra").value = prod.precio_compra;
            document.getElementById("form-precio-venta").value = prod.precio_venta;
            document.getElementById("form-stock-minimo").value = prod.stock_minimo;
            calculateFormMargin();
            modal.classList.add("active");
        }
    }
}

function closeProductModal() {
    document.getElementById("product-modal").classList.remove("active");
}

function calculateFormMargin() {
    const compra = parseFloat(document.getElementById("form-precio-compra").value) || 0;
    const venta = parseFloat(document.getElementById("form-precio-venta").value) || 0;
    const indicator = document.getElementById("form-margin-percent");
    
    const ganancia = venta - compra;
    let porc = 0;
    if (compra > 0) {
        porc = (ganancia / compra) * 100;
    } else if (venta > 0) {
        porc = 100;
    }
    
    if (ganancia >= 0) {
        indicator.className = "text-success font-bold";
        indicator.innerText = `+${porc.toFixed(0)}% (+$${ganancia.toFixed(2)})`;
    } else {
        indicator.className = "text-danger font-bold";
        indicator.innerText = `${porc.toFixed(0)}% (-$${Math.abs(ganancia).toFixed(2)})`;
    }
}

function saveProduct(event) {
    event.preventDefault();
    const productId = document.getElementById("form-product-id").value;
    const payload = {
        nombre: document.getElementById("form-nombre").value,
        descripcion: document.getElementById("form-descripcion").value,
        categoria: document.getElementById("form-categoria").value,
        stock: parseInt(document.getElementById("form-stock").value) || 0,
        precio_compra: parseFloat(document.getElementById("form-precio-compra").value) || 0,
        precio_venta: parseFloat(document.getElementById("form-precio-venta").value) || 0,
        stock_minimo: parseInt(document.getElementById("form-stock-minimo").value) || 5
    };
    
    const url = productId ? `/api/productos/${productId}` : '/api/productos';
    const method = productId ? 'PUT' : 'POST';
    
    fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(res => {
        if (!res.ok) return res.json().then(d => { throw new Error(d.error) });
        return res.json();
    })
    .then(data => {
        showToast(productId ? "Producto actualizado correctamente" : "Producto agregado correctamente");
        closeProductModal();
        loadInventoryData();
        refreshCategoryDropdowns();
    })
    .catch(err => {
        showToast(err.message || "Error al guardar producto", "error");
    });
}

function deleteProduct(id, name) {
    if (confirm(`¿Estás seguro de que deseas eliminar el producto "${name}"? Esta acción no se puede deshacer.`)) {
        fetch(`/api/productos/${id}`, { method: 'DELETE' })
            .then(res => {
                if (!res.ok) throw new Error("Error al eliminar");
                showToast("Producto eliminado del inventario");
                loadInventoryData();
                refreshCategoryDropdowns();
            })
            .catch(err => showToast(err.message, "error"));
    }
}

// Stock Adjustment modal helpers
function openStockModal(productId, name, currentStock) {
    document.getElementById("stock-product-id").value = productId;
    document.getElementById("stock-product-name").innerText = name;
    document.getElementById("stock-product-current").innerText = currentStock;
    document.getElementById("stock-adjustment-quantity").value = 1;
    document.getElementById("stock-adjustment-type").value = "add";
    updateStockSign();
    
    document.getElementById("stock-modal").classList.add("active");
}

function closeStockModal() {
    document.getElementById("stock-modal").classList.remove("active");
}

function updateStockSign() {
    const type = document.getElementById("stock-adjustment-type").value;
    const sign = document.getElementById("stock-sign-indicator");
    if (type === 'add') {
        sign.innerText = "+";
        sign.style.color = "var(--color-success)";
    } else {
        sign.innerText = "-";
        sign.style.color = "var(--color-danger)";
    }
}

function saveStockAdjustment(event) {
    event.preventDefault();
    const id = document.getElementById("stock-product-id").value;
    const type = document.getElementById("stock-adjustment-type").value;
    let qty = parseInt(document.getElementById("stock-adjustment-quantity").value) || 0;
    
    if (type === 'subtract') {
        qty = -qty;
    }
    
    fetch(`/api/productos/${id}/stock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cambio: qty })
    })
    .then(res => {
        if (!res.ok) return res.json().then(d => { throw new Error(d.error) });
        return res.json();
    })
    .then(data => {
        showToast("Stock ajustado correctamente");
        closeStockModal();
        loadInventoryData();
    })
    .catch(err => {
        showToast(err.message || "Error al ajustar stock", "error");
    });
}

// --- SECTION 3: PUNTO DE VENTA (POS) LOGIC ---
function loadPOSProducts() {
    const buscar = document.getElementById("pos-search").value;
    const categoria = document.getElementById("pos-category-filter").value;
    
    fetch(`/api/productos?buscar=${encodeURIComponent(buscar)}&categoria=${encodeURIComponent(categoria)}`)
        .then(res => res.json())
        .then(products => {
            const grid = document.getElementById("pos-products-grid");
            grid.innerHTML = '';
            
            if (products.length === 0) {
                grid.innerHTML = `<div class="text-center text-muted" style="grid-column: 1/-1; padding: 40px;">No hay productos con este filtro.</div>`;
                return;
            }
            
            products.forEach(p => {
                const isOutOfStock = p.stock <= 0;
                const outClass = isOutOfStock ? 'out-of-stock' : '';
                const clickHandler = isOutOfStock ? '' : `onclick="addToCart(${p.id})"`;
                
                grid.innerHTML += `
                    <div class="pos-product-card ${outClass}" ${clickHandler}>
                        <span class="pos-cat">${p.categoria}</span>
                        <div class="pos-name">${p.nombre}</div>
                        <div class="pos-footer-row">
                            <span class="pos-price">$${p.precio_venta.toFixed(2)}</span>
                            <span class="pos-stock ${isOutOfStock ? 'text-danger' : 'text-muted'}">
                                ${isOutOfStock ? 'Agotado' : `${p.stock} disp.`}
                            </span>
                        </div>
                    </div>
                `;
            });
        });
}

function addToCart(productId) {
    // Check cache or fetch
    fetch(`/api/productos/${productId}`)
        .then(res => res.json())
        .then(product => {
            const existingItem = cart.find(item => item.id === productId);
            if (existingItem) {
                if (existingItem.qty >= product.stock) {
                    showToast(`Stock máximo alcanzado para ${product.nombre}`, "error");
                    return;
                }
                existingItem.qty++;
            } else {
                cart.push({
                    id: product.id,
                    nombre: product.nombre,
                    precio: product.precio_venta,
                    stockMax: product.stock,
                    qty: 1
                });
            }
            
            showToast(`${product.nombre} añadido al carrito`, "info");
            renderCart();
        });
}

function updateCartQty(productId, delta) {
    const item = cart.find(i => i.id === productId);
    if (!item) return;
    
    const newQty = item.qty + delta;
    if (newQty <= 0) {
        removeFromCart(productId);
        return;
    }
    
    if (newQty > item.stockMax) {
        showToast(`Stock insuficiente. Máximo disponible: ${item.stockMax}`, "error");
        return;
    }
    
    item.qty = newQty;
    renderCart();
}

function removeFromCart(productId) {
    cart = cart.filter(item => item.id !== productId);
    renderCart();
}

function clearCart() {
    cart = [];
    renderCart();
}

function renderCart() {
    const container = document.getElementById("cart-items-container");
    const subtotalText = document.getElementById("pos-summary-subtotal");
    const totalText = document.getElementById("pos-summary-total");
    
    container.innerHTML = '';
    
    if (cart.length === 0) {
        container.innerHTML = `
            <div class="empty-cart-message">
                <i class="fa-solid fa-cart-arrow-down"></i>
                <p>El carrito está vacío</p>
                <span>Haz clic en los productos para agregarlos</span>
            </div>
        `;
        subtotalText.innerText = "$0.00";
        totalText.innerText = "$0.00";
        return;
    }
    
    let total = 0.0;
    
    cart.forEach(item => {
        const sub = item.precio * item.qty;
        total += sub;
        
        container.innerHTML += `
            <div class="cart-item">
                <div class="cart-item-details">
                    <span class="cart-item-name" title="${item.nombre}">${item.nombre}</span>
                    <span class="cart-item-price">$${item.precio.toFixed(2)}</span>
                </div>
                <div class="cart-item-qty-control">
                    <button onclick="updateCartQty(${item.id}, -1)">-</button>
                    <span class="cart-item-qty">${item.qty}</span>
                    <button onclick="updateCartQty(${item.id}, 1)">+</button>
                </div>
                <span class="cart-item-subtotal">$${sub.toFixed(2)}</span>
                <button class="btn-icon btn-icon-danger" onclick="removeFromCart(${item.id})" style="padding: 0; background: transparent; width: 24px; height: 24px;" title="Remover">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>
        `;
    });
    
    subtotalText.innerText = `$${total.toFixed(2)}`;
    totalText.innerText = `$${total.toFixed(2)}`;
}

function checkoutCart() {
    if (cart.length === 0) {
        showToast("El carrito está vacío", "error");
        return;
    }
    
    // Get selected payment method
    const paymentRadio = document.querySelector('input[name="payment"]:checked');
    const paymentMethod = paymentRadio ? paymentRadio.value : 'Efectivo';
    
    // Prepare API items
    const items = cart.map(item => ({
        producto_id: item.id,
        cantidad: item.qty
    }));
    
    fetch('/api/ventas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: items, metodo_pago: paymentMethod })
    })
    .then(res => {
        if (!res.ok) return res.json().then(d => { throw new Error(d.error) });
        return res.json();
    })
    .then(data => {
        showToast(`¡Venta registrada con éxito! Folio #${data.venta_id}`, "success");
        clearCart();
        // Go back to dashboard to see results
        switchSection('dashboard');
    })
    .catch(err => {
        showToast(err.message || "Error al procesar la venta", "error");
    });
}

// --- SECTION 4: REPORTS LOGIC ---
function loadReportsData() {
    const start = document.getElementById("history-date-start").value;
    const end = document.getElementById("history-date-end").value;
    
    let url = '/api/reportes';
    let historyUrl = '/api/ventas';
    
    if (start || end) {
        // Query filters for sales history
        historyUrl += `?fecha_inicio=${start}&fecha_fin=${end}`;
    }
    
    // 1. Fetch main statistics
    fetch(url)
        .then(res => res.json())
        .then(data => {
            const totVentas = data.total_ventas || 0.0;
            const totGanancia = data.total_ganancia || 0.0;
            
            // Render basic summary statistics
            document.getElementById("report-stat-total-ventas").innerText = `$${totVentas.toFixed(2)}`;
            document.getElementById("report-stat-total-ganancia").innerText = `$${totGanancia.toFixed(2)}`;
            
            const margin = totVentas > 0 ? ((totGanancia / totVentas) * 100).toFixed(0) : '0';
            document.getElementById("report-stat-margen").innerText = `${margin}%`;
            
            // Draw Charts
            renderReportsCharts(data);
        });
        
    // 2. Fetch history table
    fetch(historyUrl)
        .then(res => res.json())
        .then(ventas => {
            const tbody = document.getElementById("sales-history-table-body");
            tbody.innerHTML = '';
            
            if (ventas.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="5" class="text-center text-muted">No se registraron ventas en el periodo seleccionado.</td>
                    </tr>
                `;
                return;
            }
            
            ventas.forEach(v => {
                // Compile list of item titles in the sale
                const prodSummary = v.detalles.map(d => `${d.nombre} (x${d.cantidad})`).join(', ');
                const fecha = new Date(v.fecha).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
                
                tbody.innerHTML += `
                    <tr>
                        <td><strong>#V-${v.id}</strong></td>
                        <td>${fecha}</td>
                        <td class="text-muted" title="${prodSummary}" style="max-width: 300px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                            ${prodSummary}
                        </td>
                        <td><span class="badge badge-success" style="background: rgba(99, 102, 241, 0.1); color: #6366f1;">${v.metodo_pago}</span></td>
                        <td class="font-bold">$${v.total.toFixed(2)}</td>
                    </tr>
                `;
            });
        });
}

function renderReportsCharts(data) {
    const themeColors = getThemeChartColor();
    
    // Top Products Bar Chart
    const ctxTop = document.getElementById('chart-productos-top').getContext('2d');
    const labelsTop = data.productos_mas_vendidos.map(p => p.nombre);
    const qtyTop = data.productos_mas_vendidos.map(p => p.unidades_vendidas);
    
    if (charts.reportsTopProducts) charts.reportsTopProducts.destroy();
    
    charts.reportsTopProducts = new Chart(ctxTop, {
        type: 'bar',
        data: {
            labels: labelsTop.length ? labelsTop : ['Sin datos'],
            datasets: [{
                label: 'Unidades Vendidas',
                data: qtyTop.length ? qtyTop : [0],
                backgroundColor: 'rgba(99, 102, 241, 0.75)',
                borderColor: '#6366f1',
                borderWidth: 1,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: themeColors.tooltipBg,
                    titleColor: themeColors.tooltipText,
                    bodyColor: themeColors.tooltipText
                }
            },
            scales: {
                y: {
                    grid: { color: themeColors.grid },
                    ticks: { color: themeColors.text, font: { family: 'Inter' }, stepSize: 1 }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: themeColors.text, font: { family: 'Inter' } }
                }
            }
        }
    });
    
    // Sales by Category Doughnut Chart
    const ctxCat = document.getElementById('chart-categorias-ventas').getContext('2d');
    const labelsCat = data.ventas_por_categoria.map(c => c.categoria);
    const totalsCat = data.ventas_por_categoria.map(c => c.total);
    
    if (charts.reportsCategories) charts.reportsCategories.destroy();
    
    // Generate palette of beautiful color schemes
    const presetPalette = ['#6366f1', '#10b981', '#ec4899', '#f59e0b', '#0ea5e9', '#8b5cf6'];
    
    charts.reportsCategories = new Chart(ctxCat, {
        type: 'doughnut',
        data: {
            labels: labelsCat.length ? labelsCat : ['Sin categorías'],
            datasets: [{
                data: totalsCat.length ? totalsCat : [0],
                backgroundColor: presetPalette.slice(0, labelsCat.length || 1),
                borderWidth: 2,
                borderColor: themeColors.tooltipBg
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: themeColors.text, font: { family: 'Inter' } }
                },
                tooltip: {
                    backgroundColor: themeColors.tooltipBg,
                    titleColor: themeColors.tooltipText,
                    bodyColor: themeColors.tooltipText
                }
            }
        }
    });
}

// --- AUXILIARY FUNCTIONS ---
function escapeHtml(unsafe) {
    return unsafe
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}
