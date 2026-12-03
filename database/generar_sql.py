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

lines.append('-- 1. USUARIOS INICIALES (Hashes BCrypt reales generados con BCryptPasswordEncoder)')
lines.append('-- Contraseñas de prueba: admin123, vendedor123, cliente123')
lines.append("INSERT IGNORE INTO usuarios (username, password, nombre, rol) VALUES")
lines.append("('admin', '$2a$10$XpKw/BBGtGmWKQJ3uMtP0OdW2Sw8Cz6Sx0u90I7ieiblJ1wZd7QCe', 'Administrador General', 'ADMINISTRADOR'),")
lines.append("('vendedor', '$2a$10$l4sAESylNj5DOkApPojpVuJbAkjD.GZjO/85WNYpJEQMc.rzpcqAC', 'Juan Vendedor', 'VENDEDOR'),")
lines.append("('cliente', '$2a$10$8SDx3n4MpQvUuHO377NiAOmzDyI/zWFK2RXMJLO2j6iqN508zDtJW', 'Pedro Cliente', 'CLIENTE');\n")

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

create_table_sql = """CREATE TABLE IF NOT EXISTS usuarios (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(60) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    nombre VARCHAR(120) NOT NULL,
    rol VARCHAR(30) NOT NULL
);

CREATE TABLE IF NOT EXISTS productos (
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
