"""Guardarraíles automáticos de Dexter para un repositorio web.

Por defecto revisa solo las líneas añadidas respecto a la rama base, para frenar
patrones nuevos sin bloquear el código heredado. Con --todo revisa el árbol entero
y sirve para planificar la limpieza.

    python3 comprobar.py [--base origin/main] [--todo] [--repo RUTA]

Sale con 1 si hay algún hallazgo «bloquea». La configuración opcional vive en
.guardarrailes.json en la raíz del repo (ver plantilla junto a este script).
"""
import argparse
import fnmatch
import json
from pathlib import Path
import re
import subprocess
import sys

FRONT = {".css", ".scss", ".sass", ".less", ".tsx", ".jsx", ".vue", ".svelte", ".astro", ".html"}
CODIGO = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".vue", ".svelte", ".astro", ".py"}
IGNORAR = ("node_modules/", ".next/", "dist/", "build/", ".turbo/", "coverage/", "vendor/", ".git/")

PERMITIR_COMENTARIO = re.compile(
    r"(CR[IÍ]TICO:|ARQUITECTURA:|SEGURIDAD:|eslint-|@ts-|prettier-ignore|stylelint-|biome-ignore|"
    r"noqa|type:\s*ignore|istanbul|c8 |#!|@license|SPDX|TODO\(#|tslint:|jsx\s|@jsx|@vitest|@jest|"
    r"webpackChunkName|@refresh|sourceMappingURL|use (client|server)|<reference)")

SIN_VALOR = r"(?!\s*(none|var\(|inherit|initial|unset))"
SERVIDOR = re.compile(r"(^|/)(api|server|actions?)/|\.server\.|route\.(ts|js)$")

REGLAS = [
    ("FE-04", "bloquea", FRONT,
     re.compile(r"box-shadow\s*:" + SIN_VALOR + r"\s*(inset\s+)?-?[\d.]+\w*\s+-?[\d.]+\w*\s+[1-9]"), None,
     "Sombra literal con desenfoque: usa el token de elevación del proyecto o quítala."),
    ("FE-04", "revisar", FRONT, re.compile(r"(?<![\w-])shadow-(sm|md|lg|xl|2xl|inner|\[)"), None,
     "Sombra de utilidad: solo si el token y la función lo justifican."),
    ("FE-05", "bloquea", FRONT,
     re.compile(r"(text-shadow\s*:" + SIN_VALOR + r"|drop-shadow\(|(?<![\w-])drop-shadow-|"
                r"box-shadow\s*:([^;]*,)?\s*(inset\s+)?0\s+0\s+[1-9])"), None,
     "Brillo (glow): sin función de foco, separación o legibilidad no se pone."),
    ("FE-06", "bloquea", FRONT, re.compile(r"(linear|radial|conic)-gradient\((?![^)]*var\()"),
     re.compile(r"mask|gradient\(\s*(to \w+,\s*)?currentColor", re.I),
     "Degradado literal: solo con token de marca o diseño copiado a propósito."),
    ("FE-06", "revisar", FRONT, re.compile(r"(?<![\w-])(bg-gradient-to-|bg-linear-|bg-radial|from-(purple|violet|fuchsia|indigo)-)"), None,
     "Degradado de utilidad: confirma que es una decisión de diseño."),
    ("FE-07", "bloquea", FRONT, re.compile(r"(?<![\w-])border(-(top|right|bottom|left))?\s*:\s*\d+px\s+\w+\s+(#|rgb|hsl)"), None,
     "Borde con color literal: usa el token de borde o quítalo si no separa nada."),
    ("FE-08", "bloquea", FRONT, re.compile(r"(border-left\s*:\s*[2-9]\d*px|border-inline-start\s*:\s*[2-9]\d*px|(?<![\w-])border-l-[2-8](?![\d])|(?<![\w-])border-l-\[)"), None,
     "Franja de acento lateral: recurso genérico que no existe en los tokens."),
    ("FE-18", "bloquea", FRONT, re.compile(r"(background-clip\s*:\s*text|(?<![\w-])bg-clip-text(?![\w-]))"), None,
     "IA slop: texto con degradado. Color sólido; el énfasis sale del peso o el tamaño."),
    ("FE-18", "bloquea", FRONT,
     re.compile(r"box-shadow\s*:\s*(inset\s+)?-?[1-9][\d.]*px\s+-?[1-9][\d.]*px\s+0(px)?\s*(?![\d.])"), None,
     "IA slop: sombra dura desplazada sin desenfoque. Solo en un mundo neobrutalista elegido por Rubén."),
    ("FE-18", "revisar", FRONT,
     re.compile(r"(cubic-bezier\(\s*[\d.]+\s*,\s*(-|1\.\d*[1-9]|[2-9])|cubic-bezier\(\s*[\d.]+\s*,\s*[\d.-]+\s*,\s*[\d.]+\s*,\s*(-|1\.\d*[1-9]|[2-9])|(?<![\w-])animate-bounce(?![\w-])|ease-?(out|in)?-?(back|elastic|bounce))"), None,
     "IA slop: easing con rebote o elástico. Ease-out exponencial que asienta rápido."),
    ("FE-18", "revisar", FRONT, re.compile(r"((?<![\w-])animate-pulse(?![\w-])|(?<![\w-])animate-ping(?![\w-]))"), None,
     "IA slop: pulso o latido. Solo si indica actividad real (carga), nunca un punto de estado decorativo."),
    ("FE-18", "revisar", FRONT, re.compile(r"(@keyframes\s+[\w-]*marquee|(?<![\w-])animate-marquee|<marquee)", re.I), None,
     "IA slop: marquesina que se mueve sola. Quieta o con control de pausa."),
    ("FE-18", "revisar", FRONT, re.compile(r"(backdrop-filter\s*:" + SIN_VALOR + r"|(?<![\w-])backdrop-blur)"), None,
     "IA slop: cristal/blur. Solo si resuelve un problema real de capas, nunca como decoración."),
    ("FE-18", "revisar", FRONT, re.compile(r"(text-align\s*:\s*justify|(?<![\w-])text-justify(?![\w-]))"), None,
     "IA slop: texto justificado. Alinea a la izquierda."),
    ("FE-18", "revisar", FRONT | {".ts", ".js", ".json"},
     re.compile(r"(font-family\s*:[^;]*\b(Inter|Geist|Space Grotesk|Fraunces|Playfair Display|Plus Jakarta Sans|DM Sans|Outfit|Syne)\b|"
                r"next/font/google[\"'].*\b(Inter|Geist|Space_Grotesk|Fraunces|Playfair_Display|Plus_Jakarta_Sans|DM_Sans|Outfit|Syne)\b|"
                r"\bimport\s*\{[^}]*\b(Inter|Geist|Space_Grotesk|Fraunces|Playfair_Display|Plus_Jakarta_Sans|DM_Sans|Outfit|Syne)\b[^}]*\}\s*from\s*[\"']next/font)"), None,
     "IA slop: fuente por defecto de IA. Vale si es la fuente de marca de la web; en una página nueva, elige por carácter."),
    ("FE-18", "revisar", {".tsx", ".jsx", ".vue", ".svelte", ".astro", ".html", ".json"}, re.compile(r"\s—\s|\w—\w"), None,
     "IA slop: guion largo en un texto de interfaz. Punto, coma o reescribir."),
    ("FE-10", "revisar", {".tsx", ".jsx", ".vue", ".svelte", ".astro"}, re.compile(r"(#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\(\s*\d)"), None,
     "Color literal en un componente: usa el token."),
    ("BE-02", "bloquea", None, re.compile(r"(NEXT_PUBLIC|VITE|PUBLIC|EXPO_PUBLIC|REACT_APP)_[A-Z0-9_]*(SECRET|PRIVATE|SERVICE_ROLE|PASSWORD|API_KEY|TOKEN)(?![A-Z])"), None,
     "Variable pública con nombre de secreto: esa clave acabaría en el navegador."),
    ("BE-02", "bloquea", None, re.compile(r"(sk_live_[A-Za-z0-9]|sk-ant-[A-Za-z0-9]|sk-proj-[A-Za-z0-9]|service_role[\"']?\s*[:=]\s*[\"']ey)"), None,
     "Credencial en el código: muévela al gestor de secretos y rótala."),
    ("BE-01", "bloquea", CODIGO, re.compile(r"(password|contrasena|contraseña)[\"']?\s*[:=]\s*(req\.body|body|input|data|form|values|args)\.\w*pass", re.I), None,
     "Contraseña guardada tal cual: aplica hash (argon2/bcrypt/scrypt) o delega en el proveedor de auth."),
    ("BE-04", "servidor", CODIGO, re.compile(r"catch\s*(\(\s*\w*\s*\))?\s*\{\s*\}|except[^:]*:\s*pass\b"), None,
     "Error silenciado: regístralo en el registro de errores o propágalo."),
]


def cargar_config(repo):
    ruta = repo / ".guardarrailes.json"
    if not ruta.exists():
        return {}
    return json.loads(ruta.read_text())


def ignorado(ruta, config):
    if any(parte in ruta for parte in IGNORAR):
        return True
    return any(fnmatch.fnmatch(ruta, patron) for patron in config.get("ignorar", []))


def lineas_añadidas(repo, base):
    salida = subprocess.run(["git", "diff", "-U0", "--no-color", f"{base}...HEAD"], cwd=repo,
                            capture_output=True, text=True, check=True).stdout
    salida += subprocess.run(["git", "diff", "-U0", "--no-color", "HEAD"], cwd=repo,
                             capture_output=True, text=True, check=True).stdout
    actual, numero, vistas = None, 0, set()
    for linea in salida.splitlines():
        if linea.startswith("+++ "):
            actual = linea[6:] if linea.startswith("+++ b/") else None
        elif linea.startswith("@@"):
            numero = int(re.search(r"\+(\d+)", linea).group(1))
        elif actual and linea.startswith("+"):
            clave = (actual, numero)
            if clave not in vistas:
                vistas.add(clave)
                yield actual, numero, linea[1:]
            numero += 1
    yield from todas_las_lineas(repo, ["--others", "--exclude-standard"])


def todas_las_lineas(repo, filtro=()):
    archivos = subprocess.run(["git", "ls-files", *filtro], cwd=repo, capture_output=True, text=True, check=True).stdout
    for ruta in archivos.splitlines():
        path = repo / ruta
        if not path.is_file() or path.stat().st_size > 400_000:
            continue
        try:
            texto = path.read_text()
        except (UnicodeDecodeError, OSError):
            continue
        for numero, linea in enumerate(texto.splitlines(), 1):
            yield ruta, numero, linea


def es_comentario(ruta, linea):
    s = linea.strip()
    ext = Path(ruta).suffix
    if ext in {".css", ".scss"} and (s == "*," or re.match(r"\*(?::|,|\s*\{)", s)):
        return False
    if ext == ".py":
        return s.startswith("#")
    if ext in CODIGO or ext in FRONT:
        return s.startswith("//") or s.startswith("/*") or (s.startswith("*") and not s.startswith("*/")) or s.startswith("{/*")
    return False


def es_cliente(repo, ruta, cache={}):
    if (repo, ruta) not in cache:
        try:
            cabecera = (repo / ruta).read_text(errors="replace")[:300]
        except OSError:
            cabecera = ""
        cache[(repo, ruta)] = bool(re.search(r"^\s*[\"']use client[\"']", cabecera, re.M))
    return cache[(repo, ruta)]


def capas(repo, ruta, linea, config):
    for regla in config.get("capas", []):
        desde = regla["desde"]
        if desde == "use client":
            if not es_cliente(repo, ruta):
                continue
        elif not fnmatch.fnmatch(ruta, desde):
            continue
        if re.search(r"\b(import|from|require)\b", linea) and not re.match(r"\s*(import|export)\s+type\b", linea):
            for prohibido in regla["no_importar"]:
                if prohibido in linea:
                    yield f"«{regla['desde']}» no puede importar «{prohibido}». {regla.get('motivo', '')}".strip()


def revisar(repo, base, todo):
    config = cargar_config(repo)
    permitidos = [re.compile(p) for p in config.get("permitir", [])]
    hallazgos = []
    origen = todas_las_lineas(repo, ["--cached", "--others", "--exclude-standard"]) if todo else lineas_añadidas(repo, base)
    for ruta, numero, linea in origen:
        if ignorado(ruta, config) or any(p.search(linea) for p in permitidos):
            continue
        ext = Path(ruta).suffix
        por_regla = config.get("ignorar_por_regla", {})
        for rid, nivel, exts, patron, excepto, mensaje in REGLAS:
            if exts is not None and ext not in exts or rid in config.get("desactivar", []):
                continue
            if any(fnmatch.fnmatch(ruta, patron_ruta) for patron_ruta in por_regla.get(rid, [])):
                continue
            if not patron.search(linea) or (excepto and excepto.search(linea)):
                continue
            if rid.startswith("FE") and es_comentario(ruta, linea):
                continue
            if nivel == "servidor":
                nivel = "bloquea" if SERVIDOR.search(ruta) else "revisar"
            hallazgos.append((rid, nivel, ruta, numero, mensaje))
        if es_comentario(ruta, linea) and not PERMITIR_COMENTARIO.search(linea) and "COM-01" not in config.get("desactivar", []):
            hallazgos.append(("COM-01", "bloquea", ruta, numero,
                              "Comentario nuevo: borra la aclaración; lo crítico va con «CRÍTICO:» o a la memoria de la web."))
        for mensaje in capas(repo, ruta, linea, config):
            hallazgos.append(("COM-02", "bloquea", ruta, numero, mensaje))
    return hallazgos


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--repo", type=Path, default=Path.cwd())
    parser.add_argument("--base", default="origin/main")
    parser.add_argument("--todo", action="store_true", help="Revisar el árbol completo")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    hallazgos = revisar(args.repo.resolve(), args.base, args.todo)
    if args.json:
        print(json.dumps([dict(zip(("id", "nivel", "archivo", "linea", "mensaje"), h)) for h in hallazgos],
                         ensure_ascii=False, indent=2))
    else:
        for rid, nivel, ruta, numero, mensaje in hallazgos:
            print(f"{nivel.upper():8} {rid}  {ruta}:{numero}  {mensaje}")
        bloqueos = sum(h[1] == "bloquea" for h in hallazgos)
        print(f"\n{len(hallazgos)} hallazgos, {bloqueos} bloquean." if hallazgos else "Guardarraíles: sin hallazgos.")
    return int(any(h[1] == "bloquea" for h in hallazgos))


if __name__ == "__main__":
    sys.exit(main())
