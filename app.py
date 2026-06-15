from flask import Flask, jsonify, request, render_template
import database

app = Flask(__name__)

# Asegurar que la base de datos esté inicializada al arrancar la app
with app.app_context():
    database.init_db()

@app.route('/')
def index():
    return render_template('index.html')

# --- ENDPOINTS DE PRODUCTOS ---

@app.route('/api/productos', methods=['GET'])
def get_productos():
    buscar = request.args.get('buscar', '')
    categoria = request.args.get('categoria', '')
    stock_bajo = request.args.get('stock_bajo', 'false').lower() == 'true'
    
    try:
        productos = database.get_productos(buscar=buscar, categoria=categoria, stock_bajo=stock_bajo)
        return jsonify(productos), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/productos/<int:producto_id>', methods=['GET'])
def get_producto(producto_id):
    try:
        producto = database.get_producto_by_id(producto_id)
        if producto:
            return jsonify(producto), 200
        return jsonify({'error': 'Producto no encontrado'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/productos', methods=['POST'])
def add_producto():
    data = request.json
    try:
        nombre = data.get('nombre')
        descripcion = data.get('descripcion', '')
        precio_compra = float(data.get('precio_compra', 0.0))
        precio_venta = float(data.get('precio_venta', 0.0))
        stock = int(data.get('stock', 0))
        stock_minimo = int(data.get('stock_minimo', 5))
        categoria = data.get('categoria', 'General')
        
        if not nombre:
            return jsonify({'error': 'El nombre del producto es obligatorio.'}), 400
        if precio_compra < 0 or precio_venta < 0 or stock < 0 or stock_minimo < 0:
            return jsonify({'error': 'Los valores numéricos no pueden ser negativos.'}), 400
            
        new_id = database.add_producto(nombre, descripcion, precio_compra, precio_venta, stock, stock_minimo, categoria)
        return jsonify({'message': 'Producto creado con éxito', 'id': new_id}), 201
    except ValueError:
        return jsonify({'error': 'Formato numérico inválido'}), 400
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/productos/<int:producto_id>', methods=['PUT'])
def update_producto(producto_id):
    data = request.json
    try:
        nombre = data.get('nombre')
        descripcion = data.get('descripcion', '')
        precio_compra = float(data.get('precio_compra', 0.0))
        precio_venta = float(data.get('precio_venta', 0.0))
        stock = int(data.get('stock', 0))
        stock_minimo = int(data.get('stock_minimo', 5))
        categoria = data.get('categoria', 'General')
        
        if not nombre:
            return jsonify({'error': 'El nombre del producto es obligatorio.'}), 400
        if precio_compra < 0 or precio_venta < 0 or stock < 0 or stock_minimo < 0:
            return jsonify({'error': 'Los valores numéricos no pueden ser negativos.'}), 400
            
        updated = database.update_producto(producto_id, nombre, descripcion, precio_compra, precio_venta, stock, stock_minimo, categoria)
        if updated:
            return jsonify({'message': 'Producto actualizado con éxito'}), 200
        return jsonify({'error': 'Producto no encontrado'}), 404
    except ValueError:
        return jsonify({'error': 'Formato numérico inválido'}), 400
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/productos/<int:producto_id>/stock', methods=['POST'])
def update_stock(producto_id):
    data = request.json
    try:
        cantidad = int(data.get('cambio', 0))
        updated = database.update_stock(producto_id, cantidad)
        if updated:
            return jsonify({'message': 'Stock actualizado con éxito'}), 200
        return jsonify({'error': 'Producto no encontrado'}), 404
    except ValueError:
        return jsonify({'error': 'Cantidad no válida'}), 400
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/productos/<int:producto_id>', methods=['DELETE'])
def delete_producto(producto_id):
    try:
        deleted = database.delete_producto(producto_id)
        if deleted:
            return jsonify({'message': 'Producto eliminado con éxito'}), 200
        return jsonify({'error': 'Producto no encontrado'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# --- ENDPOINTS DE VENTAS Y REPORTES ---

@app.route('/api/ventas', methods=['POST'])
def registrar_venta():
    data = request.json
    try:
        items = data.get('items', [])
        metodo_pago = data.get('metodo_pago', 'Efectivo')
        
        if not items:
            return jsonify({'error': 'El carrito de ventas no puede estar vacío.'}), 400
            
        venta_id = database.registrar_venta(items, metodo_pago)
        return jsonify({'message': 'Venta registrada con éxito', 'venta_id': venta_id}), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/ventas', methods=['GET'])
def get_ventas():
    fecha_inicio = request.args.get('fecha_inicio', None)
    fecha_fin = request.args.get('fecha_fin', None)
    try:
        ventas = database.get_ventas(fecha_inicio, fecha_fin)
        return jsonify(ventas), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/dashboard', methods=['GET'])
def get_dashboard():
    try:
        stats = database.get_dashboard_stats()
        return jsonify(stats), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/reportes', methods=['GET'])
def get_reportes():
    try:
        reporte = database.get_reporte_ventas()
        return jsonify(reporte), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    # Ejecutar en el host local
    app.run(debug=True, port=5000)
