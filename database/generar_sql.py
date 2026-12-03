import json

with open(r'c:\tienda-sonido-vivo\frontend\src\data\productosSonidoVivo.js', 'r', encoding='utf-8') as f:
    content = f.read()

start = content.find('[')
end = content.rfind(']') + 1
prods = json.loads(content[start:end])

lines = []
lines.append('-- ============================================================')
lines.append('-- Script de Carga de Datos Iniciales - Tienda Sonido Vivo')
lines.append('-- Base de Datos: sonido_vivo')
lines.append('-- ============================================================\n')

lines.append('-- 1. USUARIOS INICIALES')
lines.append('-- Los usuarios base (admin, vendedor, cliente) son creados automáticamente por DataLoader.java')
lines.append('-- al iniciar el backend usando BCryptPasswordEncoder real (sin hashes estáticos).\n')

lines.append('-- 2. PRODUCTOS INICIALES (51 Instrumentos y Equipos de Audio)')
for p in prods:
    desc = p.get('descripcion', '').replace("'", "''")
    nom = p.get('nombre', '').replace("'", "''")
    marca = p.get('marca', '').replace("'", "''")
    cat = p.get('categoria', '').replace("'", "''")
    mod = p.get('modelo', '').replace("'", "''")
    img = p.get('imagen', '').replace("'", "''")
    line = f"INSERT IGNORE INTO productos (codigo, nombre, marca, modelo, categoria, descripcion, imagen, precio, stock) VALUES ('{p['codigo']}', '{nom}', '{marca}', '{mod}', '{cat}', '{desc}', '{img}', {p['precio']}, {p['stock']});"
    lines.append(line)

create_table_sql = """CREATE TABLE IF NOT EXISTS productos (
    codigo VARCHAR(50) NOT NULL PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    marca VARCHAR(80),
    modelo VARCHAR(80),
    categoria VARCHAR(100),
    descripcion TEXT,
    imagen VARCHAR(500),
    precio DOUBLE NOT NULL,
    stock INT NOT NULL
);

"""

output_data_sql = '\n'.join(lines) + '\n'
output_init_sql = '\n'.join(lines[:5]) + '\n' + create_table_sql + '\n'.join(lines[5:]) + '\n'

with open(r'c:\tienda-sonido-vivo\database\init.sql', 'w', encoding='utf-8') as out:
    out.write(output_init_sql)

with open(r'c:\tienda-sonido-vivo\backend\src\main\resources\data.sql', 'w', encoding='utf-8') as out:
    out.write(output_data_sql)

print(f"Completado exitosamente con {len(prods)} productos.")
