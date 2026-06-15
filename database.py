import sqlite3
import os
from datetime import datetime

DATABASE_NAME = 'inventario.db'

def get_db_connection():
    conn = sqlite3.connect(DATABASE_NAME)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    """Inicializa la base de datos con las tablas necesarias y datos de prueba si está vacía."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Crear tabla de productos
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS productos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL,
            descripcion TEXT,
            precio_compra REAL NOT NULL,
            precio_venta REAL NOT NULL,
            stock INTEGER NOT NULL DEFAULT 0,
            stock_minimo INTEGER NOT NULL DEFAULT 5,
            categoria TEXT NOT NULL
        )
    ''')
    
    # Crear tabla de ventas
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS ventas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            total REAL NOT NULL,
            metodo_pago TEXT NOT NULL DEFAULT 'Efectivo'
        )
    ''')
    
    # Crear tabla de detalle de ventas
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS detalle_ventas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            venta_id INTEGER NOT NULL,
            producto_id INTEGER NOT NULL,
            cantidad INTEGER NOT NULL,
            precio_unitario REAL NOT NULL,
            FOREIGN KEY (venta_id) REFERENCES ventas (id) ON DELETE CASCADE,
            FOREIGN KEY (producto_id) REFERENCES productos (id)
        )
    ''')
    
    # Verificar si ya existen productos, si no, insertar datos semilla
    cursor.execute('SELECT COUNT(*) FROM productos')
    if cursor.fetchone()[0] == 0:
        semilla_productos = [
            # Colmado
            ('Arroz Premium (1 lb)', 'Arroz de grano largo seleccionado', 25.0, 35.0, 50, 10, 'Colmado / Abarrotes'),
            ('Aceite Vegetal 1L', 'Aceite comestible para cocinar', 80.0, 110.0, 15, 5, 'Colmado / Abarrotes'),
            ('Refresco de Cola 2L', 'Bebida carbonatada refrescante', 45.0, 65.0, 8, 10, 'Colmado / Abarrotes'), # bajo stock intencional
            
            # Ferretería
            ('Martillo de Uña 16oz', 'Martillo con mango de fibra de vidrio', 250.0, 390.0, 12, 3, 'Ferretería'),
            ('Cinta Métrica 5m', 'Cinta métrica resistente a impactos', 90.0, 150.0, 20, 5, 'Ferretería'),
            ('Clavos de Acero 2" (Caja)', 'Caja de 100 clavos para concreto', 75.0, 120.0, 3, 5, 'Ferretería'), # bajo stock intencional
            
            # Tienda de Ropa
            ('Camiseta Básica Algodón', 'Camiseta color negro, talla M', 150.0, 290.0, 25, 5, 'Tienda de Ropa'),
            ('Jeans Clásicos Azul', 'Pantalón denim para caballero', 450.0, 890.0, 10, 4, 'Tienda de Ropa'),
            ('Zapatillas Deportivas', 'Calzado running unisex talla 40', 800.0, 1490.0, 2, 3, 'Tienda de Ropa') # bajo stock intencional
        ]
        cursor.executemany('''
            INSERT INTO productos (nombre, descripcion, precio_compra, precio_venta, stock, stock_minimo, categoria)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ''', semilla_productos)
        
        # También agreguemos algunas ventas del mes para que los reportes no estén en blanco
        cursor.execute("INSERT INTO ventas (fecha, total, metodo_pago) VALUES (datetime('now', '-5 days'), 210.0, 'Efectivo')")
        venta1_id = cursor.lastrowid
        cursor.executemany("INSERT INTO detalle_ventas (venta_id, producto_id, cantidad, precio_unitario) VALUES (?, ?, ?, ?)", [
            (venta1_id, 1, 2, 35.0), # 2 arroces
            (venta1_id, 2, 1, 110.0), # 1 aceite
            (venta1_id, 3, 1, 65.0)  # 1 refresco
        ])

        cursor.execute("INSERT INTO ventas (fecha, total, metodo_pago) VALUES (datetime('now', '-2 days'), 660.0, 'Tarjeta')")
        venta2_id = cursor.lastrowid
        cursor.executemany("INSERT INTO detalle_ventas (venta_id, producto_id, cantidad, precio_unitario) VALUES (?, ?, ?, ?)", [
            (venta2_id, 4, 1, 390.0), # 1 martillo
            (venta2_id, 5, 1, 150.0), # 1 cinta
            (venta2_id, 6, 1, 120.0)  # 1 clavos
        ])

        cursor.execute("INSERT INTO ventas (fecha, total, metodo_pago) VALUES (datetime('now'), 1180.0, 'Efectivo')")
        venta3_id = cursor.lastrowid
        cursor.executemany("INSERT INTO detalle_ventas (venta_id, producto_id, cantidad, precio_unitario) VALUES (?, ?, ?, ?)", [
            (venta3_id, 7, 1, 290.0), # 1 camiseta
            (venta3_id, 8, 1, 890.0)  # 1 jeans
        ])

        conn.commit()
    
    conn.close()

# --- FUNCIONES DE PRODUCTOS ---

def get_productos(buscar="", categoria="", stock_bajo=False):
    conn = get_db_connection()
    cursor = conn.cursor()
    query = "SELECT * FROM productos WHERE 1=1"
    params = []
    
    if buscar:
        query += " AND (nombre LIKE ? OR descripcion LIKE ?)"
        params.extend([f"%{buscar}%", f"%{buscar}%"])
        
    if categoria:
        query += " AND categoria = ?"
        params.append(categoria)
        
    if stock_bajo:
        query += " AND stock <= stock_minimo"
        
    query += " ORDER BY nombre ASC"
    cursor.execute(query, params)
    productos = [dict(row) for row in cursor.fetchall()]
    conn.close()
    return productos

def get_producto_by_id(producto_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM productos WHERE id = ?", (producto_id,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None

def add_producto(nombre, descripcion, precio_compra, precio_venta, stock, stock_minimo, categoria):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO productos (nombre, descripcion, precio_compra, precio_venta, stock, stock_minimo, categoria)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    ''', (nombre, descripcion, precio_compra, precio_venta, stock, stock_minimo, categoria))
    new_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return new_id

def update_producto(producto_id, nombre, descripcion, precio_compra, precio_venta, stock, stock_minimo, categoria):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        UPDATE productos 
        SET nombre = ?, descripcion = ?, precio_compra = ?, precio_venta = ?, stock = ?, stock_minimo = ?, categoria = ?
        WHERE id = ?
    ''', (nombre, descripcion, precio_compra, precio_venta, stock, stock_minimo, categoria, producto_id))
    changes = conn.total_changes
    conn.commit()
    conn.close()
    return changes > 0

def update_stock(producto_id, cantidad_cambio):
    """Ajusta el stock sumando o restando una cantidad."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE productos SET stock = stock + ? WHERE id = ?", (cantidad_cambio, producto_id))
    changes = conn.total_changes
    conn.commit()
    conn.close()
    return changes > 0

def delete_producto(producto_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM productos WHERE id = ?", (producto_id,))
    changes = conn.total_changes
    conn.commit()
    conn.close()
    return changes > 0

# --- FUNCIONES DE VENTAS ---

def registrar_venta(items, metodo_pago):
    """
    Registra una venta y actualiza el stock de los productos correspondientes.
    items debe ser una lista de diccionarios: [{'producto_id': 1, 'cantidad': 2}, ...]
    """
    conn = get_db_connection()
    cursor = conn.cursor()
    
    try:
        # 1. Calcular el total de la venta
        total_venta = 0.0
        detalles_preparados = []
        
        for item in items:
            p_id = item['producto_id']
            cant = int(item['cantidad'])
            
            # Obtener datos del producto para validar stock y precio
            cursor.execute("SELECT stock, precio_venta, nombre FROM productos WHERE id = ?", (p_id,))
            prod = cursor.fetchone()
            if not prod:
                raise Exception(f"El producto con ID {p_id} no existe.")
            
            if prod['stock'] < cant:
                raise Exception(f"Stock insuficiente para '{prod['nombre']}'. Disponible: {prod['stock']}, Solicitado: {cant}")
            
            subtotal = prod['precio_venta'] * cant
            total_venta += subtotal
            
            detalles_preparados.append({
                'producto_id': p_id,
                'cantidad': cant,
                'precio_unitario': prod['precio_venta']
            })
            
        # 2. Insertar venta
        cursor.execute('''
            INSERT INTO ventas (total, metodo_pago)
            VALUES (?, ?)
        ''', (total_venta, metodo_pago))
        venta_id = cursor.lastrowid
        
        # 3. Insertar detalles de venta y actualizar stock
        for det in detalles_preparados:
            cursor.execute('''
                INSERT INTO detalle_ventas (venta_id, producto_id, cantidad, precio_unitario)
                VALUES (?, ?, ?, ?)
            ''', (venta_id, det['producto_id'], det['cantidad'], det['precio_unitario']))
            
            # Descontar stock
            cursor.execute('''
                UPDATE productos 
                SET stock = stock - ? 
                WHERE id = ?
            ''', (det['cantidad'], det['producto_id']))
            
        conn.commit()
        return venta_id
        
    except Exception as e:
        conn.rollback()
        raise e
    finally:
        conn.close()

def get_ventas(fecha_inicio=None, fecha_fin=None):
    conn = get_db_connection()
    cursor = conn.cursor()
    query = "SELECT * FROM ventas WHERE 1=1"
    params = []
    
    if fecha_inicio:
        query += " AND date(fecha) >= date(?)"
        params.append(fecha_inicio)
    if fecha_fin:
        query += " AND date(fecha) <= date(?)"
        params.append(fecha_fin)
        
    query += " ORDER BY fecha DESC"
    cursor.execute(query, params)
    ventas = [dict(row) for row in cursor.fetchall()]
    
    # Obtener detalles de cada venta
    for venta in ventas:
        cursor.execute('''
            SELECT dv.*, p.nombre 
            FROM detalle_ventas dv
            JOIN productos p ON dv.producto_id = p.id
            WHERE dv.venta_id = ?
        ''', (venta['id'],))
        venta['detalles'] = [dict(r) for r in cursor.fetchall()]
        
    conn.close()
    return ventas

# --- REPORTES Y ESTADÍSTICAS ---

def get_dashboard_stats():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Valor total del inventario (precio_compra * stock)
    cursor.execute("SELECT SUM(precio_compra * stock) FROM productos")
    valor_inventario_compra = cursor.fetchone()[0] or 0.0
    
    # Valor total estimado de venta (precio_venta * stock)
    cursor.execute("SELECT SUM(precio_venta * stock) FROM productos")
    valor_inventario_venta = cursor.fetchone()[0] or 0.0
    
    # Cantidad total de productos diferentes
    cursor.execute("SELECT COUNT(*) FROM productos")
    total_productos = cursor.fetchone()[0] or 0
    
    # Productos con stock bajo
    cursor.execute("SELECT COUNT(*) FROM productos WHERE stock <= stock_minimo")
    stock_bajo = cursor.fetchone()[0] or 0
    
    # Ventas de hoy
    cursor.execute("SELECT SUM(total) FROM ventas WHERE date(fecha) = date('now')")
    ventas_hoy = cursor.fetchone()[0] or 0.0
    
    conn.close()
    return {
        'valor_inventario_compra': valor_inventario_compra,
        'valor_inventario_venta': valor_inventario_venta,
        'total_productos': total_productos,
        'stock_bajo': stock_bajo,
        'ventas_hoy': ventas_hoy
    }

def get_reporte_ventas():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # 1. Ventas y ganancias históricas
    # Ganancia = (precio_venta_detalle - precio_compra_prod) * cantidad
    cursor.execute('''
        SELECT 
            SUM(dv.cantidad * dv.precio_unitario) as total_ventas,
            SUM(dv.cantidad * (dv.precio_unitario - p.precio_compra)) as total_ganancia
        FROM detalle_ventas dv
        JOIN productos p ON dv.producto_id = p.id
    ''')
    res_acumulados = cursor.fetchone()
    total_ventas = res_acumulados['total_ventas'] or 0.0
    total_ganancia = res_acumulados['total_ganancia'] or 0.0
    
    # 2. Ventas agrupadas por día (últimos 7 días)
    cursor.execute('''
        SELECT 
            date(v.fecha) as dia, 
            SUM(v.total) as total,
            SUM(dv.cantidad * (dv.precio_unitario - p.precio_compra)) as ganancia
        FROM ventas v
        JOIN detalle_ventas dv ON v.id = dv.venta_id
        JOIN productos p ON dv.producto_id = p.id
        WHERE v.fecha >= datetime('now', '-7 days')
        GROUP BY date(v.fecha)
        ORDER BY date(v.fecha) ASC
    ''')
    ventas_por_dia = [dict(row) for row in cursor.fetchall()]
    
    # 3. Productos más vendidos
    cursor.execute('''
        SELECT 
            p.nombre, 
            SUM(dv.cantidad) as unidades_vendidas,
            SUM(dv.cantidad * dv.precio_unitario) as total_generado
        FROM detalle_ventas dv
        JOIN productos p ON dv.producto_id = p.id
        GROUP BY dv.producto_id
        ORDER BY unidades_vendidas DESC
        LIMIT 5
    ''')
    productos_mas_vendidos = [dict(row) for row in cursor.fetchall()]
    
    # 4. Ventas por categoría
    cursor.execute('''
        SELECT 
            p.categoria, 
            SUM(dv.cantidad * dv.precio_unitario) as total
        FROM detalle_ventas dv
        JOIN productos p ON dv.producto_id = p.id
        GROUP BY p.categoria
        ORDER BY total DESC
    ''')
    ventas_por_categoria = [dict(row) for row in cursor.fetchall()]
    
    conn.close()
    return {
        'total_ventas': total_ventas,
        'total_ganancia': total_ganancia,
        'ventas_por_dia': ventas_por_dia,
        'productos_mas_vendidos': productos_mas_vendidos,
        'ventas_por_categoria': ventas_por_categoria
    }
