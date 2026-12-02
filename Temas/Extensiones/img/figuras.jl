#=
figuras.jl — las figuras de «Extensiones» que se generan en Julia.

    julia Temas/Extensiones/img/figuras.jl

Escribe, en esta carpeta:
  · tabla_clave_valor.svg  Una tabla (diccionario) de la extensión `table`: tres claves (gene1, gene2, gene3), cada una
                           con una flecha a su valor (ACTGC, CATGA, GCTAC) (figura «fig-tabla»).
  · proyecciones_cartograficas.svg  Los tres tipos de proyección cartográfica: un globo con su superficie de proyección
                           (un cono, un cilindro y un plano tangente en el polo), con su nombre debajo (extensión GIS).
Sin paquetes: solo Julia.
=#

const LETRA = "font-family=\"'Latin Modern Roman','CMU Serif','Times New Roman',serif\""
const MONO = "font-family=\"'Latin Modern Mono','CMU Typewriter Text','Courier New',monospace\""

num(x) = string(round(x; digits = 2))

"Un SVG de `ancho`×`alto` puntos con el contenido dado; lo guarda junto a este fichero."
function guardar_svg(nombre, ancho, alto, contenido)
    f = joinpath(@__DIR__, nombre)
    write(f, """<svg xmlns="http://www.w3.org/2000/svg" width="$(num(ancho))pt" height="$(num(alto))pt" viewBox="0 0 $(num(ancho)) $(num(alto))">
    $contenido
    </svg>
    """)
    println("  ✓ ", nombre, " (", filesize(f), " bytes)")
end

"Una caja redondeada con un texto centrado."
function caja(io, x, y, an, al, texto; relleno, borde, letra = MONO, tamano = 11)
    println(io, """<rect x="$(num(x))" y="$(num(y))" width="$(num(an))" height="$(num(al))" rx="3" fill="$relleno" stroke="$borde" stroke-width="0.8"/>""")
    println(io, """<text x="$(num(x + an / 2))" y="$(num(y + al / 2 + 3.8))" font-size="$tamano" text-anchor="middle" $letra>$texto</text>""")
end

# ── La tabla: claves → valores ───────────────────────────────────────────────────────────────────────────────────────
function figura_tabla()
    pares = [("gene1", "ACTGC"), ("gene2", "CATGA"), ("gene3", "GCTAC")]
    verde, verde_borde = "rgb(214,238,214)", "rgb(60,130,60)"
    azul, azul_borde = "rgb(212,226,245)", "rgb(50,90,160)"
    an, al, sep = 52.0, 20.0, 7.0                        # (cada caja; separación vertical)
    xc, xv = 14.0, 112.0                                 # (columna de las claves y de los valores)
    y0 = 26.0                                            # (primera fila, bajo los títulos)
    ancho, alto = xv + an + 14, y0 + 3al + 2sep + 12
    io = IOBuffer()
    # El marco de la tabla entera
    println(io, """<rect x="4" y="4" width="$(num(ancho - 8))" height="$(num(alto - 8))" rx="6" fill="none" stroke="rgb(110,110,110)" stroke-width="1"/>""")
    # Los títulos de las columnas
    println(io, """<text x="$(num(xc + an / 2))" y="19" font-size="10" font-style="italic" text-anchor="middle" fill="$verde_borde" $LETRA>claves</text>""")
    println(io, """<text x="$(num(xv + an / 2))" y="19" font-size="10" font-style="italic" text-anchor="middle" fill="$azul_borde" $LETRA>valores</text>""")
    # Punta de flecha
    println(io, """<defs><marker id="punta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="rgb(60,60,60)"/></marker></defs>""")
    for (i, (clave, valor)) in enumerate(pares)
        y = y0 + (i - 1) * (al + sep)
        caja(io, xc, y, an, al, clave; relleno = verde, borde = verde_borde)
        caja(io, xv, y, an, al, valor; relleno = azul, borde = azul_borde)
        ym = y + al / 2                                  # (la flecha, de una caja a la otra)
        println(io, """<line x1="$(num(xc + an + 5))" y1="$(num(ym))" x2="$(num(xv - 5))" y2="$(num(ym))" stroke="rgb(60,60,60)" stroke-width="1" marker-end="url(#punta)"/>""")
    end
    guardar_svg("tabla_clave_valor.svg", ancho, alto, String(take!(io)))
end

# ── Las tres proyecciones cartográficas ──────────────────────────────────────────────────────────────────────────────
# Vista ortogonal de un punto (x, y, z) del espacio (z hacia arriba), mirado desde delante y un poco desde arriba (con
# una inclinación ε): en la pantalla, x a la derecha y «arriba» = y·sen ε + z·cos ε; hacia nosotros, −y·cos ε + z·sen ε.
const INCLINACION = 0.35
pantalla(p, c, R) = (c[1] + R * p[1], c[2] - R * (p[2] * sin(INCLINACION) + p[3] * cos(INCLINACION)))
hacia_nosotros(p) = -p[2] * cos(INCLINACION) + p[3] * sin(INCLINACION)

"Un punto de la esfera unidad por su latitud y longitud (en grados)."
esfera(lat, lon) = (cosd(lat) * cosd(lon), cosd(lat) * sind(lon), sind(lat))

"Una lista de puntos de la pantalla como atributo `points` (o trazo `d`) de SVG."
puntos(ps) = join(("$(num(p[1])),$(num(p[2]))" for p in ps), " ")

"""
La envolvente convexa de unos puntos del plano (cadena monótona de Andrew): la silueta, en la pantalla, de un cono o
un cilindro (sólidos convexos), que es la envolvente de su vértice y sus circunferencias.
"""
function envolvente(ps)
    ps = sort(unique(ps))
    giro(o, a, b) = (a[1] - o[1]) * (b[2] - o[2]) - (a[2] - o[2]) * (b[1] - o[1])
    function cadena(lista)
        h = eltype(ps)[]
        for p in lista
            while length(h) ≥ 2 && giro(h[end-1], h[end], p) ≤ 0
                pop!(h)
            end
            push!(h, p)
        end
        return h
    end
    abajo, arriba = cadena(ps), cadena(reverse(ps))
    return vcat(abajo[1:end-1], arriba[1:end-1])
end

"""
La curva de la esfera `f(t)` (t en `ts`) dibujada solo por la cara que vemos: se parte en tramos visibles.
"""
function curva_visible(io, f, ts, c, R; estilo)
    tramo = []
    for t in ts
        p = f(t)
        if hacia_nosotros(p) > 0
            push!(tramo, pantalla(p, c, R))
        else
            length(tramo) > 1 && println(io, """<polyline points="$(puntos(tramo))" fill="none" $estilo/>""")
            tramo = []
        end
    end
    length(tramo) > 1 && println(io, """<polyline points="$(puntos(tramo))" fill="none" $estilo/>""")
end

"El globo: un círculo con degradado radial y la red de meridianos y paralelos (solo la cara visible)."
function globo(io, c, R)
    println(io, """<circle cx="$(num(c[1]))" cy="$(num(c[2]))" r="$R" fill="url(#mar)" stroke="rgb(70,120,130)" stroke-width="0.6"/>""")
    red = """stroke="white" stroke-opacity="0.85" stroke-width="0.6\""""
    for lat in -60:30:60                                 # (paralelos)
        curva_visible(io, lon -> esfera(lat, lon), 0:4:360, c, R; estilo = red)
    end
    for lon in 0:30:330                                  # (meridianos, de polo a polo)
        curva_visible(io, lat -> esfera(lat, lon), -90:4:90, c, R; estilo = red)
    end
end

const SUPERFICIE = """fill="rgb(150,170,205)" fill-opacity="0.28" stroke="rgb(60,80,125)" stroke-width="0.8" stroke-linejoin="round\""""
const CONTACTO = """stroke="rgb(20,75,170)" stroke-width="1.6\""""

"""
Un sólido de revolución alrededor del eje z, dado por sus circunferencias `(altura, radio)` (y, si es un cono, su
vértice): primero la mitad de atrás, luego el globo y encima la mitad de delante, las dos semitransparentes.
"""
function superficie_con_globo(io, c, R, circunferencias; vertice = nothing, contacto)
    lons = 0:6:360
    circ(z, r, ls) = [pantalla((r * cosd(l), r * sind(l), z), c, R) for l in ls]
    extra = vertice === nothing ? [] : [pantalla(vertice, c, R)]
    todo = vcat(extra, [p for (z, r) in circunferencias for p in circ(z, r, lons)]...)
    delante = vcat(extra, [p for (z, r) in circunferencias for p in circ(z, r, 180:6:360)]...)   # (y < 0: delante)
    println(io, """<polygon points="$(puntos(envolvente(todo)))" $SUPERFICIE/>""")
    globo(io, c, R)
    curva_visible(io, contacto, 0:3:360, c, R; estilo = CONTACTO)                # (donde la superficie toca el globo)
    println(io, """<polygon points="$(puntos(envolvente(delante)))" $SUPERFICIE stroke-opacity="0"/>""")
    for (z, r) in circunferencias                        # (los bordes: las circunferencias enteras, como de vidrio)
        println(io, """<polygon points="$(puntos(circ(z, r, 0:6:354)))" fill="none" stroke="rgb(60,80,125)" stroke-width="0.7"/>""")
    end
end

function figura_proyecciones()
    R, panel, cy = 34.0, 130.0, 64.0                     # (radio del globo, ancho de cada dibujo, altura del centro)
    io = IOBuffer()
    println(io, """<defs><radialGradient id="mar" cx="0.38" cy="0.32" r="0.75">
      <stop offset="0" stop-color="rgb(238,250,246)"/><stop offset="0.55" stop-color="rgb(150,206,198)"/>
      <stop offset="1" stop-color="rgb(80,145,155)"/></radialGradient></defs>""")
    # Cónica: un cono tangente al globo a lo largo del paralelo de latitud φ₀; su vértice, en el eje, a 1/sen φ₀
    φ₀ = 40.0
    za = 1 / sind(φ₀)
    radio_cono(z) = cosd(φ₀) * (za - z) / (za - sind(φ₀))      # (el radio del cono, lineal en la altura)
    superficie_con_globo(io, (panel / 2, cy), R, [(-0.1, radio_cono(-0.1))]; vertice = (0.0, 0.0, za),
                         contacto = lon -> esfera(φ₀, lon))
    # Cilíndrica: un cilindro que envuelve el globo y lo toca en el ecuador
    h = 0.85
    superficie_con_globo(io, (1.5panel, cy), R, [(h, 1.0), (-h, 1.0)]; contacto = lon -> esfera(0, lon))
    # Azimutal: un plano tangente en el polo norte (encima del globo: todo él está delante)
    c = (2.5panel, cy)
    globo(io, c, R)
    s = 1.35                                             # (medio lado; el borde del fondo, algo más estrecho:
                                                         #  un toque de perspectiva para que se lea como un plano)
    println(io, """<polygon points="$(puntos([pantalla((x, y, 1.0), c, R) for (x, y) in ((-s, -s), (s, -s), (0.75s, s), (-0.75s, s))]))" $SUPERFICIE/>""")
    polo = pantalla((0.0, 0.0, 1.0), c, R)
    println(io, """<circle cx="$(num(polo[1]))" cy="$(num(polo[2]))" r="2" fill="rgb(20,75,170)"/>""")
    # Los nombres
    for (k, nombre) in enumerate(("cónica", "cilíndrica", "azimutal (plana)"))
        println(io, """<text x="$(num((k - 0.5) * panel))" y="$(num(cy + R + 22))" font-size="13" text-anchor="middle" $LETRA>$nombre</text>""")
    end
    guardar_svg("proyecciones_cartograficas.svg", 3panel, cy + R + 28, String(take!(io)))
end

figura_tabla()
figura_proyecciones()
